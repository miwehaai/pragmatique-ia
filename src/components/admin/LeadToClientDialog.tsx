import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Building, Users, CheckSquare, Loader2 } from "lucide-react";

interface Lead {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  company_name: string;
  position: string | null;
  sector: string | null;
  siret: string | null;
}

interface EtapeAccompagnement {
  id: string;
  code: string;
  libelle: string;
  description: string | null;
  ordre: number;
}

interface LeadToClientDialogProps {
  lead: Lead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function LeadToClientDialog({
  lead,
  open,
  onOpenChange,
  onSuccess,
}: LeadToClientDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [formData, setFormData] = useState({
    nom_entreprise: "",
    siret: "",
    secteur_activite: "",
    email_contact: "",
    telephone_contact: "",
    adresse: "",
    nom_projet: "",
  });
  
  const [selectedEtapes, setSelectedEtapes] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState("client");

  // Fetch etapes accompagnement
  const { data: etapes = [] } = useQuery({
    queryKey: ["etapes-accompagnement"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("etapes_accompagnement")
        .select("*")
        .order("ordre");
      if (error) throw error;
      return data as EtapeAccompagnement[];
    },
  });

  // Pre-fill form when lead changes
  useEffect(() => {
    if (lead) {
      setFormData({
        nom_entreprise: lead.company_name,
        siret: lead.siret || "",
        secteur_activite: lead.sector || "",
        email_contact: lead.email,
        telephone_contact: lead.phone || "",
        adresse: "",
        nom_projet: `Projet ${lead.company_name}`,
      });
      // Select all etapes by default
      setSelectedEtapes(etapes.map((e) => e.id));
    }
  }, [lead, etapes]);

  // Update selected etapes when etapes load
  useEffect(() => {
    if (etapes.length > 0 && selectedEtapes.length === 0) {
      setSelectedEtapes(etapes.map((e) => e.id));
    }
  }, [etapes]);

  const convertMutation = useMutation({
    mutationFn: async () => {
      if (!lead) throw new Error("No lead selected");

      // 1. Create client
      const { data: clientData, error: clientError } = await supabase
        .from("clients")
        .insert({
          nom_entreprise: formData.nom_entreprise,
          siret: formData.siret || null,
          secteur_activite: formData.secteur_activite || null,
          email_contact: formData.email_contact,
          telephone_contact: formData.telephone_contact || null,
          adresse: formData.adresse || null,
        })
        .select()
        .single();

      if (clientError) throw clientError;

      // 2. Create etapes_client for selected etapes
      if (selectedEtapes.length > 0) {
        const etapesClientData = selectedEtapes.map((etapeId) => ({
          client_id: clientData.id,
          etape_id: etapeId,
          active: true,
        }));

        const { error: etapesError } = await supabase
          .from("etapes_client")
          .insert(etapesClientData);

        if (etapesError) throw etapesError;
      }

      // 3. Create initial project
      const { data: projetData, error: projetError } = await supabase
        .from("projets")
        .insert({
          client_id: clientData.id,
          nom_projet: formData.nom_projet,
          statut: "en_preparation",
          date_debut: new Date().toISOString().split("T")[0],
        })
        .select()
        .single();

      if (projetError) throw projetError;

      // 4. Update lead status to "converti" and link to client
      const { error: leadError } = await supabase
        .from("leads")
        .update({
          status: "converti",
          converted_client_id: clientData.id,
        })
        .eq("id", lead.id);

      if (leadError) throw leadError;

      // 5. Create user account with credentials and send email
      const { data: session } = await supabase.auth.getSession();
      const contactName = `${lead.first_name} ${lead.last_name}`;
      
      const accessToken = session?.session?.access_token;
      if (!accessToken) {
        throw new Error("Session expirée, veuillez vous reconnecter");
      }
      
      const { data: userResult, error: userError } = await supabase.functions.invoke(
        "create-client-user-with-credentials",
        {
          body: {
            email: formData.email_contact,
            nom_complet: contactName,
            client_id: clientData.id,
            nom_entreprise: formData.nom_entreprise,
            telephone: formData.telephone_contact || null,
          },
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (userError) {
        console.error("Error creating user:", userError);
        // Don't fail the whole operation - client is created, user can be added later
        toast({
          title: "Client créé",
          description: "Le client a été créé mais l'envoi des identifiants a échoué. Vous pouvez renvoyer les identifiants depuis la fiche client.",
          variant: "default",
        });
      }

      return { client: clientData, projet: projetData, userCreated: !userError };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      
      const message = data.userCreated
        ? `${data.client.nom_entreprise} a été créé avec le projet "${data.projet.nom_projet}". Les identifiants de connexion ont été envoyés par email.`
        : `${data.client.nom_entreprise} a été créé avec le projet "${data.projet.nom_projet}".`;
      
      toast({
        title: "Client créé avec succès",
        description: message,
      });
      onOpenChange(false);
      onSuccess();
    },
    onError: (error) => {
      console.error("Conversion error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de convertir le lead en client",
        variant: "destructive",
      });
    },
  });

  const toggleEtape = (etapeId: string) => {
    setSelectedEtapes((prev) =>
      prev.includes(etapeId)
        ? prev.filter((id) => id !== etapeId)
        : [...prev, etapeId]
    );
  };

  const selectAllEtapes = () => setSelectedEtapes(etapes.map((e) => e.id));
  const deselectAllEtapes = () => setSelectedEtapes([]);

  if (!lead) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building className="w-5 h-5 text-primary" />
            Convertir en client
          </DialogTitle>
          <DialogDescription>
            Créez un client à partir du lead {lead.first_name} {lead.last_name} ({lead.company_name})
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="client" className="gap-2">
              <Building className="w-4 h-4" />
              Informations client
            </TabsTrigger>
            <TabsTrigger value="accompagnement" className="gap-2">
              <CheckSquare className="w-4 h-4" />
              Accompagnement ({selectedEtapes.length}/{etapes.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="client" className="space-y-4 mt-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="nom_entreprise">Nom de l'entreprise *</Label>
                <Input
                  id="nom_entreprise"
                  value={formData.nom_entreprise}
                  onChange={(e) =>
                    setFormData({ ...formData, nom_entreprise: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="siret">SIRET</Label>
                <Input
                  id="siret"
                  value={formData.siret}
                  onChange={(e) =>
                    setFormData({ ...formData, siret: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email_contact">Email de contact *</Label>
                <Input
                  id="email_contact"
                  type="email"
                  value={formData.email_contact}
                  onChange={(e) =>
                    setFormData({ ...formData, email_contact: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="telephone_contact">Téléphone</Label>
                <Input
                  id="telephone_contact"
                  value={formData.telephone_contact}
                  onChange={(e) =>
                    setFormData({ ...formData, telephone_contact: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="secteur_activite">Secteur d'activité</Label>
              <Input
                id="secteur_activite"
                value={formData.secteur_activite}
                onChange={(e) =>
                  setFormData({ ...formData, secteur_activite: e.target.value })
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="adresse">Adresse</Label>
              <Textarea
                id="adresse"
                value={formData.adresse}
                onChange={(e) =>
                  setFormData({ ...formData, adresse: e.target.value })
                }
                rows={2}
              />
            </div>

            <div className="space-y-2 pt-4 border-t">
              <Label htmlFor="nom_projet">Nom du premier projet</Label>
              <Input
                id="nom_projet"
                value={formData.nom_projet}
                onChange={(e) =>
                  setFormData({ ...formData, nom_projet: e.target.value })
                }
                placeholder="Ex: Projet IA Commercial"
              />
            </div>
          </TabsContent>

          <TabsContent value="accompagnement" className="space-y-4 mt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Sélectionnez les étapes d'accompagnement pour ce client
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={selectAllEtapes}
                >
                  Tout sélectionner
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={deselectAllEtapes}
                >
                  Tout désélectionner
                </Button>
              </div>
            </div>

            <div className="space-y-3 max-h-[300px] overflow-y-auto">
              {etapes.map((etape) => (
                <div
                  key={etape.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border transition-colors cursor-pointer ${
                    selectedEtapes.includes(etape.id)
                      ? "bg-primary/5 border-primary/30"
                      : "hover:bg-muted/50"
                  }`}
                  onClick={() => toggleEtape(etape.id)}
                >
                  <Checkbox
                    checked={selectedEtapes.includes(etape.id)}
                    onCheckedChange={() => toggleEtape(etape.id)}
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-medium">
                        {etape.ordre}
                      </span>
                      <span className="font-medium">{etape.libelle}</span>
                    </div>
                    {etape.description && (
                      <p className="text-sm text-muted-foreground mt-1 ml-8">
                        {etape.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {selectedEtapes.length === 0 && (
              <p className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg">
                ⚠️ Aucune étape sélectionnée. Le client n'aura pas d'étapes d'accompagnement configurées.
              </p>
            )}
          </TabsContent>
        </Tabs>

        <div className="flex gap-2 justify-end pt-4 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Annuler
          </Button>
          <Button
            onClick={() => convertMutation.mutate()}
            disabled={
              convertMutation.isPending ||
              !formData.nom_entreprise ||
              !formData.email_contact
            }
          >
            {convertMutation.isPending && (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            )}
            Créer le client
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
