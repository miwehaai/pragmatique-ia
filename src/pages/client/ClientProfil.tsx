import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  User,
  Mail,
  Phone,
  Building,
  Shield,
  Save,
  Loader2,
  MapPin,
  CreditCard,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  Clock,
  Timer,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";
import { BadgesSection } from "@/components/client/BadgesSection";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function ClientProfil() {
  const { clientUser, user } = useClientAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    nom_complet: "",
    telephone: "",
  });

  // Password change state
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState<number>(30);
  const [isSavingTimeout, setIsSavingTimeout] = useState(false);

  // Update form when clientUser changes
  useEffect(() => {
    if (clientUser) {
      setFormData({
        nom_complet: clientUser.nom_complet || "",
        telephone: clientUser.telephone || "",
      });
    }
  }, [clientUser]);

  // Fetch client info
  const { data: clientInfo } = useQuery({
    queryKey: ["client-info", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;
      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .eq("id", clientUser.client_id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  // Update session timeout when clientInfo loads
  useEffect(() => {
    if (clientInfo?.session_timeout_minutes) {
      setSessionTimeout(clientInfo.session_timeout_minutes);
    }
  }, [clientInfo]);

  // Fetch licence info
  const { data: licence } = useQuery({
    queryKey: ["client-licence", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;
      const { data, error } = await supabase
        .from("licences")
        .select("*")
        .eq("client_id", clientUser.client_id)
        .eq("actif", true)
        .single();
      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  const updateMutation = useMutation({
    mutationFn: async (data: { nom_complet: string; telephone: string }) => {
      if (!clientUser?.id) throw new Error("User not found");

      const { error } = await supabase
        .from("utilisateurs_client")
        .update({
          nom_complet: data.nom_complet,
          telephone: data.telephone || null,
        })
        .eq("id", clientUser.id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Profil mis à jour" });
      queryClient.invalidateQueries({ queryKey: ["client-user"] });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour le profil", variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nom_complet) {
      toast({ title: "Erreur", description: "Le nom est requis", variant: "destructive" });
      return;
    }
    updateMutation.mutate(formData);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!passwordData.newPassword || !passwordData.confirmPassword) {
      toast({ title: "Erreur", description: "Veuillez remplir tous les champs", variant: "destructive" });
      return;
    }

    if (passwordData.newPassword.length < 6) {
      toast({ title: "Erreur", description: "Le nouveau mot de passe doit contenir au moins 6 caractères", variant: "destructive" });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast({ title: "Erreur", description: "Les mots de passe ne correspondent pas", variant: "destructive" });
      return;
    }

    setIsChangingPassword(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: passwordData.newPassword
      });

      if (error) {
        toast({ 
          title: "Erreur", 
          description: error.message === "New password should be different from the old password." 
            ? "Le nouveau mot de passe doit être différent de l'ancien"
            : error.message, 
          variant: "destructive" 
        });
        return;
      }

      toast({ title: "Succès", description: "Votre mot de passe a été modifié avec succès" });
      setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (error) {
      toast({ title: "Erreur", description: "Une erreur est survenue", variant: "destructive" });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSessionTimeoutChange = async (value: string) => {
    const minutes = parseInt(value, 10);
    setSessionTimeout(minutes);
    setIsSavingTimeout(true);

    try {
      const { error } = await supabase
        .from("clients")
        .update({ session_timeout_minutes: minutes })
        .eq("id", clientUser?.client_id);

      if (error) throw error;

      toast({ title: "Succès", description: "Durée d'inactivité mise à jour" });
      queryClient.invalidateQueries({ queryKey: ["client-info"] });
      queryClient.invalidateQueries({ queryKey: ["client-settings"] });
    } catch (error) {
      toast({ title: "Erreur", description: "Impossible de mettre à jour le paramètre", variant: "destructive" });
    } finally {
      setIsSavingTimeout(false);
    }
  };

  const getRoleBadge = (role: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      admin_client: { label: "Administrateur", className: "bg-primary text-primary-foreground" },
      referent_ia: { label: "Référent IA", className: "bg-blue-500/20 text-blue-500" },
      finance: { label: "Finance", className: "bg-green-500/20 text-green-500" },
      utilisateur: { label: "Utilisateur", className: "bg-muted text-muted-foreground" },
    };
    const variant = variants[role] || { label: role, className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  const isClientAdmin = clientUser?.role_client === "admin_client";

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionTitleWithHelp
        title="Mon profil"
        description="Gérez vos informations personnelles"
        tooltip="Mettez à jour vos coordonnées et consultez les informations de votre entreprise et de votre abonnement."
      />

      {/* Badges Section */}
      <BadgesSection />

      {/* Profile Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Informations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nom_complet">Nom complet</Label>
              <Input
                id="nom_complet"
                value={formData.nom_complet}
                onChange={(e) => setFormData({ ...formData, nom_complet: e.target.value })}
                placeholder="Votre nom"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  value={clientUser?.email || user?.email || ""}
                  disabled
                  className="pl-10 bg-muted"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                L'email ne peut pas être modifié depuis cette interface
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="telephone">Téléphone</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="telephone"
                  value={formData.telephone}
                  onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
                  placeholder="+33 6 00 00 00 00"
                  className="pl-10"
                />
              </div>
            </div>

            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Enregistrer
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Role & Access */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Rôle & Accès
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Votre rôle</span>
            {clientUser && getRoleBadge(clientUser.role_client)}
          </div>

          <div className="text-sm text-muted-foreground">
            {clientUser?.role_client === "admin_client" && (
              <p>
                En tant qu'administrateur, vous avez accès à toutes les fonctionnalités
                du portail client et pouvez gérer les utilisateurs de votre organisation.
              </p>
            )}
            {clientUser?.role_client === "referent_ia" && (
              <p>
                En tant que référent IA, vous avez accès aux fonctionnalités avancées
                de gestion des agents IA et des workflows.
              </p>
            )}
            {clientUser?.role_client === "finance" && (
              <p>
                En tant que responsable finance, vous avez accès aux informations
                de facturation et aux documents comptables.
              </p>
            )}
            {clientUser?.role_client === "utilisateur" && (
              <p>
                Vous avez accès aux fonctionnalités de base du portail client.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Session Timeout Settings - Only for admin_client */}
      {isClientAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Timer className="w-5 h-5" />
              Sécurité de la session
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="sessionTimeout">Durée d'inactivité avant déconnexion</Label>
              <div className="flex items-center gap-4">
                <Select
                  value={sessionTimeout.toString()}
                  onValueChange={handleSessionTimeoutChange}
                  disabled={isSavingTimeout}
                >
                  <SelectTrigger className="w-[200px]">
                    <Clock className="w-4 h-4 mr-2 text-muted-foreground" />
                    <SelectValue placeholder="Sélectionner..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5 minutes</SelectItem>
                    <SelectItem value="10">10 minutes</SelectItem>
                    <SelectItem value="15">15 minutes</SelectItem>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="60">1 heure</SelectItem>
                    <SelectItem value="120">2 heures</SelectItem>
                    <SelectItem value="240">4 heures</SelectItem>
                    <SelectItem value="480">8 heures</SelectItem>
                  </SelectContent>
                </Select>
                {isSavingTimeout && <Loader2 className="w-4 h-4 animate-spin" />}
              </div>
              <p className="text-xs text-muted-foreground">
                Ce paramètre s'applique à tous les utilisateurs de votre organisation. 
                Un avertissement sera affiché 2 minutes avant la déconnexion automatique.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Password Change */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5" />
            Changer le mot de passe
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="newPassword">Nouveau mot de passe</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="newPassword"
                  type={showNewPassword ? "text" : "password"}
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                  placeholder="••••••••"
                  className="pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">Minimum 6 caractères</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmer le nouveau mot de passe</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                  placeholder="••••••••"
                  className="pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={isChangingPassword}>
              {isChangingPassword ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4 mr-2" />
              )}
              Changer le mot de passe
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Company Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building className="w-5 h-5" />
            Entreprise
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {clientInfo ? (
            <div className="grid gap-4">
              <div className="flex items-start gap-3">
                <Building className="w-4 h-4 text-muted-foreground mt-1" />
                <div>
                  <p className="text-sm text-muted-foreground">Nom</p>
                  <p className="font-medium">{clientInfo.nom_entreprise}</p>
                </div>
              </div>
              {clientInfo.siret && (
                <div className="flex items-start gap-3">
                  <CreditCard className="w-4 h-4 text-muted-foreground mt-1" />
                  <div>
                    <p className="text-sm text-muted-foreground">SIRET</p>
                    <p className="font-medium">{clientInfo.siret}</p>
                  </div>
                </div>
              )}
              {clientInfo.secteur_activite && (
                <div className="flex items-start gap-3">
                  <Building className="w-4 h-4 text-muted-foreground mt-1" />
                  <div>
                    <p className="text-sm text-muted-foreground">Secteur</p>
                    <p className="font-medium">{clientInfo.secteur_activite}</p>
                  </div>
                </div>
              )}
              {clientInfo.adresse && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-1" />
                  <div>
                    <p className="text-sm text-muted-foreground">Adresse</p>
                    <p className="font-medium">{clientInfo.adresse}</p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              Chargement des informations...
            </p>
          )}
        </CardContent>
      </Card>

      {/* Licence Info */}
      {licence && (
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              Abonnement
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Plan</span>
              <Badge className="bg-primary text-primary-foreground capitalize">
                {licence.plan.replace("_", " ")}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Agents IA autorisés</span>
              <span className="font-medium">{licence.nb_agents_autorises}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Utilisateurs autorisés</span>
              <span className="font-medium">{licence.nb_utilisateurs_autorises}</span>
            </div>
            {licence.date_fin && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Valide jusqu'au</span>
                <span className="font-medium">
                  {format(new Date(licence.date_fin), "dd MMMM yyyy", { locale: fr })}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
