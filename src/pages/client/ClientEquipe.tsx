import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { toast } from "sonner";
import {
  Users,
  UserPlus,
  Loader2,
  Mail,
  Shield,
  UserCog,
  Trash2,
  RefreshCw,
  CheckCircle,
  Clock,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { z } from "zod";

interface TeamMember {
  id: string;
  user_id: string;
  email: string;
  nom_complet: string;
  telephone: string | null;
  role_client: string;
  actif: boolean;
  created_at: string;
  must_change_password: boolean | null;
}

const roleLabels: Record<string, string> = {
  admin_client: "Administrateur",
  referent_ia: "Référent IA",
  finance: "Finance",
  utilisateur: "Utilisateur",
};

const roleDescriptions: Record<string, string> = {
  admin_client: "Accès complet à toutes les fonctionnalités",
  referent_ia: "Gestion des agents IA, workflows et monitoring",
  finance: "Accès aux KPIs et impact financier",
  utilisateur: "Accès de base aux documents et formations",
};

const roleColors: Record<string, string> = {
  admin_client: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  referent_ia: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  finance: "bg-green-500/10 text-green-600 border-green-500/20",
  utilisateur: "bg-muted text-muted-foreground border-border",
};

// Validation schema
const inviteSchema = z.object({
  prenom: z.string().trim().min(1, "Le prénom est requis").max(50, "Le prénom est trop long"),
  nom: z.string().trim().min(1, "Le nom est requis").max(50, "Le nom est trop long"),
  email: z.string().trim().email("Email invalide").max(255, "L'email est trop long"),
  role: z.enum(["admin_client", "referent_ia", "finance", "utilisateur"]),
});

export default function ClientEquipe() {
  const { clientUser, user } = useClientAuth();
  const queryClient = useQueryClient();
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [memberToDelete, setMemberToDelete] = useState<TeamMember | null>(null);
  const [memberToResend, setMemberToResend] = useState<TeamMember | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Form state
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("utilisateur");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Fetch team members
  const { data: members = [], isLoading } = useQuery({
    queryKey: ["team-members", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      const { data, error } = await supabase
        .from("utilisateurs_client")
        .select("id, user_id, email, nom_complet, telephone, role_client, actif, created_at, must_change_password")
        .eq("client_id", clientUser.client_id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as TeamMember[];
    },
    enabled: !!clientUser?.client_id,
  });

  // Fetch client info for email
  const { data: clientInfo } = useQuery({
    queryKey: ["client-info", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;
      const { data, error } = await supabase
        .from("clients")
        .select("nom_entreprise")
        .eq("id", clientUser.client_id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  const resetForm = () => {
    setPrenom("");
    setNom("");
    setEmail("");
    setRole("utilisateur");
    setFormErrors({});
  };

  // Invite mutation
  const inviteMutation = useMutation({
    mutationFn: async (data: { prenom: string; nom: string; email: string; role: string }) => {
      const session = await supabase.auth.getSession();
      if (!session.data.session) throw new Error("Non authentifié");
      if (!clientUser?.client_id || !clientInfo?.nom_entreprise) {
        throw new Error("Informations client manquantes");
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-client-team-member`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.data.session.access_token}`,
          },
          body: JSON.stringify({
            email: data.email,
            nom_complet: `${data.prenom} ${data.nom}`,
            client_id: clientUser.client_id,
            nom_entreprise: clientInfo.nom_entreprise,
            role_client: data.role,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Erreur lors de l'invitation");
      }

      return response.json();
    },
    onSuccess: () => {
      toast.success("Invitation envoyée", {
        description: "Un email avec les identifiants de connexion a été envoyé.",
      });
      queryClient.invalidateQueries({ queryKey: ["team-members"] });
      setShowInviteDialog(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error("Erreur", {
        description: error.message,
      });
    },
  });

  // Resend credentials mutation
  const resendMutation = useMutation({
    mutationFn: async (member: TeamMember) => {
      const session = await supabase.auth.getSession();
      if (!session.data.session) throw new Error("Non authentifié");
      if (!clientUser?.client_id || !clientInfo?.nom_entreprise) {
        throw new Error("Informations client manquantes");
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-client-team-member`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.data.session.access_token}`,
          },
          body: JSON.stringify({
            email: member.email,
            nom_complet: member.nom_complet,
            client_id: clientUser.client_id,
            nom_entreprise: clientInfo.nom_entreprise,
            role_client: member.role_client,
            resend: true,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Erreur lors du renvoi");
      }

      return response.json();
    },
    onSuccess: () => {
      toast.success("Identifiants renvoyés", {
        description: "Un nouvel email avec les identifiants a été envoyé.",
      });
      queryClient.invalidateQueries({ queryKey: ["team-members"] });
      setMemberToResend(null);
    },
    onError: (error: Error) => {
      toast.error("Erreur", {
        description: error.message,
      });
      setMemberToResend(null);
    },
  });

  // Delete mutation (soft delete by setting actif = false)
  const deleteMutation = useMutation({
    mutationFn: async (memberId: string) => {
      // Direct update - TypeScript type will be updated after migration
      const { error } = await supabase
        .from("utilisateurs_client")
        .update({ actif: false } as never)
        .eq("id", memberId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Membre désactivé", {
        description: "Le membre a été désactivé de l'équipe.",
      });
      queryClient.invalidateQueries({ queryKey: ["team-members"] });
      setMemberToDelete(null);
    },
    onError: (error: Error) => {
      toast.error("Erreur", {
        description: error.message,
      });
    },
  });

  const handleInvite = () => {
    // Validate form
    const result = inviteSchema.safeParse({ prenom, nom, email, role });
    if (!result.success) {
      const errors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) {
          errors[err.path[0].toString()] = err.message;
        }
      });
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    inviteMutation.mutate({ prenom, nom, email, role });
  };

  // Check if user is admin
  const isAdmin = clientUser?.role_client === "admin_client";

  if (!isAdmin) {
    return (
      <Card>
        <CardHeader className="text-center">
          <Shield className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <CardTitle>Accès restreint</CardTitle>
          <CardDescription>
            Seuls les administrateurs peuvent gérer l'équipe.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const activeMembers = members.filter((m) => m.actif);
  const stats = {
    total: activeMembers.length,
    admins: activeMembers.filter((m) => m.role_client === "admin_client").length,
    pending: activeMembers.filter((m) => m.must_change_password).length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Mon équipe</h1>
          <p className="text-muted-foreground">
            Gérez les membres de votre organisation
          </p>
        </div>
        <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <UserPlus className="h-4 w-4" />
              Inviter un membre
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Inviter un nouveau membre</DialogTitle>
              <DialogDescription>
                Envoyez une invitation avec les identifiants de première connexion
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="prenom">Prénom *</Label>
                  <Input
                    id="prenom"
                    value={prenom}
                    onChange={(e) => setPrenom(e.target.value)}
                    placeholder="Jean"
                    className={formErrors.prenom ? "border-destructive" : ""}
                  />
                  {formErrors.prenom && (
                    <p className="text-xs text-destructive">{formErrors.prenom}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nom">Nom *</Label>
                  <Input
                    id="nom"
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    placeholder="Dupont"
                    className={formErrors.nom ? "border-destructive" : ""}
                  />
                  {formErrors.nom && (
                    <p className="text-xs text-destructive">{formErrors.nom}</p>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jean.dupont@entreprise.com"
                  className={formErrors.email ? "border-destructive" : ""}
                />
                {formErrors.email && (
                  <p className="text-xs text-destructive">{formErrors.email}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Niveau d'accréditation *</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger className={formErrors.role ? "border-destructive" : ""}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(roleLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        <div>
                          <div className="font-medium">{label}</div>
                          <div className="text-xs text-muted-foreground">
                            {roleDescriptions[value]}
                          </div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.role && (
                  <p className="text-xs text-destructive">{formErrors.role}</p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowInviteDialog(false)}>
                Annuler
              </Button>
              <Button onClick={handleInvite} disabled={inviteMutation.isPending}>
                {inviteMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Mail className="h-4 w-4 mr-2" />
                )}
                Envoyer l'invitation
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Membres actifs</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Administrateurs</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.admins}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">En attente activation</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pending}</div>
          </CardContent>
        </Card>
      </div>

      {/* Team Table */}
      <Card>
        <CardHeader>
          <CardTitle>Membres de l'équipe</CardTitle>
          <CardDescription>
            Liste des utilisateurs ayant accès à l'espace client
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : activeMembers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Aucun membre dans l'équipe
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Membre</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Ajouté le</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeMembers.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{member.nom_complet}</div>
                        <div className="text-sm text-muted-foreground">
                          {member.email}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={roleColors[member.role_client]}>
                        {roleLabels[member.role_client] || member.role_client}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {member.must_change_password ? (
                        <Badge variant="outline" className="gap-1 text-orange-600 border-orange-500/20">
                          <Clock className="h-3 w-3" />
                          En attente
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1 text-green-600 border-green-500/20">
                          <CheckCircle className="h-3 w-3" />
                          Actif
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(member.created_at), "dd MMM yyyy", { locale: fr })}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {member.must_change_password && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setMemberToResend(member)}
                            title="Renvoyer les identifiants"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                        )}
                        {member.id !== clientUser?.id && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setMemberToDelete(member)}
                            title="Désactiver le membre"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Resend Confirmation Dialog */}
      <AlertDialog open={!!memberToResend} onOpenChange={() => setMemberToResend(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Renvoyer les identifiants</AlertDialogTitle>
            <AlertDialogDescription>
              Un nouvel email contenant un nouveau mot de passe temporaire sera envoyé à{" "}
              <strong>{memberToResend?.email}</strong>. L'ancien mot de passe sera réinitialisé.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => memberToResend && resendMutation.mutate(memberToResend)}
              disabled={resendMutation.isPending}
            >
              {resendMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Renvoyer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!memberToDelete} onOpenChange={() => setMemberToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Désactiver ce membre ?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{memberToDelete?.nom_complet}</strong> n'aura plus accès à l'espace client.
              Cette action peut être annulée ultérieurement.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => memberToDelete && deleteMutation.mutate(memberToDelete.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Désactiver
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
