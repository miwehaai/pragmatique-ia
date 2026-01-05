import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
} from "lucide-react";

export default function ClientProfil() {
  const { clientUser, user } = useClientAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    nom_complet: clientUser?.nom_complet || "",
    telephone: clientUser?.telephone || "",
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

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-display font-bold">Mon profil</h1>
        <p className="text-muted-foreground">Gérez vos informations personnelles</p>
      </div>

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

      {/* Company Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building className="w-5 h-5" />
            Entreprise
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">
            Pour modifier les informations de votre entreprise, veuillez contacter
            votre gestionnaire de compte AI-Partners.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
