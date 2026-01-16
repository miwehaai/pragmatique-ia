import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Find approved payment requests without invoices
    const { data: requests, error } = await supabaseClient
      .from("demandes_paiement_partenaire")
      .select(`*, partenaires(nom_complet, email)`)
      .in("statut", ["approuvee", "payee"])
      .is("facture_partenaire_id", null);

    if (error) throw error;

    // Create admin notifications for each missing invoice
    for (const request of requests || []) {
      await supabaseClient.from("notifications_admin").insert({
        type: "facture_manquante",
        titre: "Rappel: Facture manquante",
        message: `La demande de paiement de ${request.partenaires?.nom_complet} (${request.montant} €) n'a pas de facture`,
        lien: "/admin/partenaires",
        metadata: { demande_id: request.id, partenaire_id: request.partenaire_id },
      });
    }

    return new Response(JSON.stringify({ checked: requests?.length || 0 }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
