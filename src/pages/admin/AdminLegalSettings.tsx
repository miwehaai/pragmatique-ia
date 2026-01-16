import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Save, Building2, CreditCard, FileText, AlertTriangle, CheckCircle2, KeyRound, Eye, EyeOff } from "lucide-react";
import { CompanySettings, formatLegalFooter, formatPenaltiesNotice } from "@/lib/companySettingsService";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function AdminLegalSettings() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<Partial<CompanySettings>>({});
  const [hasChanges, setHasChanges] = useState(false);
  
  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Fetch settings
  const { data: settings, isLoading } = useQuery({
    queryKey: ["company-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_settings")
        .select("*")
        .single();

      if (error) throw error;
      return data as CompanySettings;
    },
  });

  // Update settings mutation
  const updateMutation = useMutation({
    mutationFn: async (data: Partial<CompanySettings>) => {
      const { error } = await supabase
        .from("company_settings")
        .update(data)
        .eq("id", settings?.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company-settings"] });
      toast.success("Paramètres enregistrés avec succès");
      setHasChanges(false);
    },
    onError: (error) => {
      toast.error("Erreur lors de l'enregistrement: " + error.message);
    },
  });

  // Initialize form data when settings load
  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleChange = (field: keyof CompanySettings, value: string | number | boolean | null) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const handleSave = () => {
    if (settings?.id) {
      updateMutation.mutate({ ...formData, id: settings.id });
    }
  };

  const handlePasswordChange = async () => {
    if (!newPassword || !confirmPassword) {
      toast.error("Veuillez remplir tous les champs");
      return;
    }
    
    if (newPassword !== confirmPassword) {
      toast.error("Les mots de passe ne correspondent pas");
      return;
    }
    
    if (newPassword.length < 8) {
      toast.error("Le mot de passe doit contenir au moins 8 caractères");
      return;
    }

    setPasswordLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      toast.success("Mot de passe modifié avec succès");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la modification du mot de passe");
    } finally {
      setPasswordLoading(false);
    }
  };

  // Validation des champs obligatoires
  const missingFields: string[] = [];
  if (!formData.siret) missingFields.push("SIRET");
  if (!formData.numero_tva) missingFields.push("Numéro TVA");
  if (!formData.rcs_ville) missingFields.push("RCS");
  if (!formData.capital_social) missingFields.push("Capital social");
  if (!formData.adresse) missingFields.push("Adresse");

  const isComplete = missingFields.length === 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Paramètres légaux</h1>
          <p className="text-muted-foreground">
            Configuration des informations légales pour les documents officiels
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges && (
            <Badge variant="outline" className="bg-orange-500/10 text-orange-600">
              Modifications non sauvegardées
            </Badge>
          )}
          <Button onClick={handleSave} disabled={updateMutation.isPending || !hasChanges}>
            {updateMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Enregistrer
          </Button>
        </div>
      </div>

      {/* Status Card */}
      <Card className={isComplete ? "border-green-500/50 bg-green-500/5" : "border-orange-500/50 bg-orange-500/5"}>
        <CardContent className="pt-4">
          <div className="flex items-center gap-3">
            {isComplete ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                <div>
                  <p className="font-medium text-green-700">Configuration complète</p>
                  <p className="text-sm text-muted-foreground">
                    Tous les champs obligatoires sont renseignés. Vos documents sont conformes.
                  </p>
                </div>
              </>
            ) : (
              <>
                <AlertTriangle className="h-5 w-5 text-orange-500" />
                <div>
                  <p className="font-medium text-orange-700">Configuration incomplète</p>
                  <p className="text-sm text-muted-foreground">
                    Champs manquants: {missingFields.join(", ")}
                  </p>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="identity" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="identity" className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            <span className="hidden sm:inline">Identité</span>
          </TabsTrigger>
          <TabsTrigger value="payment" className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" />
            <span className="hidden sm:inline">Paiement</span>
          </TabsTrigger>
          <TabsTrigger value="legal" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">Mentions</span>
          </TabsTrigger>
          <TabsTrigger value="account" className="flex items-center gap-2">
            <KeyRound className="h-4 w-4" />
            <span className="hidden sm:inline">Compte</span>
          </TabsTrigger>
        </TabsList>

        {/* Identity Tab */}
        <TabsContent value="identity" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Informations d'entreprise</CardTitle>
              <CardDescription>
                Ces informations apparaîtront sur tous vos documents officiels (devis, factures, contrats)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="raison_sociale">Raison sociale *</Label>
                  <Input
                    id="raison_sociale"
                    value={formData.raison_sociale || ""}
                    onChange={(e) => handleChange("raison_sociale", e.target.value)}
                    placeholder="IA Partners"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="forme_juridique">Forme juridique</Label>
                  <Input
                    id="forme_juridique"
                    value={formData.forme_juridique || ""}
                    onChange={(e) => handleChange("forme_juridique", e.target.value)}
                    placeholder="SAS"
                  />
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="siret">SIRET *</Label>
                  <Input
                    id="siret"
                    value={formData.siret || ""}
                    onChange={(e) => handleChange("siret", e.target.value)}
                    placeholder="XXX XXX XXX XXXXX"
                  />
                  <p className="text-xs text-muted-foreground">14 chiffres (SIREN + NIC)</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="siren">SIREN</Label>
                  <Input
                    id="siren"
                    value={formData.siren || ""}
                    onChange={(e) => handleChange("siren", e.target.value)}
                    placeholder="XXX XXX XXX"
                  />
                  <p className="text-xs text-muted-foreground">9 premiers chiffres du SIRET</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="numero_tva">N° TVA intracommunautaire *</Label>
                  <Input
                    id="numero_tva"
                    value={formData.numero_tva || ""}
                    onChange={(e) => handleChange("numero_tva", e.target.value)}
                    placeholder="FRXX XXXXXXXXX"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rcs_ville">RCS (ville) *</Label>
                  <Input
                    id="rcs_ville"
                    value={formData.rcs_ville || ""}
                    onChange={(e) => handleChange("rcs_ville", e.target.value)}
                    placeholder="Paris"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="capital_social">Capital social (€) *</Label>
                  <Input
                    id="capital_social"
                    type="number"
                    value={formData.capital_social || ""}
                    onChange={(e) => handleChange("capital_social", parseFloat(e.target.value) || null)}
                    placeholder="10000"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="code_ape">Code APE/NAF</Label>
                  <Input
                    id="code_ape"
                    value={formData.code_ape || ""}
                    onChange={(e) => handleChange("code_ape", e.target.value)}
                    placeholder="6201Z"
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="adresse">Adresse *</Label>
                <Input
                  id="adresse"
                  value={formData.adresse || ""}
                  onChange={(e) => handleChange("adresse", e.target.value)}
                  placeholder="50 avenue des Champs-Élysées"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="code_postal">Code postal</Label>
                  <Input
                    id="code_postal"
                    value={formData.code_postal || ""}
                    onChange={(e) => handleChange("code_postal", e.target.value)}
                    placeholder="75008"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ville">Ville</Label>
                  <Input
                    id="ville"
                    value={formData.ville || ""}
                    onChange={(e) => handleChange("ville", e.target.value)}
                    placeholder="Paris"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pays">Pays</Label>
                  <Input
                    id="pays"
                    value={formData.pays || ""}
                    onChange={(e) => handleChange("pays", e.target.value)}
                    placeholder="France"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="telephone">Téléphone</Label>
                  <Input
                    id="telephone"
                    value={formData.telephone || ""}
                    onChange={(e) => handleChange("telephone", e.target.value)}
                    placeholder="+33 1 XX XX XX XX"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email || ""}
                    onChange={(e) => handleChange("email", e.target.value)}
                    placeholder="contact@ia-partners.fr"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="site_web">Site web</Label>
                  <Input
                    id="site_web"
                    value={formData.site_web || ""}
                    onChange={(e) => handleChange("site_web", e.target.value)}
                    placeholder="https://ia-partners.fr"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payment Tab */}
        <TabsContent value="payment" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Conditions de paiement</CardTitle>
              <CardDescription>
                Paramètres par défaut pour les factures et devis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="delai_paiement_jours">Délai de paiement (jours)</Label>
                  <Input
                    id="delai_paiement_jours"
                    type="number"
                    value={formData.delai_paiement_jours || 30}
                    onChange={(e) => handleChange("delai_paiement_jours", parseInt(e.target.value) || 30)}
                  />
                  <p className="text-xs text-muted-foreground">
                    La date d'échéance sera calculée automatiquement
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="taux_penalites_retard">Taux de pénalités de retard (%)</Label>
                  <Input
                    id="taux_penalites_retard"
                    type="number"
                    step="0.01"
                    value={formData.taux_penalites_retard || 12}
                    onChange={(e) => handleChange("taux_penalites_retard", parseFloat(e.target.value) || 12)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Minimum légal: 3 fois le taux d'intérêt légal (environ 12%)
                  </p>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Escompte pour paiement anticipé</Label>
                    <p className="text-sm text-muted-foreground">
                      Proposer une remise pour paiement avant échéance
                    </p>
                  </div>
                  <Switch
                    checked={formData.escompte_paiement_anticipe || false}
                    onCheckedChange={(checked) => handleChange("escompte_paiement_anticipe", checked)}
                  />
                </div>

                {formData.escompte_paiement_anticipe && (
                  <div className="space-y-2">
                    <Label htmlFor="taux_escompte">Taux d'escompte (%)</Label>
                    <Input
                      id="taux_escompte"
                      type="number"
                      step="0.1"
                      value={formData.taux_escompte || 0}
                      onChange={(e) => handleChange("taux_escompte", parseFloat(e.target.value) || 0)}
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Legal Tab */}
        <TabsContent value="legal" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Mentions légales personnalisées</CardTitle>
              <CardDescription>
                Textes qui apparaîtront en pied de document
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="mention_penalites">Mention pénalités de retard</Label>
                <Textarea
                  id="mention_penalites"
                  value={formData.mention_penalites || ""}
                  onChange={(e) => handleChange("mention_penalites", e.target.value)}
                  placeholder="En cas de retard de paiement, des pénalités de retard seront appliquées au taux annuel de {taux_penalites}%..."
                  rows={3}
                />
                <p className="text-xs text-muted-foreground">
                  Utilisez {"{taux_penalites}"} pour insérer le taux configuré
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="mention_escompte">Mention escompte</Label>
                <Input
                  id="mention_escompte"
                  value={formData.mention_escompte || ""}
                  onChange={(e) => handleChange("mention_escompte", e.target.value)}
                  placeholder="Pas d'escompte pour paiement anticipé."
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="mention_mediateur">Mention médiateur (B2C)</Label>
                <Textarea
                  id="mention_mediateur"
                  value={formData.mention_mediateur || ""}
                  onChange={(e) => handleChange("mention_mediateur", e.target.value)}
                  placeholder="En cas de litige, vous pouvez contacter le médiateur de la consommation..."
                  rows={3}
                />
                <p className="text-xs text-muted-foreground">
                  Obligatoire pour les contrats avec des particuliers (B2C)
                </p>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Aperçu du pied de page</Label>
                <div className="bg-muted/50 rounded-md p-4 text-sm space-y-1">
                  {formatLegalFooter(formData as CompanySettings).map((line, i) => (
                    <p key={i} className="text-muted-foreground">{line}</p>
                  ))}
                  <p className="text-muted-foreground mt-2 text-xs">
                    {formatPenaltiesNotice(formData as CompanySettings)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Account Tab */}
        <TabsContent value="account" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Changer le mot de passe</CardTitle>
              <CardDescription>
                Modifiez votre mot de passe de connexion administrateur
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="max-w-md space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new_password">Nouveau mot de passe</Label>
                  <div className="relative">
                    <Input
                      id="new_password"
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Minimum 8 caractères
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirm_password">Confirmer le mot de passe</Label>
                  <div className="relative">
                    <Input
                      id="confirm_password"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <Button 
                  onClick={handlePasswordChange} 
                  disabled={passwordLoading || !newPassword || !confirmPassword}
                  className="w-full"
                >
                  {passwordLoading ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4 mr-2" />
                  )}
                  Modifier le mot de passe
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
