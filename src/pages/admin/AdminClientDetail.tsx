import { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Textarea } from "@/components/ui/textarea";
import { ProjetAvancementManager } from "@/components/admin/ProjetAvancementManager";
import { ClientEtapesConfig } from "@/components/admin/ClientEtapesConfig";
import { AIServerConfig } from "@/components/admin/AIServerConfig";
import { ClientIntegrationsManager } from "@/components/admin/ClientIntegrationsManager";
import {
  ArrowLeft,
  Building,
  Mail,
  Phone,
  MapPin,
  Users,
  FolderKanban,
  FileText,
  Key,
  Bot,
  Plus,
  Loader2,
  UserPlus,
  Eye,
  EyeOff,
  Copy,
  CheckCircle,
  Clock,
  XCircle,
  Bell,
  Send,
  Settings,
  Mail as MailIcon,
} from "lucide-react";

export default function AdminClientDetail() {
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") || "utilisateurs");

  // Sync tab with URL parameter
  useEffect(() => {
    const tabFromUrl = searchParams.get("tab");
    if (tabFromUrl) {
      setActiveTab(tabFromUrl);
    }
  }, [searchParams]);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [showCreateProjet, setShowCreateProjet] = useState(false);
  const [showSendNotification, setShowSendNotification] = useState(false);
  const [showAvancementManager, setShowAvancementManager] = useState<{ id: string; nom: string } | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [userForm, setUserForm] = useState({
    email: "",
    password: "",
    nom_complet: "",
    role_client: "utilisateur" as "admin_client" | "utilisateur" | "referent_ia" | "finance",
    telephone: "",
  });
  const [projetForm, setProjetForm] = useState({
    nom_projet: "",
    date_debut: "",
    statut: "en_preparation" as "en_preparation" | "en_cours" | "suspendu" | "termine",
  });
  const [notificationForm, setNotificationForm] = useState({
    type: "general" as "document" | "ticket" | "agent" | "projet" | "general",
    titre: "",
    message: "",
    lien: "",
  });

  // Fetch client details
  const { data: client, isLoading: isLoadingClient } = useQuery({
    queryKey: ["client", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .eq("id", clientId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });

  // Fetch client users
  const { data: utilisateurs = [] } = useQuery({
    queryKey: ["client-utilisateurs", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("utilisateurs_client")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });

  // Fetch client projects
  const { data: projets = [] } = useQuery({
    queryKey: ["client-projets", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("*, etapes_accompagnement(libelle)")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });

  // Fetch client documents
  const { data: documents = [] } = useQuery({
    queryKey: ["client-documents", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });

  // Fetch client uploaded documents
  const { data: documentsClient = [] } = useQuery({
    queryKey: ["client-documents-client", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents_client")
        .select("*, types_document_client(titre)")
        .eq("client_id", clientId)
        .order("date_upload", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });

  // Fetch API keys
  const { data: clesApi = [] } = useQuery({
    queryKey: ["client-cles-api", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cles_api")
        .select("*")
        .eq("client_id", clientId)
        .order("date_generation", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });

  // Fetch agents IA
  const { data: agents = [] } = useQuery({
    queryKey: ["client-agents", clientId],
    queryFn: async () => {
      const projetIds = projets.map((p) => p.id);
      if (projetIds.length === 0) return [];

      const { data, error } = await supabase
        .from("agents_ia")
        .select("*, projets(nom_projet)")
        .in("projet_id", projetIds)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: projets.length > 0,
  });

  // Fetch tickets support
  const { data: tickets = [] } = useQuery({
    queryKey: ["client-tickets", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets_support")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });

  // Fetch licences
  const { data: licences = [] } = useQuery({
    queryKey: ["client-licences", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("licences")
        .select("*")
        .eq("client_id", clientId)
        .order("date_debut", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });

  // Create user mutation
  const createUserMutation = useMutation({
    mutationFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Non authentifié");

      const response = await supabase.functions.invoke("create-client-user", {
        body: {
          email: userForm.email,
          password: userForm.password,
          nom_complet: userForm.nom_complet,
          client_id: clientId,
          role_client: userForm.role_client,
          telephone: userForm.telephone || undefined,
        },
      });

      if (response.error) throw response.error;
      if (response.data?.error) throw new Error(response.data.error);

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-utilisateurs", clientId] });
      toast.success("Utilisateur créé avec succès");
      setShowCreateUser(false);
      setUserForm({
        email: "",
        password: "",
        nom_complet: "",
        role_client: "utilisateur",
        telephone: "",
      });
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de la création");
    },
  });

  // Create project mutation
  const createProjetMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("projets").insert({
        client_id: clientId,
        nom_projet: projetForm.nom_projet,
        date_debut: projetForm.date_debut || null,
        statut: projetForm.statut,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-projets", clientId] });
      toast.success("Projet créé avec succès");
      setShowCreateProjet(false);
      setProjetForm({ nom_projet: "", date_debut: "", statut: "en_preparation" });
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de la création du projet");
    },
  });

  // Send notification mutation
  const sendNotificationMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("notifications_client").insert({
        client_id: clientId,
        type: notificationForm.type,
        titre: notificationForm.titre,
        message: notificationForm.message || null,
        lien: notificationForm.lien || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Notification envoyée avec succès");
      setShowSendNotification(false);
      setNotificationForm({ type: "general", titre: "", message: "", lien: "" });
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de l'envoi de la notification");
    },
  });

  // Send credentials mutation
  const sendCredentialsMutation = useMutation({
    mutationFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Non authentifié");

      const response = await supabase.functions.invoke("create-client-user-with-credentials", {
        body: {
          email: client?.email_contact,
          nom_complet: client?.nom_entreprise,
          client_id: clientId,
          nom_entreprise: client?.nom_entreprise,
          telephone: client?.telephone_contact || null,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (response.error) throw response.error;
      if (response.data?.error) throw new Error(response.data.error);

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-utilisateurs", clientId] });
      toast.success("Identifiants envoyés par email avec succès");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de l'envoi des identifiants");
    },
  });

  const generatePassword = () => {
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%";
    let password = "";
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setUserForm({ ...userForm, password });
    setShowPassword(true);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copié dans le presse-papier");
  };

  const getRoleBadge = (role: string) => {
    const variants: Record<string, string> = {
      admin_client: "bg-purple-100 text-purple-800",
      referent_ia: "bg-blue-100 text-blue-800",
      finance: "bg-green-100 text-green-800",
      utilisateur: "bg-gray-100 text-gray-800",
    };
    const labels: Record<string, string> = {
      admin_client: "Admin",
      referent_ia: "Référent IA",
      finance: "Finance",
      utilisateur: "Utilisateur",
    };
    return <Badge className={variants[role] || variants.utilisateur}>{labels[role] || role}</Badge>;
  };

  const getStatutBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      en_preparation: { label: "En préparation", className: "bg-yellow-100 text-yellow-800" },
      en_cours: { label: "En cours", className: "bg-blue-100 text-blue-800" },
      suspendu: { label: "Suspendu", className: "bg-orange-100 text-orange-800" },
      termine: { label: "Terminé", className: "bg-green-100 text-green-800" },
    };
    const variant = variants[statut] || { label: statut, className: "bg-gray-100 text-gray-800" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  if (isLoadingClient) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!client) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Client non trouvé</p>
        <Button variant="outline" onClick={() => navigate("/admin/clients")} className="mt-4">
          Retour aux clients
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/admin/clients")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold">{client.nom_entreprise}</h1>
          <p className="text-muted-foreground">Fiche client détaillée</p>
        </div>
        <Button onClick={() => setShowSendNotification(true)} variant="outline">
          <Bell className="w-4 h-4 mr-2" />
          Envoyer une notification
        </Button>
      </div>

      {/* Client Info Card */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-start gap-3">
              <Building className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">Entreprise</p>
                <p className="font-medium">{client.nom_entreprise}</p>
                {client.siret && <p className="text-xs text-muted-foreground">SIRET: {client.siret}</p>}
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="font-medium">{client.email_contact}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">Téléphone</p>
                <p className="font-medium">{client.telephone_contact || "—"}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">Adresse</p>
                <p className="font-medium">{client.adresse || "—"}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Utilisateurs</span>
            </div>
            <p className="text-2xl font-bold">{utilisateurs.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Projets</span>
            </div>
            <p className="text-2xl font-bold">{projets.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Agents IA</span>
            </div>
            <p className="text-2xl font-bold">{agents.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Documents</span>
            </div>
            <p className="text-2xl font-bold">{documents.length + documentsClient.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Clés API</span>
            </div>
            <p className="text-2xl font-bold">{clesApi.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="utilisateurs">Utilisateurs</TabsTrigger>
          <TabsTrigger value="projets">Projets</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="agents">Agents IA</TabsTrigger>
          <TabsTrigger value="integrations">Intégrations</TabsTrigger>
          <TabsTrigger value="api">API & Licences</TabsTrigger>
          <TabsTrigger value="tickets">Support</TabsTrigger>
          <TabsTrigger value="configuration">Configuration</TabsTrigger>
        </TabsList>

        {/* Utilisateurs Tab */}
        <TabsContent value="utilisateurs">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Utilisateurs portail</CardTitle>
              <div className="flex gap-2">
                {utilisateurs.length === 0 && (
                  <Button 
                    variant="outline" 
                    onClick={() => sendCredentialsMutation.mutate()}
                    disabled={sendCredentialsMutation.isPending}
                  >
                    {sendCredentialsMutation.isPending ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <MailIcon className="w-4 h-4 mr-2" />
                    )}
                    Envoyer identifiants par email
                  </Button>
                )}
                <Button onClick={() => setShowCreateUser(true)}>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Créer un accès
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {utilisateurs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucun utilisateur portail</p>
                  <p className="text-sm mt-2">
                    Cliquez sur "Envoyer identifiants par email" pour créer automatiquement un accès et envoyer les identifiants au client.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nom</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Rôle</TableHead>
                      <TableHead>Dernière connexion</TableHead>
                      <TableHead>Créé le</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {utilisateurs.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">{user.nom_complet}</TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>{getRoleBadge(user.role_client)}</TableCell>
                        <TableCell>
                          {user.derniere_connexion
                            ? format(new Date(user.derniere_connexion), "dd/MM/yyyy HH:mm", { locale: fr })
                            : "Jamais"}
                        </TableCell>
                        <TableCell>
                          {format(new Date(user.created_at), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Projets Tab */}
        <TabsContent value="projets">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Projets</CardTitle>
              <Button onClick={() => setShowCreateProjet(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Nouveau projet
              </Button>
            </CardHeader>
            <CardContent>
              {projets.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FolderKanban className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucun projet</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Projet</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Étape actuelle</TableHead>
                      <TableHead>Date début</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {projets.map((projet: any) => (
                      <TableRow key={projet.id}>
                        <TableCell className="font-medium">{projet.nom_projet}</TableCell>
                        <TableCell>{getStatutBadge(projet.statut)}</TableCell>
                        <TableCell>{projet.etapes_accompagnement?.libelle || "—"}</TableCell>
                        <TableCell>
                          {projet.date_debut
                            ? format(new Date(projet.date_debut), "dd/MM/yyyy", { locale: fr })
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowAvancementManager({ id: projet.id, nom: projet.nom_projet })}
                          >
                            <Settings className="w-4 h-4 mr-1" />
                            Avancements
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Documents envoyés au client</CardTitle>
            </CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <p className="text-center py-4 text-muted-foreground">Aucun document</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Titre</TableHead>
                      <TableHead>Catégorie</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {documents.map((doc: any) => (
                      <TableRow key={doc.id}>
                        <TableCell className="font-medium">{doc.titre_affiche}</TableCell>
                        <TableCell>{doc.categorie || "—"}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{doc.statut}</Badge>
                        </TableCell>
                        <TableCell>
                          {format(new Date(doc.created_at), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Documents uploadés par le client</CardTitle>
            </CardHeader>
            <CardContent>
              {documentsClient.length === 0 ? (
                <p className="text-center py-4 text-muted-foreground">Aucun document uploadé</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Date upload</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {documentsClient.map((doc: any) => (
                      <TableRow key={doc.id}>
                        <TableCell className="font-medium">
                          {doc.types_document_client?.titre || "Non spécifié"}
                        </TableCell>
                        <TableCell>
                          {doc.valide_admin ? (
                            <Badge className="bg-green-100 text-green-800">
                              <CheckCircle className="w-3 h-3 mr-1" />
                              Validé
                            </Badge>
                          ) : doc.commentaire_admin ? (
                            <Badge variant="destructive">
                              <XCircle className="w-3 h-3 mr-1" />
                              Rejeté
                            </Badge>
                          ) : (
                            <Badge variant="secondary">
                              <Clock className="w-3 h-3 mr-1" />
                              En attente
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {format(new Date(doc.date_upload), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Agents Tab */}
        <TabsContent value="agents">
          <Card>
            <CardHeader>
              <CardTitle>Agents IA</CardTitle>
            </CardHeader>
            <CardContent>
              {agents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Bot className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Aucun agent IA</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Agent</TableHead>
                      <TableHead>Projet</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Mise en prod</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {agents.map((agent: any) => (
                      <TableRow key={agent.id}>
                        <TableCell className="font-medium">{agent.nom_agent}</TableCell>
                        <TableCell>{agent.projets?.nom_projet || "—"}</TableCell>
                        <TableCell>
                          <Badge className={agent.actif ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                            {agent.actif ? "Actif" : "Inactif"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {agent.date_mise_en_production
                            ? format(new Date(agent.date_mise_en_production), "dd/MM/yyyy", { locale: fr })
                            : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* API & Licences Tab */}
        <TabsContent value="api" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Clés API</CardTitle>
            </CardHeader>
            <CardContent>
              {clesApi.length === 0 ? (
                <p className="text-center py-4 text-muted-foreground">Aucune clé API</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Clé</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Expiration</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clesApi.map((cle: any) => (
                      <TableRow key={cle.id}>
                        <TableCell className="font-mono text-sm">
                          {cle.cle.substring(0, 20)}...
                        </TableCell>
                        <TableCell>
                          <Badge className={cle.active ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                            {cle.active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {format(new Date(cle.date_expiration), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => copyToClipboard(cle.cle)}>
                            <Copy className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Licences</CardTitle>
            </CardHeader>
            <CardContent>
              {licences.length === 0 ? (
                <p className="text-center py-4 text-muted-foreground">Aucune licence</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Plan</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Utilisateurs</TableHead>
                      <TableHead>Agents</TableHead>
                      <TableHead>Période</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {licences.map((licence: any) => (
                      <TableRow key={licence.id}>
                        <TableCell className="font-medium capitalize">{licence.plan}</TableCell>
                        <TableCell>
                          <Badge className={licence.actif ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                            {licence.actif ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>{licence.nb_utilisateurs_autorises}</TableCell>
                        <TableCell>{licence.nb_agents_autorises}</TableCell>
                        <TableCell>
                          {format(new Date(licence.date_debut), "dd/MM/yyyy", { locale: fr })}
                          {licence.date_fin && ` - ${format(new Date(licence.date_fin), "dd/MM/yyyy", { locale: fr })}`}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tickets Tab */}
        <TabsContent value="tickets">
          <Card>
            <CardHeader>
              <CardTitle>Tickets support</CardTitle>
            </CardHeader>
            <CardContent>
              {tickets.length === 0 ? (
                <p className="text-center py-4 text-muted-foreground">Aucun ticket</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Titre</TableHead>
                      <TableHead>Catégorie</TableHead>
                      <TableHead>Priorité</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tickets.map((ticket: any) => (
                      <TableRow key={ticket.id}>
                        <TableCell className="font-medium">{ticket.titre}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{ticket.categorie}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              ticket.priorite === "haute"
                                ? "bg-red-100 text-red-800"
                                : ticket.priorite === "normale"
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-gray-100 text-gray-800"
                            }
                          >
                            {ticket.priorite}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{ticket.statut}</Badge>
                        </TableCell>
                        <TableCell>
                          {format(new Date(ticket.created_at), "dd/MM/yyyy", { locale: fr })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Integrations Tab */}
        <TabsContent value="integrations">
          <ClientIntegrationsManager 
            clientId={clientId!} 
            clientName={client?.nom_entreprise || "Client"} 
          />
        </TabsContent>

        {/* Configuration Tab */}
        <TabsContent value="configuration" className="space-y-6">
          <AIServerConfig clientId={clientId!} client={client} />
          <ClientEtapesConfig clientId={clientId!} />
        </TabsContent>
      </Tabs>

      {/* Create User Dialog */}
      <Dialog open={showCreateUser} onOpenChange={setShowCreateUser}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Créer un accès portail</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nom complet *</Label>
              <Input
                value={userForm.nom_complet}
                onChange={(e) => setUserForm({ ...userForm, nom_complet: e.target.value })}
                placeholder="Jean Dupont"
              />
            </div>
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input
                type="email"
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                placeholder="jean@entreprise.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Mot de passe *</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    placeholder="Mot de passe"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                </div>
                <Button type="button" variant="outline" onClick={generatePassword}>
                  Générer
                </Button>
              </div>
              {userForm.password && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs"
                  onClick={() => copyToClipboard(userForm.password)}
                >
                  <Copy className="w-3 h-3 mr-1" />
                  Copier le mot de passe
                </Button>
              )}
            </div>
            <div className="space-y-2">
              <Label>Rôle</Label>
              <Select
                value={userForm.role_client}
                onValueChange={(v: any) => setUserForm({ ...userForm, role_client: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin_client">Admin client</SelectItem>
                  <SelectItem value="referent_ia">Référent IA</SelectItem>
                  <SelectItem value="finance">Finance</SelectItem>
                  <SelectItem value="utilisateur">Utilisateur</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Téléphone</Label>
              <Input
                value={userForm.telephone}
                onChange={(e) => setUserForm({ ...userForm, telephone: e.target.value })}
                placeholder="06 12 34 56 78"
              />
            </div>
            <Button
              className="w-full"
              onClick={() => createUserMutation.mutate()}
              disabled={!userForm.email || !userForm.password || !userForm.nom_complet || createUserMutation.isPending}
            >
              {createUserMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Création...
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Créer l'utilisateur
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Project Dialog */}
      <Dialog open={showCreateProjet} onOpenChange={setShowCreateProjet}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nouveau projet</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nom du projet *</Label>
              <Input
                value={projetForm.nom_projet}
                onChange={(e) => setProjetForm({ ...projetForm, nom_projet: e.target.value })}
                placeholder="Projet IA Assistant"
              />
            </div>
            <div className="space-y-2">
              <Label>Date de début</Label>
              <Input
                type="date"
                value={projetForm.date_debut}
                onChange={(e) => setProjetForm({ ...projetForm, date_debut: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Statut</Label>
              <Select
                value={projetForm.statut}
                onValueChange={(v: any) => setProjetForm({ ...projetForm, statut: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en_preparation">En préparation</SelectItem>
                  <SelectItem value="en_cours">En cours</SelectItem>
                  <SelectItem value="suspendu">Suspendu</SelectItem>
                  <SelectItem value="termine">Terminé</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              className="w-full"
              onClick={() => createProjetMutation.mutate()}
              disabled={!projetForm.nom_projet || createProjetMutation.isPending}
            >
              {createProjetMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Création...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-2" />
                  Créer le projet
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Send Notification Dialog */}
      <Dialog open={showSendNotification} onOpenChange={setShowSendNotification}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Envoyer une notification</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Type de notification</Label>
              <Select
                value={notificationForm.type}
                onValueChange={(v: any) => setNotificationForm({ ...notificationForm, type: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">Général</SelectItem>
                  <SelectItem value="document">Document</SelectItem>
                  <SelectItem value="projet">Projet</SelectItem>
                  <SelectItem value="ticket">Support</SelectItem>
                  <SelectItem value="agent">Agent IA</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Titre *</Label>
              <Input
                value={notificationForm.titre}
                onChange={(e) => setNotificationForm({ ...notificationForm, titre: e.target.value })}
                placeholder="Nouveau document disponible"
              />
            </div>
            <div className="space-y-2">
              <Label>Message</Label>
              <Textarea
                value={notificationForm.message}
                onChange={(e) => setNotificationForm({ ...notificationForm, message: e.target.value })}
                placeholder="Description détaillée de la notification..."
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>Lien (optionnel)</Label>
              <Input
                value={notificationForm.lien}
                onChange={(e) => setNotificationForm({ ...notificationForm, lien: e.target.value })}
                placeholder="/portail/documents"
              />
              <p className="text-xs text-muted-foreground">
                Lien vers lequel l'utilisateur sera redirigé en cliquant sur la notification
              </p>
            </div>
            <Button
              className="w-full"
              onClick={() => sendNotificationMutation.mutate()}
              disabled={!notificationForm.titre || sendNotificationMutation.isPending}
            >
              {sendNotificationMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Envoi...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Envoyer la notification
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Avancement Manager Modal */}
      {showAvancementManager && (
        <ProjetAvancementManager
          projetId={showAvancementManager.id}
          projetNom={showAvancementManager.nom}
          clientId={clientId!}
          onClose={() => setShowAvancementManager(null)}
        />
      )}
    </div>
  );
}
