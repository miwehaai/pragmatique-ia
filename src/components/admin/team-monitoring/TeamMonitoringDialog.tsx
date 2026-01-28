import { TeamMonitoringCore } from "@/components/shared/TeamMonitoringCore";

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
    <TeamMonitoringCore
      crewId={crewId}
      crewName={crewName}
      isAdmin={true}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
}