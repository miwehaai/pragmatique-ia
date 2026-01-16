import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CreateTeamMemberRequest {
  email: string;
  nom_complet: string;
  client_id: string;
  nom_entreprise: string;
  role_client: string;
  resend?: boolean;
}

// Generate a secure temporary password
function generateTempPassword(): string {
  const length = 12;
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const special = '!@#$%&*';
  
  let password = '';
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += special[Math.floor(Math.random() * special.length)];
  
  const allChars = uppercase + lowercase + numbers + special;
  for (let i = password.length; i < length; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }
  
  return password.split('').sort(() => Math.random() - 0.5).join('');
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

    // Verify the requesting user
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
      console.error("Auth error:", authError);
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body: CreateTeamMemberRequest = await req.json();
    const { email, nom_complet, client_id, nom_entreprise, role_client, resend: isResend } = body;

    if (!email || !nom_complet || !client_id || !nom_entreprise || !role_client) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate role
    const validRoles = ["admin_client", "referent_ia", "finance", "utilisateur"];
    if (!validRoles.includes(role_client)) {
      return new Response(
        JSON.stringify({ error: "Invalid role" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if requesting user is admin_client for this client
    const { data: requestingClientUser, error: clientUserError } = await supabaseAdmin
      .from("utilisateurs_client")
      .select("role_client, client_id")
      .eq("user_id", requestingUser.id)
      .eq("client_id", client_id)
      .eq("actif", true)
      .maybeSingle();

    if (clientUserError || !requestingClientUser) {
      console.error("Error fetching requesting user:", clientUserError);
      return new Response(
        JSON.stringify({ error: "Utilisateur non trouvé pour ce client" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (requestingClientUser.role_client !== "admin_client") {
      return new Response(
        JSON.stringify({ error: "Seuls les administrateurs peuvent inviter des membres" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate temporary password
    const tempPassword = generateTempPassword();

    // Try to create or get the auth user
    let authUserId: string;
    let isExistingUser = false;
    
    const { data: authData, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        nom_complet,
      },
    });

    if (createError) {
      if (createError.message.includes("already been registered") || (createError as any).code === "email_exists") {
        console.log("User already exists, looking up existing user...");
        
        const { data: existingUsers, error: listError } = await supabaseAdmin.auth.admin.listUsers();
        
        if (listError) {
          console.error("Error listing users:", listError);
          return new Response(
            JSON.stringify({ error: "Erreur lors de la recherche de l'utilisateur" }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        
        const existingUser = existingUsers.users.find(u => u.email?.toLowerCase() === email.toLowerCase());
        
        if (!existingUser) {
          return new Response(
            JSON.stringify({ error: "Utilisateur introuvable" }),
            { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        
        authUserId = existingUser.id;
        isExistingUser = true;
        
        // Update password
        const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(authUserId, {
          password: tempPassword,
        });
        
        if (updateError) {
          console.error("Error updating user password:", updateError);
          return new Response(
            JSON.stringify({ error: "Erreur lors de la mise à jour du mot de passe" }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        
        console.log("Updated password for existing user:", authUserId);
      } else {
        console.error("Error creating auth user:", createError);
        return new Response(
          JSON.stringify({ error: createError.message }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } else {
      if (!authData.user) {
        return new Response(
          JSON.stringify({ error: "Failed to create user" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      authUserId = authData.user.id;
    }

    // Check if utilisateurs_client record already exists
    const { data: existingClientUser } = await supabaseAdmin
      .from("utilisateurs_client")
      .select("*")
      .eq("user_id", authUserId)
      .eq("client_id", client_id)
      .maybeSingle();

    let clientUser;
    
    if (existingClientUser) {
      // Update existing record
      const { data: updatedUser, error: updateError } = await supabaseAdmin
        .from("utilisateurs_client")
        .update({
          must_change_password: true,
          temp_password_created_at: new Date().toISOString(),
          actif: true,
          role_client: isResend ? existingClientUser.role_client : role_client,
        })
        .eq("id", existingClientUser.id)
        .select()
        .single();
      
      if (updateError) {
        console.error("Error updating client user:", updateError);
        return new Response(
          JSON.stringify({ error: updateError.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      clientUser = updatedUser;
    } else {
      // Create new utilisateurs_client record
      const { data: newClientUser, error: clientUserError } = await supabaseAdmin
        .from("utilisateurs_client")
        .insert({
          user_id: authUserId,
          client_id,
          email,
          nom_complet,
          role_client,
          mode_auth: "email",
          must_change_password: true,
          temp_password_created_at: new Date().toISOString(),
          actif: true,
        })
        .select()
        .single();

      if (clientUserError) {
        console.error("Error creating client user:", clientUserError);
        if (!isExistingUser) {
          await supabaseAdmin.auth.admin.deleteUser(authUserId);
        }
        return new Response(
          JSON.stringify({ error: clientUserError.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      clientUser = newClientUser;
    }

    // Send email with credentials
    const resend = new Resend(resendApiKey);
    
    const roleLabels: Record<string, string> = {
      admin_client: "Administrateur",
      referent_ia: "Référent IA",
      finance: "Finance",
      utilisateur: "Utilisateur",
    };
    
    try {
      await resend.emails.send({
        from: "ia-partners <contact@i-a.partners>",
        to: [email],
        subject: `Vous êtes invité à rejoindre ${nom_entreprise} sur ia-partners`,
        html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0; font-size: 24px;">Bienvenue dans l'équipe !</h1>
    <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">${nom_entreprise}</p>
  </div>
  
  <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb; border-top: none;">
    <p style="font-size: 16px; margin-bottom: 20px;">Bonjour ${nom_complet},</p>
    
    <p>Vous avez été invité(e) à rejoindre l'espace client de <strong>${nom_entreprise}</strong> sur la plateforme ia-partners.</p>
    
    <div style="background: #ede9fe; border-left: 4px solid #7c3aed; padding: 15px; margin: 20px 0; border-radius: 0 8px 8px 0;">
      <p style="margin: 0; color: #5b21b6;">
        <strong>Votre rôle :</strong> ${roleLabels[role_client] || role_client}
      </p>
    </div>
    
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
    
    <div style="text-align: center; margin: 30px 0;">
      <a href="https://pragmatique-ia.lovable.app/auth?redirect=portail" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; padding: 14px 30px; border-radius: 8px; font-weight: 600; font-size: 16px;">
        Accéder à mon espace
      </a>
    </div>
    
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
    
    <p style="font-size: 14px; color: #6b7280;">
      Si vous n'êtes pas à l'origine de cette demande, veuillez ignorer cet email ou nous contacter à 
      <a href="mailto:contact@i-a.partners" style="color: #667eea;">contact@i-a.partners</a>.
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
      
      console.log("Invitation email sent successfully to:", email);
    } catch (emailError) {
      console.error("Error sending email:", emailError);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        user: clientUser,
        message: "Invitation envoyée avec succès" 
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
