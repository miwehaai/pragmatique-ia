import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Power, Loader2, Server, CheckCircle, XCircle } from "lucide-react";
import { toast } from "sonner";

interface ServerControlStatus {
  ovh_status: string;
  ollama_ready: boolean;
  auto_enabled: boolean;
  idle_minutes: number;
  last_activity_at: string;
  starting: boolean;
  starting_until: string | null;
  error?: string;
}

export function ServerStartupDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [hasBeenDismissed, setHasBeenDismissed] = useState(false);
  const [startupProgress, setStartupProgress] = useState<"idle" | "starting" | "waiting" | "ready" | "error">("idle");

  // Fetch server status
  const { data: serverStatus, refetch } = useQuery({
    queryKey: ["server-control-status-global"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("ovh-server-control/status", {
        method: "GET",
      });
      if (error) throw error;
      return data as ServerControlStatus;
    },
    refetchInterval: 10000, // Check every 10 seconds
  });

  // Start server mutation
  const startMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("ovh-server-control/start", {
        method: "POST",
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Erreur inconnue");
      return data;
    },
    onSuccess: () => {
      setStartupProgress("waiting");
      toast.success("Démarrage du serveur IA en cours...");
    },
    onError: (error) => {
      setStartupProgress("error");
      toast.error("Erreur lors du démarrage", { description: String(error) });
    },
  });

  // Show dialog when server is off and not dismissed
  useEffect(() => {
    if (serverStatus) {
      const isOff = serverStatus.ovh_status === "SHUTOFF" || serverStatus.ovh_status === "STOPPED";
      const isStarting = serverStatus.starting || serverStatus.ovh_status === "STARTING" || serverStatus.ovh_status === "BUILD";
      
      if (isOff && !hasBeenDismissed && !isStarting) {
        setIsOpen(true);
        setStartupProgress("idle");
      } else if (isStarting) {
        setStartupProgress("waiting");
      } else if (serverStatus.ovh_status === "ACTIVE" && serverStatus.ollama_ready) {
        if (startupProgress === "waiting") {
          setStartupProgress("ready");
          toast.success("Serveur IA prêt !");
          setTimeout(() => {
            setIsOpen(false);
            setHasBeenDismissed(false);
          }, 1500);
        }
      }
    }
  }, [serverStatus, hasBeenDismissed, startupProgress]);

  // Poll more frequently when starting
  useEffect(() => {
    if (startupProgress === "waiting" || startupProgress === "starting") {
      const interval = setInterval(() => {
        refetch();
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [startupProgress, refetch]);

  const handleStart = () => {
    setStartupProgress("starting");
    startMutation.mutate();
  };

  const handleDismiss = () => {
    setIsOpen(false);
    setHasBeenDismissed(true);
  };

  // Reset dismissed state after 5 minutes
  useEffect(() => {
    if (hasBeenDismissed) {
      const timeout = setTimeout(() => {
        setHasBeenDismissed(false);
      }, 5 * 60 * 1000);
      return () => clearTimeout(timeout);
    }
  }, [hasBeenDismissed]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) handleDismiss();
      else setIsOpen(open);
    }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Server className="w-5 h-5" />
            Serveur IA hors ligne
          </DialogTitle>
          <DialogDescription>
            Le serveur IA est actuellement arrêté pour économiser les ressources.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {startupProgress === "idle" && (
            <>
              <Alert>
                <AlertDescription>
                  Pour utiliser les fonctionnalités IA (sandbox, agents, crews), le serveur doit être démarré.
                  Le démarrage prend environ 1-2 minutes.
                </AlertDescription>
              </Alert>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={handleDismiss}>
                  Plus tard
                </Button>
                <Button onClick={handleStart}>
                  <Power className="w-4 h-4 mr-2" />
                  Démarrer le serveur
                </Button>
              </div>
            </>
          )}

          {startupProgress === "starting" && (
            <div className="flex flex-col items-center gap-3 py-4">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Envoi de la commande de démarrage...</p>
            </div>
          )}

          {startupProgress === "waiting" && (
            <div className="flex flex-col items-center gap-3 py-4">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-sm font-medium">Démarrage du serveur en cours...</p>
              <p className="text-xs text-muted-foreground">
                Statut OVH: {serverStatus?.ovh_status || "..."} | 
                Ollama: {serverStatus?.ollama_ready ? "Prêt" : "En attente..."}
              </p>
              <p className="text-xs text-muted-foreground">
                Cela peut prendre 1-2 minutes
              </p>
            </div>
          )}

          {startupProgress === "ready" && (
            <div className="flex flex-col items-center gap-3 py-4">
              <CheckCircle className="w-8 h-8 text-green-500" />
              <p className="text-sm font-medium text-green-600">Serveur IA prêt !</p>
            </div>
          )}

          {startupProgress === "error" && (
            <div className="flex flex-col items-center gap-3 py-4">
              <XCircle className="w-8 h-8 text-destructive" />
              <p className="text-sm font-medium text-destructive">Erreur lors du démarrage</p>
              <Button variant="outline" onClick={() => setStartupProgress("idle")}>
                Réessayer
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
