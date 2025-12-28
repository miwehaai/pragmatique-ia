import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Validation schema
const LeadSchema = z.object({
  firstName: z.string().trim().min(1, "Prénom requis").max(50, "Prénom trop long"),
  lastName: z.string().trim().min(1, "Nom requis").max(50, "Nom trop long"),
  email: z.string().email("Email invalide").max(255, "Email trop long"),
  phone: z.string().max(20, "Téléphone trop long").optional().nullable(),
  position: z.string().max(100, "Poste trop long").optional().nullable(),
  companyName: z.string().trim().min(1, "Entreprise requise").max(100, "Nom d'entreprise trop long"),
  sector: z.string().max(100, "Secteur trop long").optional().nullable(),
  employeeCount: z.string().max(50).optional().nullable(),
  annualRevenue: z.string().max(50).optional().nullable(),
  message: z.string().max(2000, "Message trop long").optional().nullable(),
  source: z.enum(["contact_form", "eligibility_form"]),
  isEligible: z.boolean().optional(),
  captchaToken: z.string().optional(),
});

const HCAPTCHA_SECRET_KEY = Deno.env.get("HCAPTCHA_SECRET_KEY");

// Verify hCaptcha token
async function verifyCaptcha(token: string | undefined): Promise<boolean> {
  if (!token || !HCAPTCHA_SECRET_KEY) {
    console.log("No captcha token or secret key provided");
    return false;
  }

  try {
    const response = await fetch("https://hcaptcha.com/siteverify", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: `response=${encodeURIComponent(token)}&secret=${encodeURIComponent(HCAPTCHA_SECRET_KEY)}`,
    });

    const data = await response.json();
    console.log("hCaptcha verification result:", data.success);
    return data.success === true;
  } catch (error) {
    console.error("hCaptcha verification error:", error);
    return false;
  }
}

// HTML escape function to prevent XSS
function escapeHtml(unsafe: string | undefined | null): string {
  if (!unsafe) return "";
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Rate limiting configuration
const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_WINDOW_SECONDS = 60;

async function checkAndRecordRateLimit(ip: string, functionName: string): Promise<{ blocked: boolean; error?: string }> {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check if rate limited
    const { data: isLimited, error: checkError } = await supabase.rpc('check_rate_limit', {
      check_ip: ip,
      check_function: functionName,
      max_requests: RATE_LIMIT_MAX_REQUESTS,
      window_seconds: RATE_LIMIT_WINDOW_SECONDS
    });

    if (checkError) {
      console.error('Rate limit check error:', checkError);
      return { blocked: false };
    }

    if (isLimited) {
      console.log(`Rate limit exceeded for IP: ${ip}, function: ${functionName}`);
      return { blocked: true };
    }

    // Record this request
    const { error: insertError } = await supabase
      .from('rate_limits')
      .insert({
        ip_address: ip,
        function_name: functionName
      });

    if (insertError) {
      console.error('Rate limit insert error:', insertError);
    }

    // Cleanup old entries periodically (1% chance)
    if (Math.random() < 0.01) {
      console.log('Running periodic cleanup of rate limits');
      await supabase.rpc('cleanup_old_rate_limits');
    }

    return { blocked: false };
  } catch (error) {
    console.error('Rate limit error:', error);
    return { blocked: false };
  }
}

const handler = async (req: Request): Promise<Response> => {
  console.log("Received request to send-lead-notification");
  
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get IP for rate limiting
    const ipAddress = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                      req.headers.get('cf-connecting-ip') || 
                      'unknown';

    // Check rate limit
    const rateLimitResult = await checkAndRecordRateLimit(ipAddress, 'send-lead-notification');
    if (rateLimitResult.blocked) {
      console.log(`Rate limit blocked for IP: ${ipAddress}`);
      return new Response(
        JSON.stringify({ error: "Trop de requêtes. Veuillez réessayer dans une minute." }),
        { status: 429, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Parse and validate input
    const rawData = await req.json();
    const validationResult = LeadSchema.safeParse(rawData);

    if (!validationResult.success) {
      console.error('Validation error:', validationResult.error.errors);
      return new Response(
        JSON.stringify({ 
          error: "Données invalides", 
          details: validationResult.error.errors.map(e => e.message) 
        }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const data = validationResult.data;
    console.log("Lead data validated:", { ...data, email: data.email.substring(0, 3) + "***" });

    // Verify hCaptcha token
    const captchaValid = await verifyCaptcha(data.captchaToken);
    if (!captchaValid) {
      console.error("Invalid captcha token");
      return new Response(
        JSON.stringify({ error: "Captcha invalide. Veuillez réessayer." }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Escape all user input for HTML
    const safeFirstName = escapeHtml(data.firstName);
    const safeLastName = escapeHtml(data.lastName);
    const safeEmail = escapeHtml(data.email);
    const safePhone = escapeHtml(data.phone);
    const safePosition = escapeHtml(data.position);
    const safeCompanyName = escapeHtml(data.companyName);
    const safeSector = escapeHtml(data.sector);
    const safeEmployeeCount = escapeHtml(data.employeeCount);
    const safeAnnualRevenue = escapeHtml(data.annualRevenue);
    const safeMessage = escapeHtml(data.message);

    const fullName = `${safeFirstName} ${safeLastName}`;
    const sourceLabel = data.source === "contact_form" ? "Formulaire de contact" : "Test d'éligibilité";
    
    // Build eligibility info if applicable
    let eligibilityInfo = "";
    if (data.source === "eligibility_form" && data.isEligible !== undefined) {
      eligibilityInfo = `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Éligibilité Osez l'IA</strong></td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; color: ${data.isEligible ? '#22c55e' : '#ef4444'};">
            ${data.isEligible ? "✅ Éligible" : "❌ Non éligible"}
          </td>
        </tr>
      `;
    }

    // Send notification email to team
    const teamEmailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #1a1a1a; border-bottom: 2px solid #6366f1; padding-bottom: 10px;">
          Nouveau lead - ${sourceLabel}
        </h1>
        
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Nom</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${fullName}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Email</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><a href="mailto:${safeEmail}">${safeEmail}</a></td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Téléphone</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${safePhone || "Non renseigné"}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Poste</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${safePosition || "Non renseigné"}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Entreprise</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${safeCompanyName}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Secteur</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${safeSector || "Non renseigné"}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Effectif</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${safeEmployeeCount || "Non renseigné"}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>CA annuel</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${safeAnnualRevenue || "Non renseigné"}</td>
          </tr>
          ${eligibilityInfo}
        </table>
        
        ${safeMessage ? `
          <div style="background: #f8fafc; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <strong>Message :</strong>
            <p style="margin: 10px 0 0 0; white-space: pre-wrap;">${safeMessage}</p>
          </div>
        ` : ""}
        
        <p style="color: #666; font-size: 12px; margin-top: 30px;">
          Lead reçu le ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}
        </p>
      </div>
    `;

    console.log("Sending notification email to team...");
    const teamEmailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Boost IA <onboarding@resend.dev>",
        to: ["contact@boost-ia.fr"],
        subject: `Nouveau lead - ${fullName} (${safeCompanyName})`,
        html: teamEmailHtml,
      }),
    });
    
    const teamEmailResult = await teamEmailResponse.json();
    console.log("Team email sent:", teamEmailResult);

    // Send confirmation email to prospect
    const confirmationHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #1a1a1a;">Merci ${safeFirstName} !</h1>
        
        <p>Nous avons bien reçu votre demande et nous vous recontacterons dans les plus brefs délais.</p>
        
        ${data.source === "eligibility_form" ? `
          <div style="background: ${data.isEligible ? '#f0fdf4' : '#fef2f2'}; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid ${data.isEligible ? '#22c55e' : '#ef4444'};">
            <strong>Résultat de votre test d'éligibilité :</strong>
            <p style="margin: 10px 0 0 0; font-size: 18px; color: ${data.isEligible ? '#22c55e' : '#ef4444'};">
              ${data.isEligible ? "✅ Votre entreprise semble éligible au programme Osez l'IA !" : "❌ Votre entreprise ne semble pas éligible au programme Osez l'IA"}
            </p>
            <p style="margin: 10px 0 0 0; font-size: 14px; color: #666;">
              ${data.isEligible 
                ? "Un conseiller vous contactera pour valider votre éligibilité et vous accompagner dans les prochaines étapes." 
                : "Ne vous inquiétez pas, nous avons d'autres solutions pour accompagner votre transformation IA. Un conseiller vous contactera pour en discuter."
              }
            </p>
          </div>
        ` : `
          <p>Un conseiller vous contactera très prochainement pour discuter de votre projet.</p>
        `}
        
        <p style="margin-top: 30px;">À très bientôt,</p>
        <p><strong>L'équipe Boost IA</strong></p>
        
        <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
        
        <p style="color: #666; font-size: 12px;">
          Boost IA - Votre partenaire pour la transformation IA<br />
          📞 07 66 80 69 16<br />
          📧 contact@boost-ia.fr
        </p>
      </div>
    `;

    console.log("Sending confirmation email to prospect...");
    const confirmationEmailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Boost IA <onboarding@resend.dev>",
        to: [data.email],
        subject: data.source === "eligibility_form" 
          ? `Résultat de votre test d'éligibilité Osez l'IA` 
          : `Nous avons bien reçu votre demande`,
        html: confirmationHtml,
      }),
    });
    
    const confirmationEmailResult = await confirmationEmailResponse.json();
    console.log("Confirmation email sent:", confirmationEmailResult);

    return new Response(
      JSON.stringify({ 
        success: true, 
        teamEmail: teamEmailResult, 
        confirmationEmail: confirmationEmailResult 
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Error in send-lead-notification function:", errorMessage);
    return new Response(
      JSON.stringify({ error: "Une erreur s'est produite. Veuillez réessayer." }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
