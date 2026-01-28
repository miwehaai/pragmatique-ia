import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { TeamLiveMonitor } from "./TeamLiveMonitor";
import { Activity } from "lucide-react";

interface TeamMonitoringDialogProps {
  crewId: string;
  crewName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TeamMonitoringDialog({
  crewId,
  crewName,
  open,
  onOpenChange,
}: TeamMonitoringDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Monitoring en temps réel - {crewName}
          </DialogTitle>
          <DialogDescription>
            Surveillez l'activité de chaque agent et envoyez des instructions directes
          </DialogDescription>
        </DialogHeader>

        <TeamLiveMonitor crewId={crewId} crewName={crewName} />
      </DialogContent>
    </Dialog>
  );
}
