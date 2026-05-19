// Called from pg_cron via:
//   SELECT net.http_post(
//     url := 'https://<project>.supabase.co/functions/v1/renew-api-keys',
//     headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.service_role_key'))
//   );
//
// verify_jwt = true is the default. The service-role bearer above is accepted
// by Supabase as a valid auth, so no config.toml entry is needed.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildCorsHeaders } from "../_shared/cors.ts";

interface ApiKey {
  id: string;
  client_id: string;
  cle: string;
  date_expiration: string;
  auto_renew: boolean;
  auto_renew_days: number;
  requires_admin_approval: boolean;
  notification_sent_at: string | null;
  renewal_pending: boolean;
  clients: {
    nom_entreprise: string;
    email_contact: string;
  }[] | null;
}

interface RenewalResult {
  keysProcessed: number;
  renewedAutomatically: number;
  pendingApproval: number;
  notificationsSent: number;
  errors: string[];
}

serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const resendApiKey = Deno.env.get("RESEND_API_KEY");

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const result: RenewalResult = {
    keysProcessed: 0,
    renewedAutomatically: 0,
    pendingApproval: 0,
    notificationsSent: 0,
    errors: [],
  };

  try {
    console.log("Starting API key renewal check...");

    // Get all keys that need attention (expiring within their auto_renew_days)
    const now = new Date();
    
    const { data: keysToProcess, error: fetchError } = await supabase
      .from("cles_api")
      .select(`
        id,
        client_id,
        cle,
        date_expiration,
        auto_renew,
        auto_renew_days,
        requires_admin_approval,
        notification_sent_at,
        renewal_pending,
        clients(nom_entreprise, email_contact)
      `)
      .eq("auto_renew", true)
      .eq("statut", "active")
      .eq("active", true)
      .eq("bloque_admin", false)
      .eq("renewal_pending", false);

    if (fetchError) {
      console.error("Error fetching keys:", fetchError);
      throw fetchError;
    }

    console.log(`Found ${keysToProcess?.length || 0} keys with auto-renew enabled`);

    // Filter keys that are within their renewal window
    const keysNeedingRenewal = (keysToProcess || []).filter((key: ApiKey) => {
      const expirationDate = new Date(key.date_expiration);
      const daysUntilExpiration = Math.ceil((expirationDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return daysUntilExpiration <= key.auto_renew_days && daysUntilExpiration > 0;
    });

    console.log(`${keysNeedingRenewal.length} keys need renewal within their window`);

    for (const key of keysNeedingRenewal as ApiKey[]) {
      result.keysProcessed++;
      
      // Get client info (Supabase returns array for joins)
      const clientInfo = Array.isArray(key.clients) ? key.clients[0] : null;
      
      try {
        const expirationDate = new Date(key.date_expiration);
        const daysUntilExpiration = Math.ceil((expirationDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        
        // Check if we need to send notification (if not sent or sent more than 7 days ago)
        const shouldSendNotification = !key.notification_sent_at || 
          (new Date().getTime() - new Date(key.notification_sent_at).getTime()) > 7 * 24 * 60 * 60 * 1000;

        if (shouldSendNotification && resendApiKey && clientInfo?.email_contact) {
          // Send pre-expiration notification
          const notificationSent = await sendPreExpirationNotification(
            resendApiKey,
            clientInfo.email_contact,
            clientInfo.nom_entreprise,
            expirationDate,
            daysUntilExpiration,
            key.requires_admin_approval
          );

          if (notificationSent) {
            result.notificationsSent++;
            // Update notification_sent_at
            await supabase
              .from("cles_api")
              .update({ notification_sent_at: new Date().toISOString() })
              .eq("id", key.id);
          }
        }

        // Process renewal
        if (key.requires_admin_approval) {
          // Mark as pending approval
          const { error: pendingError } = await supabase
            .from("cles_api")
            .update({
              renewal_pending: true,
              renewal_requested_at: new Date().toISOString(),
            })
            .eq("id", key.id);

          if (pendingError) throw pendingError;

          // Create admin notification
          await supabase.from("notifications_admin").insert({
            type: "renouvellement_api",
            titre: "Renouvellement de clé API en attente",
            message: `La clé API de ${clientInfo?.nom_entreprise || 'Client'} arrive à expiration le ${expirationDate.toLocaleDateString('fr-FR')} et nécessite votre approbation pour le renouvellement.`,
            lien: "/admin/api-licences",
            metadata: { key_id: key.id, client_id: key.client_id },
          });

          result.pendingApproval++;
          console.log(`Key ${key.id} marked as pending approval`);
        } else {
          // Auto-renew the key
          const { data: renewResult, error: renewError } = await supabase
            .rpc("renew_api_key", {
              p_key_id: key.id,
              p_renewal_type: "automatique",
            });

          if (renewError) throw renewError;

          if (renewResult?.[0]?.success) {
            result.renewedAutomatically++;
            console.log(`Key ${key.id} renewed automatically until ${renewResult[0].new_expiration}`);

            // Send confirmation email
            if (resendApiKey && clientInfo?.email_contact) {
              await sendRenewalConfirmationEmail(
                resendApiKey,
                clientInfo.email_contact,
                clientInfo.nom_entreprise,
                new Date(renewResult[0].new_expiration)
              );
            }
          }
        }
      } catch (keyError: unknown) {
        const errorMsg = `Error processing key ${key.id}: ${keyError instanceof Error ? keyError.message : 'Unknown error'}`;
        console.error(errorMsg);
        result.errors.push(errorMsg);
      }
    }

    console.log("Renewal check completed:", result);

    return new Response(JSON.stringify({
      success: true,
      message: "API key renewal check completed",
      result,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Error in renew-api-keys function:", error);
    return new Response(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      result,
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function sendPreExpirationNotification(
  resendApiKey: string,
  email: string,
  companyName: string,
  expirationDate: Date,
  daysRemaining: number,
  requiresApproval: boolean
): Promise<boolean> {
  try {
    const renewalInfo = requiresApproval
      ? "Le renouvellement nécessite une validation de notre équipe et sera traité prochainement."
      : "Elle sera automatiquement renouvelée avant expiration.";

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: "Miweha.ai <noreply@miweha.ai>",
        to: [email],
        subject: `⚠️ Votre clé API expire dans ${daysRemaining} jours - Miweha.ai`,
        html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f4f5;">
  <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <div style="background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
      <div style="text-align: center; margin-bottom: 30px;">
        <img src="https://miweha.ai/logo-miweha-50x50.png" alt="Miweha.ai" style="height: 50px; width: auto;">
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 24px; margin-bottom: 20px;">
        ⚠️ Votre clé API arrive à expiration
      </h1>
      
      <p style="color: #52525b; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
        Bonjour,
      </p>
      
      <p style="color: #52525b; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
        La clé API de <strong>${companyName}</strong> expire le <strong style="color: #dc2626;">${expirationDate.toLocaleDateString('fr-FR')}</strong> (dans ${daysRemaining} jours).
      </p>
      
      <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 0 8px 8px 0; margin: 20px 0;">
        <p style="color: #92400e; margin: 0; font-size: 14px;">
          ${renewalInfo}
        </p>
      </div>
      
      <p style="color: #52525b; font-size: 16px; line-height: 1.6; margin-bottom: 30px;">
        Vous pouvez consulter et gérer vos clés API depuis votre espace client.
      </p>
      
      <div style="text-align: center;">
        <a href="https://miweha.ai/client/api-keys" style="display: inline-block; background: linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%); color: white; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600;">
          Gérer mes clés API
        </a>
      </div>
      
      <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 30px 0;">
      
      <p style="color: #a1a1aa; font-size: 12px; text-align: center;">
        © ${new Date().getFullYear()} Miweha.ai - 50 avenue des Champs Élysées, 75008 Paris
      </p>
    </div>
  </div>
</body>
</html>
        `,
      }),
    });

    return res.ok;
  } catch (error) {
    console.error("Error sending pre-expiration notification:", error);
    return false;
  }
}

async function sendRenewalConfirmationEmail(
  resendApiKey: string,
  email: string,
  companyName: string,
  newExpirationDate: Date
): Promise<boolean> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: "Miweha.ai <noreply@miweha.ai>",
        to: [email],
        subject: `✅ Votre clé API a été renouvelée - Miweha.ai`,
        html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f4f5;">
  <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <div style="background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
      <div style="text-align: center; margin-bottom: 30px;">
        <img src="https://miweha.ai/logo-miweha-50x50.png" alt="Miweha.ai" style="height: 50px; width: auto;">
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 24px; margin-bottom: 20px;">
        ✅ Clé API renouvelée
      </h1>
      
      <p style="color: #52525b; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
        Bonjour,
      </p>
      
      <p style="color: #52525b; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
        La clé API de <strong>${companyName}</strong> a été automatiquement renouvelée.
      </p>
      
      <div style="background: #dcfce7; border-left: 4px solid #22c55e; padding: 16px; border-radius: 0 8px 8px 0; margin: 20px 0;">
        <p style="color: #166534; margin: 0; font-size: 14px;">
          <strong>Nouvelle date d'expiration :</strong> ${newExpirationDate.toLocaleDateString('fr-FR')}
        </p>
      </div>
      
      <p style="color: #52525b; font-size: 16px; line-height: 1.6; margin-bottom: 30px;">
        Aucune action de votre part n'est nécessaire. Votre accès à l'API continue sans interruption.
      </p>
      
      <div style="text-align: center;">
        <a href="https://miweha.ai/client/api-keys" style="display: inline-block; background: linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%); color: white; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600;">
          Voir mes clés API
        </a>
      </div>
      
      <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 30px 0;">
      
      <p style="color: #a1a1aa; font-size: 12px; text-align: center;">
        © ${new Date().getFullYear()} Miweha.ai - 50 avenue des Champs Élysées, 75008 Paris
      </p>
    </div>
  </div>
</body>
</html>
        `,
      }),
    });

    return res.ok;
  } catch (error) {
    console.error("Error sending renewal confirmation:", error);
    return false;
  }
}
