import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface LeadNotificationRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  position?: string;
  companyName: string;
  sector?: string;
  employeeCount?: string;
  annualRevenue?: string;
  message?: string;
  source: "contact_form" | "eligibility_form";
  isEligible?: boolean;
}

const handler = async (req: Request): Promise<Response> => {
  console.log("Received request to send-lead-notification");
  
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const data: LeadNotificationRequest = await req.json();
    console.log("Lead data received:", { ...data, email: data.email.substring(0, 3) + "***" });

    const fullName = `${data.firstName} ${data.lastName}`;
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
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><a href="mailto:${data.email}">${data.email}</a></td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Téléphone</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${data.phone || "Non renseigné"}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Poste</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${data.position || "Non renseigné"}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Entreprise</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${data.companyName}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Secteur</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${data.sector || "Non renseigné"}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Effectif</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${data.employeeCount || "Non renseigné"}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>CA annuel</strong></td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${data.annualRevenue || "Non renseigné"}</td>
          </tr>
          ${eligibilityInfo}
        </table>
        
        ${data.message ? `
          <div style="background: #f8fafc; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <strong>Message :</strong>
            <p style="margin: 10px 0 0 0; white-space: pre-wrap;">${data.message}</p>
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
        subject: `Nouveau lead - ${fullName} (${data.companyName})`,
        html: teamEmailHtml,
      }),
    });
    
    const teamEmailResult = await teamEmailResponse.json();
    console.log("Team email sent:", teamEmailResult);

    // Send confirmation email to prospect
    const confirmationHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #1a1a1a;">Merci ${data.firstName} !</h1>
        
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
  } catch (error: any) {
    console.error("Error in send-lead-notification function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
