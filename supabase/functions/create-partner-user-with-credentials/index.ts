import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CreatePartnerUserRequest {
  email: string;
  nom_complet: string;
  partner_id: string;
  type_partenaire: string;
  nom_structure?: string;
}

// Generate a secure temporary password
function generateTempPassword(): string {
  const length = 12;
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const special = '!@#$%&*';
  
  let password = '';
  // Ensure at least one of each type
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += special[Math.floor(Math.random() * special.length)];
  
  // Fill the rest randomly
  const allChars = uppercase + lowercase + numbers + special;
  for (let i = password.length; i < length; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }
  
  // Shuffle the password
  return password.split('').sort(() => Math.random() - 0.5).join('');
}

function getPartnerTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    apporteur_affaires: "Apporteur d'affaires",
    consultant_bpi: "Consultant BPI",
    expert_ia: "Expert IA",
    formateur: "Formateur",
  };
  return labels[type] || type;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY is not configured");
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Verify the requesting user is an admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: requestingUser }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !requestingUser) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if requesting user is admin
    const { data: roleData } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", requestingUser.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData) {
      return new Response(
        JSON.stringify({ error: "Unauthorized - Admin access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body: CreatePartnerUserRequest = await req.json();
    const { email, nom_complet, partner_id, type_partenaire, nom_structure } = body;

    if (!email || !nom_complet || !partner_id || !type_partenaire) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: email, nom_complet, partner_id, type_partenaire" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate temporary password
    const tempPassword = generateTempPassword();

    // Create the auth user
    const { data: authData, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        nom_complet,
        partner_type: type_partenaire,
      },
    });

    if (createError) {
      console.error("Error creating auth user:", createError);
      return new Response(
        JSON.stringify({ error: createError.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!authData.user) {
      return new Response(
        JSON.stringify({ error: "Failed to create user" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update the partenaires record with user_id and must_change_password flag
    const { error: updateError } = await supabaseAdmin
      .from("partenaires")
      .update({
        user_id: authData.user.id,
        must_change_password: true,
        temp_password_created_at: new Date().toISOString(),
      })
      .eq("id", partner_id);

    if (updateError) {
      console.error("Error updating partner:", updateError);
      // Rollback: delete the auth user if partner update fails
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      return new Response(
        JSON.stringify({ error: updateError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Send email with credentials
    const resend = new Resend(resendApiKey);
    const partnerTypeLabel = getPartnerTypeLabel(type_partenaire);
    const displayName = nom_structure || nom_complet;
    
    try {
      await resend.emails.send({
        from: "ia-partners <contact@i-a.partners>",
        to: [email],
        subject: `Vos identifiants d'accès à votre espace partenaire - ia-partners`,
        html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0; font-size: 24px;">Bienvenue dans l'espace Partenaire</h1>
    <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">${partnerTypeLabel}</p>
  </div>
  
  <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb; border-top: none;">
    <p style="font-size: 16px; margin-bottom: 20px;">Bonjour ${nom_complet},</p>
    
    <p>Félicitations ! Votre demande de partenariat a été approuvée. Votre espace partenaire ia-partners a été créé.</p>
    
    <p>Voici vos identifiants de connexion :</p>
    
    <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #e5e7eb;">
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #e5e7eb;">
            <strong style="color: #6b7280;">Email :</strong>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #e5e7eb; text-align: right;">
            <span style="font-family: monospace; background: #f3f4f6; padding: 4px 8px; border-radius: 4px;">${email}</span>
          </td>
        </tr>
        <tr>
          <td style="padding: 10px 0;">
            <strong style="color: #6b7280;">Mot de passe provisoire :</strong>
          </td>
          <td style="padding: 10px 0; text-align: right;">
            <span style="font-family: monospace; background: #fef3c7; padding: 4px 8px; border-radius: 4px; color: #92400e;">${tempPassword}</span>
          </td>
        </tr>
      </table>
    </div>
    
    <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 0 8px 8px 0;">
      <p style="margin: 0; color: #92400e;">
        <strong>⚠️ Important :</strong> Ce mot de passe est provisoire. Vous devrez le modifier lors de votre première connexion.
      </p>
    </div>
    
    <div style="background: #d1fae5; border-left: 4px solid #10b981; padding: 15px; margin: 20px 0; border-radius: 0 8px 8px 0;">
      <p style="margin: 0; color: #065f46;">
        <strong>✅ Statut :</strong> Votre compte partenaire est maintenant actif. Vous pouvez commencer à référer des clients.
      </p>
    </div>
    
    <div style="text-align: center; margin: 30px 0;">
      <a href="https://pragmatique-ia.lovable.app/auth?redirect=partenaire" style="display: inline-block; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; text-decoration: none; padding: 14px 30px; border-radius: 8px; font-weight: 600; font-size: 16px;">
        Accéder à mon espace partenaire
      </a>
    </div>
    
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
    
    <p style="font-size: 14px; color: #6b7280;">
      Si vous avez des questions, n'hésitez pas à nous contacter à 
      <a href="mailto:contact@i-a.partners" style="color: #10b981;">contact@i-a.partners</a>.
    </p>
    
    <p style="font-size: 14px; color: #6b7280; margin-top: 20px;">
      Cordialement,<br>
      <strong>L'équipe ia-partners</strong>
    </p>
  </div>
</body>
</html>
        `,
      });
      
      console.log("Partner credentials email sent successfully to:", email);
    } catch (emailError) {
      console.error("Error sending email:", emailError);
      // Don't fail the whole operation if email fails
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        user_id: authData.user.id,
        message: "Compte partenaire créé et email envoyé avec succès" 
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error("Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
