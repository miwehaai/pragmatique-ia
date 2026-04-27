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
  skipCaptcha: z.boolean().optional(),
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

    // Check if admin is bypassing captcha
    let shouldSkipCaptcha = false;
    if (data.skipCaptcha) {
      // Verify admin role via JWT
      const authHeader = req.headers.get('Authorization');
      if (authHeader) {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const supabase = createClient(supabaseUrl, supabaseServiceKey);
        
        const token = authHeader.replace('Bearer ', '');
        const { data: userData, error: userError } = await supabase.auth.getUser(token);
        
        if (!userError && userData?.user) {
          const { data: isAdmin } = await supabase.rpc('has_role', {
            _role: 'admin',
            _user_id: userData.user.id
          });
          
          if (isAdmin) {
            shouldSkipCaptcha = true;
            console.log("Admin bypass captcha enabled for user:", userData.user.email);
          }
        }
      }
    }

    // Verify hCaptcha token (skip if admin bypass)
    if (!shouldSkipCaptcha) {
      const captchaValid = await verifyCaptcha(data.captchaToken);
      if (!captchaValid) {
        console.error("Invalid captcha token");
        return new Response(
          JSON.stringify({ error: "Captcha invalide. Veuillez réessayer." }),
          { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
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

    // Logo HTML Miweha.ai (mark octahedron)
    const logoHtml = `
      <div style="display: inline-block; background: #0a0a0f; border-radius: 12px; padding: 8px; border: 1px solid rgba(34, 211, 238, 0.4);">
        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 64 64" fill="none" role="img" aria-label="Miweha.ai">
          <defs>
            <linearGradient id="leadGem" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#67e8f9"/>
              <stop offset="100%" stop-color="#0ea5e9"/>
            </linearGradient>
          </defs>
          <g transform="translate(8 8)">
            <polygon points="24,0 48,24 24,48 0,24" fill="none" stroke="url(#leadGem)" stroke-width="2.4"/>
            <line x1="24" y1="0" x2="24" y2="48" stroke="#22d3ee" stroke-width="1.2" opacity="0.7"/>
            <line x1="0" y1="24" x2="48" y2="24" stroke="#22d3ee" stroke-width="1.2" opacity="0.7"/>
            <polygon points="24,8 40,24 24,40 8,24" fill="#22d3ee" opacity="0.22"/>
          </g>
        </svg>
      </div>
    `;

    // Professional email signature HTML - cyan theme
    const emailSignature = `
      <table cellpadding="0" cellspacing="0" style="font-family: 'Helvetica Neue', Arial, sans-serif; margin-top: 30px; border-top: 2px solid #22d3ee; padding-top: 20px;">
        <tr>
          <td style="vertical-align: top; padding-right: 15px;">
            <div style="display: inline-flex; align-items: center; justify-content: center; width: 54px; height: 54px; background: #0a0a0f; border-radius: 10px; border: 1px solid rgba(34, 211, 238, 0.3);">
              <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 64 64" fill="none"><g transform="translate(8 8)"><polygon points="24,0 48,24 24,48 0,24" fill="none" stroke="#22d3ee" stroke-width="2.4"/><line x1="24" y1="0" x2="24" y2="48" stroke="#22d3ee" stroke-width="1.2" opacity="0.7"/><line x1="0" y1="24" x2="48" y2="24" stroke="#22d3ee" stroke-width="1.2" opacity="0.7"/><polygon points="24,8 40,24 24,40 8,24" fill="#22d3ee" opacity="0.22"/></g></svg>
            </div>
          </td>
          <td style="vertical-align: top;">
            <p style="margin: 0 0 5px 0; font-size: 16px; font-weight: 600; color: #1a1a1a;">L'équipe Miweha.ai</p>
            <p style="margin: 0 0 10px 0; font-size: 13px; color: #0cc5dd; font-weight: 500;">Votre partenaire pour la transformation IA</p>
            <table cellpadding="0" cellspacing="0" style="font-size: 13px; color: #666;">
              <tr>
                <td style="padding: 2px 0;">
                  <span style="color: #0cc5dd;">🌐</span> <a href="https://miweha.ai" style="color: #1a1a1a; text-decoration: none;">miweha.ai</a>
                </td>
              </tr>
              <tr>
                <td style="padding: 2px 0;">
                  <span style="color: #0cc5dd;">✉️</span> <a href="mailto:contact@miweha.ai" style="color: #1a1a1a; text-decoration: none;">contact@miweha.ai</a>
                </td>
              </tr>
              <tr>
                <td style="padding: 2px 0;">
                  <span style="color: #0cc5dd;">📍</span> 50 avenue des Champs Élysées, 75008 Paris
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
      <p style="font-size: 10px; color: #999; margin-top: 20px; padding-top: 15px; border-top: 1px solid #eee;">
        Ce message est confidentiel. Si vous n'êtes pas le destinataire prévu, veuillez supprimer cet email.
      </p>
    `;

    // Send notification email to team
    const teamEmailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; background-color: #f4f4f7;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f7; padding: 40px 20px;">
          <tr>
            <td align="center">
              <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                <!-- Header -->
                <tr>
                  <td style="background: linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%); padding: 30px 40px; text-align: center; border-bottom: 2px solid #0cc5dd;">
                    <div style="margin-bottom: 15px;">
                      ${logoHtml}
                    </div>
                    <h1 style="color: #ffffff; margin: 0; font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 24px; font-weight: 600;">
                      🎯 Nouveau Lead
                    </h1>
                    <p style="color: rgba(12, 197, 221, 0.9); margin: 10px 0 0 0; font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 14px;">
                      ${sourceLabel}
                    </p>
                  </td>
                </tr>
                
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <table width="100%" cellpadding="0" cellspacing="0" style="font-family: 'Helvetica Neue', Arial, sans-serif;">
                      <!-- Contact Card -->
                      <tr>
                        <td style="background: #f8fafc; border-radius: 8px; padding: 20px; margin-bottom: 20px;">
                          <table width="100%" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="width: 60px; vertical-align: top;">
                                <div style="width: 50px; height: 50px; background: linear-gradient(135deg, #0cc5dd 0%, #0aa5b5 100%); border-radius: 50%; text-align: center; line-height: 50px; color: #0a0a0f; font-size: 20px; font-weight: 600;">
                                  ${safeFirstName.charAt(0)}${safeLastName.charAt(0)}
                                </div>
                              </td>
                              <td style="vertical-align: top;">
                                <p style="margin: 0; font-size: 18px; font-weight: 600; color: #1a1a1a;">${fullName}</p>
                                <p style="margin: 5px 0 0 0; font-size: 14px; color: #0cc5dd;">${safePosition || "Poste non renseigné"}</p>
                                <p style="margin: 5px 0 0 0; font-size: 14px; color: #666;">${safeCompanyName}</p>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      
                      <!-- Details Table -->
                      <tr>
                        <td style="padding-top: 20px;">
                          <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
                            <tr style="background: #f9fafb;">
                              <td colspan="2" style="padding: 12px 16px; font-weight: 600; color: #374151; font-size: 14px; border-bottom: 1px solid #e5e7eb;">
                                📋 Informations détaillées
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6; width: 40%; color: #6b7280; font-size: 14px;">Email</td>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6; font-size: 14px;"><a href="mailto:${safeEmail}" style="color: #0cc5dd; text-decoration: none;">${safeEmail}</a></td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6; color: #6b7280; font-size: 14px;">Téléphone</td>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6; font-size: 14px;">${safePhone || '<span style="color: #9ca3af;">Non renseigné</span>'}</td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6; color: #6b7280; font-size: 14px;">Secteur</td>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6; font-size: 14px;">${safeSector || '<span style="color: #9ca3af;">Non renseigné</span>'}</td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6; color: #6b7280; font-size: 14px;">Effectif</td>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6; font-size: 14px;">${safeEmployeeCount || '<span style="color: #9ca3af;">Non renseigné</span>'}</td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px; ${eligibilityInfo ? 'border-bottom: 1px solid #f3f4f6;' : ''} color: #6b7280; font-size: 14px;">CA annuel</td>
                              <td style="padding: 12px 16px; ${eligibilityInfo ? 'border-bottom: 1px solid #f3f4f6;' : ''} font-size: 14px;">${safeAnnualRevenue || '<span style="color: #9ca3af;">Non renseigné</span>'}</td>
                            </tr>
                            ${data.source === "eligibility_form" && data.isEligible !== undefined ? `
                            <tr>
                              <td style="padding: 12px 16px; color: #6b7280; font-size: 14px;">Éligibilité Osez l'IA</td>
                              <td style="padding: 12px 16px; font-size: 14px;">
                                <span style="display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 13px; font-weight: 500; background: ${data.isEligible ? '#dcfce7' : '#fee2e2'}; color: ${data.isEligible ? '#166534' : '#991b1b'};">
                                  ${data.isEligible ? '✅ Éligible' : '❌ Non éligible'}
                                </span>
                              </td>
                            </tr>
                            ` : ''}
                          </table>
                        </td>
                      </tr>
                      
                      ${safeMessage ? `
                      <!-- Message -->
                      <tr>
                        <td style="padding-top: 20px;">
                          <div style="background: #fffbeb; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 0 8px 8px 0;">
                            <p style="margin: 0 0 8px 0; font-weight: 600; color: #92400e; font-size: 14px;">💬 Message</p>
                            <p style="margin: 0; color: #1a1a1a; font-size: 14px; line-height: 1.6; white-space: pre-wrap;">${safeMessage}</p>
                          </div>
                        </td>
                      </tr>
                      ` : ''}
                    </table>
                  </td>
                </tr>
                
                <!-- Footer -->
                <tr>
                  <td style="background: #f9fafb; padding: 20px 40px; text-align: center; border-top: 1px solid #e5e7eb;">
                    <p style="margin: 0; color: #6b7280; font-size: 12px; font-family: 'Helvetica Neue', Arial, sans-serif;">
                      Lead reçu le ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    // Send confirmation email to prospect
    const confirmationHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; background-color: #f4f4f7;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f7; padding: 40px 20px;">
          <tr>
            <td align="center">
              <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                <!-- Header -->
                <tr>
                  <td style="background: linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%); padding: 30px 40px; text-align: center; border-bottom: 2px solid #22d3ee;">
                    <div style="display: inline-flex; align-items: center; gap: 12px;">
                      <span style="display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; background: #0a0a0f; border-radius: 10px; border: 1px solid rgba(34, 211, 238, 0.4);">
                        <svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 64 64" fill="none" role="img" aria-label="Miweha.ai" style="vertical-align: middle;"><g transform="translate(8 8)"><polygon points="24,0 48,24 24,48 0,24" fill="none" stroke="#22d3ee" stroke-width="2.4"/><line x1="24" y1="0" x2="24" y2="48" stroke="#22d3ee" stroke-width="1.2" opacity="0.7"/><line x1="0" y1="24" x2="48" y2="24" stroke="#22d3ee" stroke-width="1.2" opacity="0.7"/><polygon points="24,8 40,24 24,40 8,24" fill="#22d3ee" opacity="0.22"/></g></svg>
                      </span>
                      <span style="font-family: 'Helvetica Neue', Arial, sans-serif; font-weight: 600; color: #ffffff; font-size: 20px;">Miweha.ai</span>
                    </div>
                  </td>
                </tr>
                
                <!-- Content -->
                <tr>
                  <td style="padding: 40px; font-family: 'Helvetica Neue', Arial, sans-serif;">
                    <h1 style="color: #1a1a1a; margin: 0 0 20px 0; font-size: 28px; font-weight: 600;">
                      Bonjour ${safeFirstName} 👋
                    </h1>
                    
                    <p style="color: #4b5563; font-size: 16px; line-height: 1.6; margin: 0 0 25px 0;">
                      Merci pour votre intérêt ! Nous avons bien reçu votre demande et notre équipe vous recontactera dans les <strong>plus brefs délais</strong>.
                    </p>
                    
                    ${data.source === "eligibility_form" ? `
                    <div style="background: ${data.isEligible ? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)' : 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)'}; border-radius: 12px; padding: 25px; margin: 25px 0; border: 1px solid ${data.isEligible ? '#bbf7d0' : '#fecaca'};">
                      <div style="display: flex; align-items: center; margin-bottom: 12px;">
                        <span style="font-size: 32px; margin-right: 12px;">${data.isEligible ? '🎉' : '💡'}</span>
                        <p style="margin: 0; font-size: 18px; font-weight: 600; color: ${data.isEligible ? '#166534' : '#991b1b'};">
                          Résultat de votre test d'éligibilité
                        </p>
                      </div>
                      <p style="margin: 0 0 15px 0; font-size: 20px; font-weight: 600; color: ${data.isEligible ? '#15803d' : '#b91c1c'};">
                        ${data.isEligible ? "Votre entreprise semble éligible au programme Osez l'IA !" : "Votre entreprise ne semble pas éligible au programme Osez l'IA"}
                      </p>
                      <p style="margin: 0; font-size: 14px; color: #4b5563; line-height: 1.6;">
                        ${data.isEligible 
                          ? "Un conseiller vous contactera prochainement pour valider votre éligibilité et vous accompagner dans les prochaines étapes de votre transformation IA." 
                          : "Pas d'inquiétude ! Nous avons d'autres solutions adaptées pour accompagner votre transformation digitale. Un conseiller vous contactera pour en discuter."
                        }
                      </p>
                    </div>
                    ` : `
                    <div style="background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%); border-radius: 12px; padding: 25px; margin: 25px 0; border: 1px solid #bfdbfe;">
                      <p style="margin: 0 0 10px 0; font-size: 16px; color: #1e40af;">
                        <strong>🚀 Prochaine étape</strong>
                      </p>
                      <p style="margin: 0; font-size: 14px; color: #1e3a8a; line-height: 1.6;">
                        Un conseiller expert en IA vous contactera très prochainement pour discuter de votre projet et vous proposer des solutions personnalisées.
                      </p>
                    </div>
                    `}
                    
                    <p style="color: #4b5563; font-size: 15px; line-height: 1.6; margin: 25px 0;">
                      En attendant, n'hésitez pas à visiter notre site pour en savoir plus sur nos services et nos réalisations.
                    </p>
                    
                    <div style="text-align: center; margin: 30px 0;">
                      <a href="https://miweha.ai" style="display: inline-block; background: linear-gradient(135deg, #22d3ee 0%, #06b6d4 100%); color: #0a0a0f; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 15px;">
                        Découvrir nos services
                      </a>
                    </div>
                    
                    <!-- Signature -->
                    ${emailSignature}
                  </td>
                </tr>
              </table>
              
              <!-- Email Footer -->
              <table width="600" cellpadding="0" cellspacing="0" style="margin-top: 20px;">
                <tr>
                  <td style="text-align: center; padding: 20px;">
                    <p style="margin: 0; color: #9ca3af; font-size: 12px; font-family: 'Helvetica Neue', Arial, sans-serif;">
                      Vous recevez cet email car vous avez soumis un formulaire sur notre site.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    console.log("Sending notification email to team...");
    const teamEmailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Miweha.ai <contact@miweha.ai>",
        to: ["contact@miweha.ai"],
        subject: `Nouveau lead - ${fullName} (${safeCompanyName})`,
        html: teamEmailHtml,
      }),
    });
    
    const teamEmailResult = await teamEmailResponse.json();
    console.log("Team email sent:", teamEmailResult);

    console.log("Sending confirmation email to prospect...");
    const confirmationEmailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Miweha.ai <contact@miweha.ai>",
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
