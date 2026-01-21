import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Twilio WhatsApp integration
async function sendWhatsAppMessage(to: string, message: string): Promise<boolean> {
  const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  const from = Deno.env.get("TWILIO_WHATSAPP_FROM") || Deno.env.get("TWILIO_PHONE_NUMBER");

  if (!accountSid || !authToken || !from) {
    console.error("Twilio credentials not configured");
    return false;
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const auth = btoa(`${accountSid}:${authToken}`);

  // Format phone numbers for WhatsApp
  const formattedTo = to.startsWith("whatsapp:") ? to : `whatsapp:${to}`;
  const formattedFrom = from.startsWith("whatsapp:") ? from : `whatsapp:${from}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        To: formattedTo,
        From: formattedFrom,
        Body: message,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error("Twilio error:", error);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Failed to send WhatsApp message:", error);
    return false;
  }
}

// Call the copilot-chat function
async function callCopilot(
  supabaseUrl: string,
  serviceKey: string,
  phone: string,
  message: string,
  mediaUrl?: string
): Promise<string> {
  const response = await fetch(`${supabaseUrl}/functions/v1/copilot-chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${serviceKey}`,
    },
    body: JSON.stringify({
      source: "whatsapp",
      externalId: phone,
      text: message,
      attachments: mediaUrl
        ? [
            {
              name: "media",
              type: mediaUrl.includes(".pdf") ? "application/pdf" : "image/jpeg",
              content: await fetchMediaAsBase64(mediaUrl),
            },
          ]
        : [],
    }),
  });

  if (!response.ok) {
    throw new Error(`Copilot error: ${response.status}`);
  }

  const data = await response.json();
  return data.reply || "Désolé, je n'ai pas pu traiter votre message.";
}

// Fetch media from URL and convert to base64
async function fetchMediaAsBase64(url: string): Promise<string> {
  try {
    // For Twilio media, we need to authenticate
    const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
    const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
    const auth = btoa(`${accountSid}:${authToken}`);

    const response = await fetch(url, {
      headers: {
        "Authorization": `Basic ${auth}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch media: ${response.status}`);
    }

    const buffer = await response.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
    return base64;
  } catch (error) {
    console.error("Failed to fetch media:", error);
    return "";
  }
}

serve(async (req) => {
  const url = new URL(req.url);

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  try {
    if (req.method === "GET") {
      // Twilio doesn't use verification like Meta, but we can handle basic checks
      return new Response("OK", {
        status: 200,
        headers: corsHeaders,
      });
    }

    if (req.method === "POST") {
      // Parse form data from Twilio
      const formData = await req.formData();
      const body: Record<string, string> = {};
      formData.forEach((value, key) => {
        body[key] = value.toString();
      });

      console.log("WhatsApp webhook received:", JSON.stringify(body));

      // Twilio webhook fields
      const from = body.From || body.WaId; // Phone number
      const messageBody = body.Body || "";
      const numMedia = parseInt(body.NumMedia || "0");
      const mediaUrl = numMedia > 0 ? body.MediaUrl0 : undefined;

      if (!from || !messageBody) {
        return new Response("No message content", {
          status: 200,
          headers: corsHeaders,
        });
      }

      // Clean phone number (remove whatsapp: prefix if present)
      const phone = from.replace("whatsapp:", "");

      // Call copilot
      const reply = await callCopilot(supabaseUrl, serviceKey, phone, messageBody, mediaUrl);

      // Send reply via WhatsApp
      await sendWhatsAppMessage(phone, reply);

      // Twilio expects TwiML response or empty 200
      return new Response(
        '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "text/xml" },
        }
      );
    }

    return new Response("Method not allowed", {
      status: 405,
      headers: corsHeaders,
    });
  } catch (error) {
    console.error("WhatsApp webhook error:", error);
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "text/xml" },
      }
    );
  }
});
