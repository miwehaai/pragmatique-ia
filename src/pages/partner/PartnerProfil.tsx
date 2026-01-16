import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePartnerAuth } from "@/hooks/usePartnerAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  User,
  Mail,
  Phone,
  Building,
  Save,
  Loader2,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  Briefcase,
  Percent,
  MapPin,
} from "lucide-react";

export default function PartnerProfil() {
  const { partner, user } = usePartnerAuth();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    nom_complet: "",
    telephone: "",
    adresse: "",
  });
  const [hasChanges, setHasChanges] = useState(false);

  // Password change state
  const [passwordData, setPasswordData] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Update form when partner changes
  useEffect(() => {
    if (partner) {
      setFormData({
        nom_complet: partner.nom_complet || "",
        telephone: partner.telephone || "",
        adresse: partner.adresse || "",
      });
      setHasChanges(false);
    }
  }, [partner]);

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const updateMutation = useMutation({
    mutationFn: async (data: { nom_complet: string; telephone: string; adresse: string }) => {
      if (!partner?.id) throw new Error("Partenaire non trouvé");

      const { error } = await supabase
        .from("partenaires")
        .update({
          nom_complet: data.nom_complet,
          telephone: data.telephone || null,
          adresse: data.adresse || null,
        })
        .eq("id", partner.id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profil mis à jour avec succès");
      setHasChanges(false);
      queryClient.invalidateQueries({ queryKey: ["partner-profile"] });
    },
    onError: () => {
      toast.error("Impossible de mettre à jour le profil");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nom_complet) {
      toast.error("Le nom est requis");
      return;
    }
    updateMutation.mutate(formData);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!passwordData.newPassword || !passwordData.confirmPassword) {
      toast.error("Veuillez remplir tous les champs");
      return;
    }

    if (passwordData.newPassword.length < 6) {
      toast.error("Le nouveau mot de passe doit contenir au moins 6 caractères");
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error("Les mots de passe ne correspondent pas");
      return;
    }

    setIsChangingPassword(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: passwordData.newPassword
      });

      if (error) {
        toast.error(error.message === "New password should be different from the old password." 
          ? "Le nouveau mot de passe doit être différent de l'ancien"
          : error.message);
        return;
      }

      toast.success("Votre mot de passe a été modifié avec succès");
      setPasswordData({ newPassword: "", confirmPassword: "" });
    } catch (error) {
      toast.error("Une erreur est survenue");
    } finally {
      setIsChangingPassword(false);
    }
  };

  const getTypeBadge = (type: string | undefined) => {
    const variants: Record<string, { label: string; className: string }> = {
      apporteur_affaires: { label: "Apporteur d'affaires", className: "bg-emerald-500/20 text-emerald-600" },
      consultant_bpi: { label: "Consultant BPI", className: "bg-blue-500/20 text-blue-600" },
      expert_ia: { label: "Expert IA", className: "bg-purple-500/20 text-purple-600" },
      formateur: { label: "Formateur", className: "bg-orange-500/20 text-orange-600" },
    };
    const variant = variants[type || ""] || { label: type || "Partenaire", className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  if (!partner) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Mon profil</h1>
          <p className="text-muted-foreground">
            Gérez vos informations personnelles
          </p>
        </div>
        {hasChanges && (
          <Badge variant="outline" className="bg-orange-500/10 text-orange-600">
            Modifications non sauvegardées
          </Badge>
        )}
      </div>

      {/* Profile Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Informations personnelles
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nom_complet">Nom complet *</Label>
              <Input
                id="nom_complet"
                value={formData.nom_complet}
                onChange={(e) => handleChange("nom_complet", e.target.value)}
                placeholder="Votre nom"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  value={partner?.email || user?.email || ""}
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
                  onChange={(e) => handleChange("telephone", e.target.value)}
                  placeholder="+33 6 00 00 00 00"
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="adresse">Adresse</Label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="adresse"
                  value={formData.adresse}
                  onChange={(e) => handleChange("adresse", e.target.value)}
                  placeholder="Votre adresse"
                  className="pl-10"
                />
              </div>
            </div>

            <Button type="submit" disabled={updateMutation.isPending || !hasChanges}>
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

      {/* Partner Type & Company Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="w-5 h-5" />
            Informations partenaire
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Type de partenariat</span>
            {getTypeBadge(partner.type_partenaire)}
          </div>

          {partner.nom_structure && (
            <div className="flex items-start gap-3">
              <Building className="w-4 h-4 text-muted-foreground mt-1" />
              <div>
                <p className="text-sm text-muted-foreground">Entreprise</p>
                <p className="font-medium">{partner.nom_structure}</p>
              </div>
            </div>
          )}

          {partner.taux_commission !== null && partner.taux_commission !== undefined && (
            <div className="flex items-start gap-3">
              <Percent className="w-4 h-4 text-muted-foreground mt-1" />
              <div>
                <p className="text-sm text-muted-foreground">Taux de commission</p>
                <p className="font-medium">{partner.taux_commission}%</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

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
    </div>
  );
}
