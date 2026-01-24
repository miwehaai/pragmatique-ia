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
import { Power, Loader2, Server, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useServerStartupStore } from "@/hooks/useServerStartup";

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
  
  // Listen for external trigger to show dialog
  const { shouldShow, hide: hideExternal } = useServerStartupStore();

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
      if (!data?.success) {
        // Handle 409 Conflict - server already starting
        const errorMsg = data?.error || "";
        if (errorMsg.includes("not ready") || errorMsg.includes("409") || errorMsg.includes("Conflict")) {
          // Server is already starting, just wait for it
          return { success: true, alreadyStarting: true };
        }
        throw new Error(errorMsg || "Erreur inconnue");
      }
      return data;
    },
    onSuccess: (data) => {
      setStartupProgress("waiting");
      if (data?.alreadyStarting) {
        toast.info("Le serveur est déjà en cours de démarrage...");
      } else {
        toast.success("Démarrage du serveur IA en cours...");
      }
    },
    onError: (error) => {
      const errorMsg = String(error);
      // Handle 409 Conflict gracefully - server already starting
      if (errorMsg.includes("not ready") || errorMsg.includes("409") || errorMsg.includes("Conflict")) {
        setStartupProgress("waiting");
        toast.info("Le serveur est déjà en cours de démarrage...");
        return;
      }
      setStartupProgress("error");
      toast.error("Erreur lors du démarrage", { description: errorMsg });
    },
  });

  // Handle external trigger to show dialog
  useEffect(() => {
    if (shouldShow) {
      setIsOpen(true);
      setHasBeenDismissed(false);
      hideExternal();
      // Auto-start the server when triggered externally
      if (startupProgress === "idle") {
        setStartupProgress("starting");
        startMutation.mutate();
      }
    }
  }, [shouldShow, hideExternal, startupProgress]);

  // Show dialog when server is off and not dismissed
  useEffect(() => {
    if (serverStatus) {
      const isOff = serverStatus.ovh_status === "SHUTOFF" || serverStatus.ovh_status === "STOPPED" || serverStatus.ovh_status === "SHELVED_OFFLOADED";
      const isBooting = serverStatus.ovh_status === "STARTING" || serverStatus.ovh_status === "BUILD";
      const isActive = serverStatus.ovh_status === "ACTIVE";
      const isReady = isActive && serverStatus.ollama_ready;
      
      // Check if starting flag is still valid (not expired)
      const isStillStarting = serverStatus.starting && 
        serverStatus.starting_until && 
        new Date(serverStatus.starting_until) > new Date();
      
      // Server is fully ready - close dialog and show notification (check this FIRST)
      if (isReady && (startupProgress === "waiting" || startupProgress === "starting")) {
        setIsOpen(false);
        setHasBeenDismissed(false);
        setStartupProgress("idle");
        toast.success("Serveur IA opérationnel", {
          description: "Le serveur est prêt à recevoir des requêtes.",
          duration: 4000,
        });
      }
      // Server is booting (OVH starting or valid starting flag) - show starting state
      else if (isBooting || (isStillStarting && !isReady)) {
        setStartupProgress("waiting");
      }
      // Server is off - show dialog if not dismissed
      else if (isOff && !hasBeenDismissed && startupProgress === "idle") {
        setIsOpen(true);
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
              <div className="text-xs text-muted-foreground text-center space-y-1">
                <p>
                  Statut OVH: <span className="font-medium">{serverStatus?.ovh_status || "..."}</span>
                  {serverStatus?.ovh_status === "ACTIVE" && (
                    <span className="text-amber-500 ml-1">• Ollama: {serverStatus?.ollama_ready ? "Prêt" : "Initialisation..."}</span>
                  )}
                </p>
                <p className="text-muted-foreground/70">
                  Cela peut prendre 1-2 minutes
                </p>
              </div>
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
