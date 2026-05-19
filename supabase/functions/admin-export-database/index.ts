import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { zipSync, strToU8 } from "https://esm.sh/fflate@0.8.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows || rows.length === 0) return "";
  const headers = Array.from(
    rows.reduce<Set<string>>((acc, r) => {
      Object.keys(r ?? {}).forEach((k) => acc.add(k));
      return acc;
    }, new Set())
  );
  const escape = (v: unknown): string => {
    if (v === null || v === undefined) return "";
    let s: string;
    if (typeof v === "object") {
      try { s = JSON.stringify(v); } catch { s = String(v); }
    } else {
      s = String(v);
    }
    if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => escape((row as any)[h])).join(","));
  }
  return lines.join("\n");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

    // --- Auth: verify caller is admin ---
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) {
      return new Response(JSON.stringify({ error: "Missing auth" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);

    const { data: isAdminData, error: roleErr } = await admin.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });
    if (roleErr || !isAdminData) {
      return new Response(JSON.stringify({ error: "Forbidden: admin only" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // --- List all public tables ---
    const { data: tablesRaw, error: tblErr } = await admin
      .schema("information_schema" as any)
      .from("tables")
      .select("table_name")
      .eq("table_schema", "public")
      .eq("table_type", "BASE TABLE");

    let tables: string[] = [];
    if (tblErr || !tablesRaw) {
      // Fallback via pg_meta-like RPC unavailable; try a known curated list as last resort
      return new Response(JSON.stringify({ error: "Could not list tables", details: tblErr?.message }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } else {
      tables = (tablesRaw as { table_name: string }[]).map((t) => t.table_name).sort();
    }

    // --- Dump each table as CSV ---
    const files: Record<string, Uint8Array> = {};
    const manifest: { table: string; rows: number; error?: string }[] = [];

    for (const table of tables) {
      try {
        // pull in pages of 1000 to bypass default limit
        const pageSize = 1000;
        let from = 0;
        let all: any[] = [];
        // hard cap to protect memory: 100k rows per table
        const HARD_CAP = 100_000;
        while (all.length < HARD_CAP) {
          const { data, error } = await admin
            .from(table)
            .select("*")
            .range(from, from + pageSize - 1);
          if (error) {
            manifest.push({ table, rows: all.length, error: error.message });
            break;
          }
          if (!data || data.length === 0) break;
          all = all.concat(data);
          if (data.length < pageSize) break;
          from += pageSize;
        }
        const csv = toCsv(all);
        files[`${table}.csv`] = strToU8(csv);
        manifest.push({ table, rows: all.length });
      } catch (e) {
        manifest.push({ table, rows: 0, error: (e as Error).message });
        files[`${table}.csv`] = strToU8("");
      }
    }

    files["_manifest.json"] = strToU8(
      JSON.stringify(
        {
          exported_at: new Date().toISOString(),
          exported_by: userData.user.email,
          tables: manifest,
        },
        null,
        2
      )
    );

    const zipped = zipSync(files, { level: 6 });

    const filename = `database-export-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.zip`;
    return new Response(zipped, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
