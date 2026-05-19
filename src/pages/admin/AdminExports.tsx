import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, Database, Loader2, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export default function AdminExports() {
  const [loading, setLoading] = useState(false);
  const [lastExport, setLastExport] = useState<string | null>(null);

  const handleExport = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Session expirée, reconnectez-vous.");

      const url = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/admin-export-database`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Export échoué (${res.status}): ${txt}`);
      }

      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition") ?? "";
      const match = cd.match(/filename="?([^"]+)"?/);
      const filename = match?.[1] ?? `database-export-${Date.now()}.zip`;

      const a = document.createElement("a");
      const objUrl = URL.createObjectURL(blob);
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);

      setLastExport(new Date().toLocaleString("fr-FR"));
      toast({ title: "Export généré", description: `Fichier : ${filename}` });
    } catch (e) {
      toast({
        title: "Erreur",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Exports de données — Admin</title>
      </Helmet>

      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Exports de données</h1>
          <p className="text-muted-foreground mt-1">
            Téléchargez l'intégralité de votre base de données au format CSV.
          </p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Database className="w-5 h-5 text-primary" />
              </div>
              <div>
                <CardTitle>Export complet (ZIP)</CardTitle>
                <CardDescription>
                  Génère un fichier ZIP contenant un CSV par table du schéma public.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-muted-foreground space-y-2">
              <p>• Toutes les tables du schéma <code className="text-xs bg-muted px-1 py-0.5 rounded">public</code> sont incluses.</p>
              <p>• Chaque table devient un fichier <code className="text-xs bg-muted px-1 py-0.5 rounded">{`{nom_table}.csv`}</code>.</p>
              <p>• Un fichier <code className="text-xs bg-muted px-1 py-0.5 rounded">_manifest.json</code> liste le nombre de lignes par table.</p>
              <p>• Plafond de sécurité : 100 000 lignes par table.</p>
            </div>

            <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700 dark:text-amber-400">
                La génération peut prendre jusqu'à 1 minute selon le volume de données.
                Conservez ces fichiers en lieu sûr — ils contiennent toutes les données clients.
              </p>
            </div>

            <Button
              onClick={handleExport}
              disabled={loading}
              size="lg"
              className="w-full sm:w-auto"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Génération en cours...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 mr-2" />
                  Télécharger l'export complet
                </>
              )}
            </Button>

            {lastExport && (
              <p className="text-xs text-muted-foreground">
                Dernier export : {lastExport}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
