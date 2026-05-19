import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
// Public webhook: third-party providers (e.g. Twilio) call this endpoint.
// CORS allowlist would block them - authentication is via signature
// verification in the handler, not via origin.
import { publicWebhookCorsHeaders as corsHeaders } from "../_shared/cors.ts";

// Twilio request signature verification.
// See: https://www.twilio.com/docs/usage/webhooks/webhooks-security
//
// Signature scheme: HMAC-SHA1(authToken, fullUrl + sortedParams.map(k => k + v).join(""))
// Result is base64-encoded and sent in the X-Twilio-Signature header.
async function verifyTwilioSignature(
  url: string,
  params: Record<string, string>,
  signature: string,
  authToken: string,
): Promise<boolean> {
  const sortedKeys = Object.keys(params).sort();
  let data = url;
  for (const key of sortedKeys) {
    data += key + params[key];
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(authToken),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  const sigBytes = new Uint8Array(sigBuf);
  const binary = Array.from(sigBytes, (b) => String.fromCharCode(b)).join("");
  const expected = btoa(binary);

  // Constant-time comparison
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return diff === 0;
}

// deno-lint-ignore no-explicit-any
type AnySupabaseClient = SupabaseClient<any, any, any>;

// Client lookup result interface
interface ClientLookupResult {
  found: boolean;
  userId?: string;
  clientId?: string;
  clientName?: string;
  userName?: string;
  role?: string;
  source: "user" | "client" | "admin" | "unknown";
  isAdmin?: boolean;
  isSuspended?: boolean;
  isClientAdmin?: boolean; // Is this user an admin of their client company
  suspendedReason?: string;
}

// Normalize phone number for comparison
function normalizePhone(phone: string): string {
  let normalized = phone
    .replace("whatsapp:", "")
    .replace(/[\s\-\.]/g, "")
    .trim();
  
  // Handle French international format: +33 → 0
  if (normalized.startsWith("+33")) {
    normalized = "0" + normalized.substring(3);
  }
  // Handle 33 without + prefix
  if (normalized.startsWith("33") && normalized.length === 11) {
    normalized = "0" + normalized.substring(2);
  }
  
  return normalized;
}

// Lookup client by phone number with suspension check
async function lookupClientByPhone(
  supabase: AnySupabaseClient,
  phone: string
): Promise<ClientLookupResult> {
  const normalizedPhone = normalizePhone(phone);
  
  console.log(`Looking up client for phone: ${normalizedPhone} (original: ${phone})`);
  
  // PRIORITY 0: Check for Miweha.ai admin phone numbers
  // Configure via ADMIN_PHONE env (comma-separated list of variants accepted).
  // If ADMIN_PHONE is unset, no phone is treated as admin (fail-closed).
  const adminPhoneEnv = Deno.env.get("ADMIN_PHONE") ?? "";
  const adminPhones = adminPhoneEnv
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  if (adminPhones.length > 0 && (adminPhones.includes(normalizedPhone) || adminPhones.includes(phone))) {
    console.log(`Admin phone detected: ${normalizedPhone}`);
    return {
      found: true,
      clientName: "Miweha.ai",
      userName: "Admin Miweha.ai",
      role: "admin",
      source: "admin",
      isAdmin: true,
    };
  }
  
  // Priority 1: Search in utilisateurs_client by telephone - must be active user
  const { data: userMatch, error: userError } = await supabase
    .from("utilisateurs_client")
    .select(`
      id,
      user_id,
      client_id,
      nom_complet,
      role_client,
      actif,
      clients(id, nom_entreprise, statut)
    `)
    .or(`telephone.eq.${normalizedPhone},telephone.eq.${phone},telephone.eq.+33${normalizedPhone.substring(1)}`)
    .limit(1)
    .maybeSingle();
  
  if (!userError && userMatch) {
    // Handle joined clients data - can be array or object
    const clientData = Array.isArray(userMatch.clients) ? userMatch.clients[0] : userMatch.clients;
    
    // Determine if user is a client admin (admin, administrateur, gerant, dirigeant roles)
    const adminRoles = ["admin", "administrateur", "gerant", "dirigeant", "owner", "responsable"];
    const isClientAdmin = adminRoles.includes((userMatch.role_client || "").toLowerCase());
    
    // CHECK 1: User must be active
    if (!userMatch.actif) {
      console.log(`User ${userMatch.nom_complet} is INACTIVE (isClientAdmin: ${isClientAdmin}) - access denied`);
      return {
        found: false,
        source: "unknown",
        isSuspended: true,
        isClientAdmin,
        suspendedReason: "user_inactive",
      };
    }
    
    // CHECK 2: Client must be in an active status
    const suspendedStatuses = ["suspendu", "resilie", "inactif", "bloque"];
    if (clientData?.statut && suspendedStatuses.includes(clientData.statut.toLowerCase())) {
      console.log(`Client ${clientData.nom_entreprise} is SUSPENDED (status: ${clientData.statut}, isClientAdmin: ${isClientAdmin}) - access denied`);
      return {
        found: false,
        source: "unknown",
        isSuspended: true,
        isClientAdmin,
        clientName: clientData.nom_entreprise,
        suspendedReason: clientData.statut.toLowerCase(),
      };
    }
    
    console.log(`Found user match: ${userMatch.nom_complet} (client: ${clientData?.nom_entreprise}, status: ${clientData?.statut || "actif"}, isClientAdmin: ${isClientAdmin})`);
    return {
      found: true,
      userId: userMatch.user_id,
      clientId: userMatch.client_id,
      clientName: clientData?.nom_entreprise,
      userName: userMatch.nom_complet,
      role: userMatch.role_client,
      source: "user",
      isClientAdmin,
    };
  }
  
  // Priority 2: Search in clients by telephone_contact (this is typically the company admin)
  const { data: clientMatch, error: clientError } = await supabase
    .from("clients")
    .select("id, nom_entreprise, contact_principal, statut")
    .or(`telephone_contact.eq.${normalizedPhone},telephone_contact.eq.${phone},telephone_contact.eq.+33${normalizedPhone.substring(1)}`)
    .limit(1)
    .maybeSingle();
  
  if (!clientError && clientMatch) {
    // CHECK: Client must be in an active status
    const suspendedStatuses = ["suspendu", "resilie", "inactif", "bloque"];
    if (clientMatch.statut && suspendedStatuses.includes(clientMatch.statut.toLowerCase())) {
      console.log(`Client ${clientMatch.nom_entreprise} is SUSPENDED (status: ${clientMatch.statut}) - access denied (contact principal = admin)`);
      return {
        found: false,
        source: "unknown",
        isSuspended: true,
        isClientAdmin: true, // Contact principal is always considered admin
        clientName: clientMatch.nom_entreprise,
        suspendedReason: clientMatch.statut.toLowerCase(),
      };
    }
    
    console.log(`Found client match: ${clientMatch.nom_entreprise} (status: ${clientMatch.statut || "actif"})`);
    return {
      found: true,
      clientId: clientMatch.id,
      clientName: clientMatch.nom_entreprise,
      userName: clientMatch.contact_principal,
      source: "client",
      isClientAdmin: true, // Contact principal is considered admin
    };
  }
  
  console.log(`No client found for phone: ${normalizedPhone}`);
  return {
    found: false,
    source: "unknown",
  };
}

// Split long messages into chunks respecting WhatsApp's 1600 char limit
const MAX_WHATSAPP_LENGTH = 1500; // Safety margin below 1600

function splitMessage(message: string): string[] {
  if (message.length <= MAX_WHATSAPP_LENGTH) {
    return [message];
  }

  const chunks: string[] = [];
  let remaining = message;

  while (remaining.length > 0) {
    if (remaining.length <= MAX_WHATSAPP_LENGTH) {
      chunks.push(remaining);
      break;
    }

    // Find best split point (paragraph, sentence, or word boundary)
    let splitIndex = MAX_WHATSAPP_LENGTH;
    
    // Try to split at paragraph
    const paragraphBreak = remaining.lastIndexOf("\n\n", MAX_WHATSAPP_LENGTH);
    if (paragraphBreak > MAX_WHATSAPP_LENGTH * 0.5) {
      splitIndex = paragraphBreak + 2;
    } else {
      // Try to split at newline
      const lineBreak = remaining.lastIndexOf("\n", MAX_WHATSAPP_LENGTH);
      if (lineBreak > MAX_WHATSAPP_LENGTH * 0.5) {
        splitIndex = lineBreak + 1;
      } else {
        // Try to split at sentence
        const sentenceEnd = Math.max(
          remaining.lastIndexOf(". ", MAX_WHATSAPP_LENGTH),
          remaining.lastIndexOf("! ", MAX_WHATSAPP_LENGTH),
          remaining.lastIndexOf("? ", MAX_WHATSAPP_LENGTH)
        );
        if (sentenceEnd > MAX_WHATSAPP_LENGTH * 0.5) {
          splitIndex = sentenceEnd + 2;
        } else {
          // Fall back to word boundary
          const wordBreak = remaining.lastIndexOf(" ", MAX_WHATSAPP_LENGTH);
          if (wordBreak > MAX_WHATSAPP_LENGTH * 0.3) {
            splitIndex = wordBreak + 1;
          }
        }
      }
    }

    chunks.push(remaining.substring(0, splitIndex).trim());
    remaining = remaining.substring(splitIndex).trim();
  }

  // Add continuation indicators
  if (chunks.length > 1) {
    return chunks.map((chunk, i) => 
      i < chunks.length - 1 ? `${chunk}\n\n_(suite...)_` : chunk
    );
  }

  return chunks;
}

// Twilio WhatsApp integration - sends message (auto-splits if too long)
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

  // Split message if too long
  const chunks = splitMessage(message);
  
  for (const chunk of chunks) {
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
          Body: chunk,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error("Twilio error:", error);
        return false;
      }

      // Small delay between chunks to preserve order
      if (chunks.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 300));
      }
    } catch (error) {
      console.error("Failed to send WhatsApp message:", error);
      return false;
    }
  }

  return true;
}

// Send media (image, document) via WhatsApp with signed URL support
async function sendWhatsAppMedia(to: string, mediaUrl: string, caption?: string): Promise<boolean> {
  const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  const from = Deno.env.get("TWILIO_WHATSAPP_FROM") || Deno.env.get("TWILIO_PHONE_NUMBER");

  if (!accountSid || !authToken || !from) {
    console.error("Twilio credentials not configured");
    return false;
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const auth = btoa(`${accountSid}:${authToken}`);

  const formattedTo = to.startsWith("whatsapp:") ? to : `whatsapp:${to}`;
  const formattedFrom = from.startsWith("whatsapp:") ? from : `whatsapp:${from}`;

  try {
    // Validate URL is accessible before sending
    // Signed URLs from Supabase storage are valid for 24h
    console.log(`Sending media to ${to}: ${mediaUrl.substring(0, 100)}...`);
    
    // Check if URL is a valid signed URL (contains 'token=' parameter)
    const isSignedUrl = mediaUrl.includes('token=');
    if (isSignedUrl) {
      console.log("Using signed URL for media delivery (24h validity)");
    }
    
    const params = new URLSearchParams({
      To: formattedTo,
      From: formattedFrom,
      MediaUrl: mediaUrl,
    });
    
    if (caption) {
      params.append("Body", caption);
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params,
    });

    if (!response.ok) {
      const error = await response.text();
      console.error("Twilio media error:", error);
      
      // If media sending fails, try to send URL as text fallback
      if (error.includes("Media") || error.includes("Unable")) {
        console.log("Media send failed, attempting text fallback with URL");
        return false; // Caller will handle fallback
      }
      return false;
    }

    const result = await response.json();
    console.log(`Media sent successfully to ${to}, SID: ${result.sid}`);
    return true;
  } catch (error) {
    console.error("Failed to send WhatsApp media:", error);
    return false;
  }
}

// Generate a new signed URL for an artifact (for URL refresh)
async function refreshArtifactSignedUrl(
  supabase: AnySupabaseClient, 
  artifactId: string
): Promise<string | null> {
  try {
    const { data: artifact, error } = await supabase
      .from("ai_artifacts")
      .select("output_bucket, output_path")
      .eq("id", artifactId)
      .single();
    
    if (error || !artifact?.output_path) {
      console.error("Artifact not found or no output path:", artifactId);
      return null;
    }
    
    const { data: signedData, error: signedError } = await supabase.storage
      .from(artifact.output_bucket || "ai_images")
      .createSignedUrl(artifact.output_path, 86400); // 24h
    
    if (signedError) {
      console.error("Failed to create signed URL:", signedError);
      return null;
    }
    
    // Update artifact with new preview URL
    await supabase
      .from("ai_artifacts")
      .update({
        preview_url: signedData?.signedUrl,
        payload: {
          signed_url_refreshed_at: new Date().toISOString(),
          signed_url_expires_at: new Date(Date.now() + 86400 * 1000).toISOString(),
        },
      })
      .eq("id", artifactId);
    
    return signedData?.signedUrl || null;
  } catch (err) {
    console.error("Error refreshing signed URL:", err);
    return null;
  }
}

// Artifact interface for generated content
interface CopilotArtifact {
  id: string;
  type: string;
  previewUrl?: string;
}

// Call the copilot-chat function with client context - returns multiple messages and artifacts
async function callCopilot(
  supabaseUrl: string,
  serviceKey: string,
  phone: string,
  message: string,
  clientContext: ClientLookupResult,
  mediaUrl?: string
): Promise<{ messages: string[]; reply: string; artifacts: CopilotArtifact[] }> {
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
      clientId: clientContext.clientId,
      clientContext: {
        isIdentified: clientContext.found,
        clientName: clientContext.clientName,
        userName: clientContext.userName,
        userId: clientContext.userId,
        role: clientContext.role,
        source: clientContext.source,
      },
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
  
  // Return array of messages (orchestrator + specialists) or fallback to single reply
  const messages = data.messages || [data.reply || "Désolé, je n'ai pas pu traiter votre message."];
  
  // Extract artifacts (generated images, etc.)
  const artifacts: CopilotArtifact[] = data.artifacts || [];
  
  return {
    messages,
    reply: data.reply || messages[0] || "Désolé, je n'ai pas pu traiter votre message.",
    artifacts,
  };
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

      // Verify Twilio request signature before trusting the body.
      // If TWILIO_AUTH_TOKEN is not set we treat this as a dev environment and
      // skip verification with a warning rather than 401-ing every request.
      const twilioAuthToken = Deno.env.get("TWILIO_AUTH_TOKEN");
      if (!twilioAuthToken) {
        console.warn(
          "TWILIO_AUTH_TOKEN not set - skipping signature verification (dev mode). " +
            "Set TWILIO_AUTH_TOKEN in Supabase secrets before exposing this endpoint to production traffic.",
        );
      } else {
        const signature = req.headers.get("x-twilio-signature");
        if (!signature) {
          console.warn("Rejected WhatsApp webhook: missing X-Twilio-Signature header");
          return new Response("Unauthorized", { status: 401, headers: corsHeaders });
        }
        const ok = await verifyTwilioSignature(req.url, body, signature, twilioAuthToken);
        if (!ok) {
          console.warn("Rejected WhatsApp webhook: invalid X-Twilio-Signature");
          return new Response("Unauthorized", { status: 401, headers: corsHeaders });
        }
      }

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

      // Lookup client by phone number
      const clientContext = await lookupClientByPhone(supabase, phone);
      
      // Log the lookup attempt for audit
      console.log(`Client lookup result for ${phone.substring(0, 6)}****: found=${clientContext.found}, source=${clientContext.source}`);

      // Handle unidentified OR suspended users
      if (!clientContext.found) {
        let refusalMessage: string;
        
        if (clientContext.isSuspended) {
          // Account is suspended - differentiate message by role
          if (clientContext.isClientAdmin) {
            // Admin user: send payment link
            const paymentUrl = "https://miweha.ai/paiement"; // TODO: Replace with actual Stripe payment link
            
            if (clientContext.suspendedReason === "user_inactive") {
              refusalMessage = `Bonjour ! 👋

⚠️ Votre compte utilisateur a été désactivé.

Pour réactiver votre accès, veuillez régulariser votre abonnement :
💳 ${paymentUrl}

Si vous pensez qu'il s'agit d'une erreur, contactez-nous :
📧 contact@miweha.ai`;
            } else {
              refusalMessage = `Bonjour ! 👋

⚠️ Le compte ${clientContext.clientName || "entreprise"} est actuellement suspendu (${clientContext.suspendedReason}).

En tant qu'administrateur, vous pouvez réactiver votre accès en régularisant votre abonnement :
💳 ${paymentUrl}

Pour toute question :
📧 contact@miweha.ai
📞 06 95 04 83 59`;
            }
          } else {
            // Non-admin user: tell them to contact their company admin
            if (clientContext.suspendedReason === "user_inactive") {
              refusalMessage = `Bonjour ! 👋

⚠️ Votre compte utilisateur a été désactivé par votre administrateur.

Veuillez contacter l'administrateur de votre entreprise${clientContext.clientName ? ` (${clientContext.clientName})` : ""} pour rétablir votre accès.

Si vous n'avez pas ses coordonnées, contactez :
📧 contact@miweha.ai`;
            } else {
              refusalMessage = `Bonjour ! 👋

⚠️ Le compte de votre entreprise${clientContext.clientName ? ` (${clientContext.clientName})` : ""} est actuellement suspendu.

Veuillez contacter l'administrateur de votre entreprise pour rétablir l'accès aux services IA.

Si vous n'avez pas ses coordonnées :
📧 contact@miweha.ai`;
            }
          }
        } else {
          // No account found
          refusalMessage = `Bonjour ! 👋

Aucun agent IA déployé n'est associé à ce numéro de téléphone.

Pour toute demande concernant votre compte ou pour activer l'accès WhatsApp, vous pouvez contacter l'équipe Miweha.ai :
📧 contact@miweha.ai
🌐 miweha.ai

Nous serons ravis de vous accompagner ! 🤖`;
        }
        
        await sendWhatsAppMessage(phone, refusalMessage);
        
        return new Response(
          '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
          {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "text/xml" },
          }
        );
      }

      // Call copilot with client context
      const { messages, artifacts } = await callCopilot(supabaseUrl, serviceKey, phone, messageBody, clientContext, mediaUrl);

      // Send all messages sequentially (orchestrator + specialists)
      for (const msg of messages) {
        if (msg && msg.trim()) {
          await sendWhatsAppMessage(phone, msg);
          // Small delay between messages to ensure order
          if (messages.length > 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
      }

      // Send generated images/media as separate messages
      for (const artifact of artifacts) {
        if (artifact.previewUrl) {
          const caption = artifact.type === "image_generated" 
            ? "🎨 Voici votre image générée !" 
            : artifact.type === "image_analysis"
            ? "👁️ Analyse d'image"
            : "📎 Fichier";
          
          console.log(`Sending artifact: type=${artifact.type}, id=${artifact.id}, url=${artifact.previewUrl.substring(0, 80)}...`);
          
          // Send media with signed URL (24h validity)
          const mediaSuccess = await sendWhatsAppMedia(phone, artifact.previewUrl, caption);
          
          if (!mediaSuccess) {
            // Fallback: try to refresh signed URL and retry once
            console.log(`Media send failed for artifact ${artifact.id}, attempting URL refresh...`);
            const refreshedUrl = await refreshArtifactSignedUrl(supabase, artifact.id);
            
            if (refreshedUrl) {
              const retrySuccess = await sendWhatsAppMedia(phone, refreshedUrl, caption);
              if (!retrySuccess) {
                // Final fallback: send as text message with link
                await sendWhatsAppMessage(phone, `${caption}\n\n🔗 Lien de téléchargement (valide 24h):\n${refreshedUrl}`);
              }
            } else {
              // Can't refresh, send original URL as text
              await sendWhatsAppMessage(phone, `${caption}\n\n🔗 Lien de téléchargement:\n${artifact.previewUrl}`);
            }
          }
          
          // Delay between media messages
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }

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
