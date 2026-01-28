import { useClientAuth } from "@/hooks/useClientAuth";
import { TeamMonitoringCore } from "@/components/shared/TeamMonitoringCore";

interface ClientTeamMonitorProps {
  crewDeploymentId: string;
  crewName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ClientTeamMonitor({
  crewDeploymentId,
  crewName,
  open,
  onOpenChange,
}: ClientTeamMonitorProps) {
  const { clientUser } = useClientAuth();

  return (
    <TeamMonitoringCore
      crewDeploymentId={crewDeploymentId}
      crewName={crewName}
      clientId={clientUser?.client_id}
      isAdmin={false}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
}