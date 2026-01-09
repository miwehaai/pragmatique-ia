import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Clock, LogOut } from "lucide-react";

interface SessionTimeoutWarningProps {
  open: boolean;
  remainingSeconds: number;
  onExtend: () => void;
  onLogout: () => void;
}

export function SessionTimeoutWarning({
  open,
  remainingSeconds,
  onExtend,
  onLogout,
}: SessionTimeoutWarningProps) {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  
  const formatTime = () => {
    if (minutes > 0) {
      return `${minutes}:${seconds.toString().padStart(2, "0")}`;
    }
    return `${seconds}s`;
  };

  return (
    <AlertDialog open={open}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-full bg-warning/10 flex items-center justify-center">
              <Clock className="w-6 h-6 text-warning" />
            </div>
            <AlertDialogTitle className="text-lg">
              Session sur le point d'expirer
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-base">
            Votre session va expirer dans{" "}
            <span className="font-bold text-foreground">{formatTime()}</span>{" "}
            en raison d'inactivité.
          </AlertDialogDescription>
          <p className="text-sm text-muted-foreground mt-2">
            Cliquez sur "Rester connecté" pour prolonger votre session, ou vous serez
            automatiquement déconnecté.
          </p>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:gap-0">
          <AlertDialogCancel onClick={onLogout} className="gap-2">
            <LogOut className="w-4 h-4" />
            Se déconnecter
          </AlertDialogCancel>
          <AlertDialogAction onClick={onExtend} className="gap-2">
            <Clock className="w-4 h-4" />
            Rester connecté
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
