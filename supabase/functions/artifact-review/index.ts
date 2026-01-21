import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ReviewRequest {
  artifactId: string;
  decision: "approved" | "rejected" | "revision_requested";
  comment?: string;
}

interface PublishRequest {
  artifactId: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user from auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const url = new URL(req.url);
    const action = url.pathname.split("/").pop();

    if (action === "review" && req.method === "POST") {
      const body: ReviewRequest = await req.json();
      const { artifactId, decision, comment } = body;

      // Verify artifact exists and is in reviewable state
      const { data: artifact, error: fetchError } = await supabase
        .from("ai_artifacts")
        .select("*")
        .eq("id", artifactId)
        .single();

      if (fetchError || !artifact) {
        return new Response(
          JSON.stringify({ error: "Artifact not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (artifact.status !== "ready_for_review") {
        return new Response(
          JSON.stringify({ error: "Artifact is not in reviewable state" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Insert review record
      const { error: reviewError } = await supabase.from("ai_reviews").insert({
        artifact_id: artifactId,
        reviewer_id: user.id,
        decision,
        comment,
      });

      if (reviewError) throw reviewError;

      // Update artifact status
      const newStatus = decision === "approved" ? "approved" : decision === "rejected" ? "rejected" : "ready_for_review";
      const { error: updateError } = await supabase
        .from("ai_artifacts")
        .update({
          status: newStatus,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
          review_decision: decision,
          review_comment: comment,
          revision_count: decision === "revision_requested" ? (artifact.revision_count || 0) + 1 : artifact.revision_count,
        })
        .eq("id", artifactId);

      if (updateError) throw updateError;

      return new Response(
        JSON.stringify({ success: true, status: newStatus }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "publish" && req.method === "POST") {
      const body: PublishRequest = await req.json();
      const { artifactId } = body;

      // Verify artifact exists and is approved
      const { data: artifact, error: fetchError } = await supabase
        .from("ai_artifacts")
        .select("*")
        .eq("id", artifactId)
        .single();

      if (fetchError || !artifact) {
        return new Response(
          JSON.stringify({ error: "Artifact not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (artifact.status !== "approved") {
        return new Response(
          JSON.stringify({ error: "Only approved artifacts can be published" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Update to published
      const { error: updateError } = await supabase
        .from("ai_artifacts")
        .update({ status: "published" })
        .eq("id", artifactId);

      if (updateError) throw updateError;

      return new Response(
        JSON.stringify({ success: true, status: "published" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // List artifacts for review
    if (req.method === "GET") {
      const status = url.searchParams.get("status") || "ready_for_review";
      const limit = parseInt(url.searchParams.get("limit") || "50");

      const { data: artifacts, error } = await supabase
        .from("ai_artifacts")
        .select(`
          *,
          copilot_conversations(title, source, external_id)
        `)
        .eq("status", status)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;

      // Generate fresh signed URLs for artifacts
      const artifactsWithUrls = await Promise.all(
        (artifacts || []).map(async (artifact) => {
          let previewUrl = artifact.preview_url;

          // Refresh signed URL if we have a path
          if (artifact.output_bucket && artifact.output_path) {
            const { data } = await supabase.storage
              .from(artifact.output_bucket)
              .createSignedUrl(artifact.output_path, 3600);
            previewUrl = data?.signedUrl || previewUrl;
          } else if (artifact.input_bucket && artifact.input_path) {
            const { data } = await supabase.storage
              .from(artifact.input_bucket)
              .createSignedUrl(artifact.input_path, 3600);
            previewUrl = data?.signedUrl || previewUrl;
          }

          return { ...artifact, preview_url: previewUrl };
        })
      );

      return new Response(
        JSON.stringify({ artifacts: artifactsWithUrls }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Not found" }),
      { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Unknown error";
    console.error("Artifact review error:", err);
    return new Response(
      JSON.stringify({ error: errorMsg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
