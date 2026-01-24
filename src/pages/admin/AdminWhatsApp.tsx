import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { 
  MessageCircle, 
  Phone, 
  Send, 
  CheckCircle, 
  XCircle, 
  RefreshCw, 
  Users, 
  Building2, 
  Settings,
  Pencil,
  Copy,
  ExternalLink
} from "lucide-react";

interface UserWithPhone {
  id: string;
  user_id: string | null;
  nom_complet: string;
  telephone: string | null;
  email: string | null;
  role_client: string | null;
  client_id: string;
  clients: { nom_entreprise: string } | null;
}

interface ClientWithPhone {
  id: string;
  nom_entreprise: string;
  telephone_contact: string | null;
  email_contact: string | null;
}

export default function AdminWhatsApp() {
  const queryClient = useQueryClient();
  const [testPhone, setTestPhone] = useState("");
  const [testMessage, setTestMessage] = useState("Ceci est un message de test depuis IA Partners 🤖");
  const [isTesting, setIsTesting] = useState(false);
  const [editingUser, setEditingUser] = useState<UserWithPhone | null>(null);
  const [editingClient, setEditingClient] = useState<ClientWithPhone | null>(null);
  const [newPhone, setNewPhone] = useState("");

  const { data: users = [], isLoading: loadingUsers } = useQuery({
    queryKey: ["whatsapp-users"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("utilisateurs_client")
        .select(`
          id,
          user_id,
          nom_complet,
          telephone,
          email,
          role_client,
          client_id,
          clients(nom_entreprise)
        `)
        .order("nom_complet");
      
      if (error) throw error;
      return data as unknown as UserWithPhone[];
    },
  });

  const { data: clients = [], isLoading: loadingClients } = useQuery({
    queryKey: ["whatsapp-clients"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise, telephone_contact, email_contact")
        .order("nom_entreprise");
      
      if (error) throw error;
      return data as ClientWithPhone[];
    },
  });

  const updateUserPhone = useMutation({
    mutationFn: async ({ userId, phone }: { userId: string; phone: string }) => {
      const { error } = await supabase
        .from("utilisateurs_client")
        .update({ telephone: phone || null })
        .eq("id", userId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["whatsapp-users"] });
      toast.success("Numéro mis à jour");
      setEditingUser(null);
      setNewPhone("");
    },
    onError: (error) => {
      toast.error("Erreur: " + error.message);
    },
  });

  const updateClientPhone = useMutation({
    mutationFn: async ({ clientId, phone }: { clientId: string; phone: string }) => {
      const { error } = await supabase
        .from("clients")
        .update({ telephone_contact: phone || null })
        .eq("id", clientId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["whatsapp-clients"] });
      toast.success("Numéro mis à jour");
      setEditingClient(null);
      setNewPhone("");
    },
    onError: (error) => {
      toast.error("Erreur: " + error.message);
    },
  });

  const sendTestMessage = async () => {
    if (!testPhone) {
      toast.error("Veuillez entrer un numéro de téléphone");
      return;
    }

    setIsTesting(true);
    try {
      const { error } = await supabase.functions.invoke("whatsapp-webhook", {
        method: "POST",
        body: {
          From: `whatsapp:${testPhone}`,
          Body: testMessage,
          NumMedia: "0",
        },
      });

      if (error) throw error;
      toast.success("Message de test envoyé !");
    } catch (error) {
      toast.error("Erreur d'envoi: " + (error as Error).message);
    } finally {
      setIsTesting(false);
    }
  };

  const usersWithPhone = users.filter(u => u.telephone);
  const usersWithoutPhone = users.filter(u => !u.telephone);
  const clientsWithPhone = clients.filter(c => c.telephone_contact);

  const webhookUrl = "https://bsudcnkdclkcplojcvou.supabase.co/functions/v1/whatsapp-webhook";

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copié !");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <MessageCircle className="h-8 w-8 text-green-500" />
            WhatsApp Integration
          </h1>
          <p className="text-muted-foreground mt-1">
            Gérez les numéros autorisés à communiquer avec l'orchestrateur IA
          </p>
        </div>
        <Button 
          variant="outline" 
          onClick={() => queryClient.invalidateQueries({ queryKey: ["whatsapp-users", "whatsapp-clients"] })}
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Actualiser
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Utilisateurs avec WhatsApp</p>
                <p className="text-2xl font-bold text-green-600">{usersWithPhone.length}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Sans numéro</p>
                <p className="text-2xl font-bold text-orange-600">{usersWithoutPhone.length}</p>
              </div>
              <XCircle className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Entreprises connectées</p>
                <p className="text-2xl font-bold text-blue-600">{clientsWithPhone.length}</p>
              </div>
              <Building2 className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total utilisateurs</p>
                <p className="text-2xl font-bold">{users.length}</p>
              </div>
              <Users className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Configuration Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Configuration Twilio
          </CardTitle>
          <CardDescription>
            URL du webhook à configurer dans Twilio Console
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
            <code className="flex-1 text-sm break-all">{webhookUrl}</code>
            <Button variant="ghost" size="sm" onClick={() => copyToClipboard(webhookUrl)}>
              <Copy className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href="https://console.twilio.com/us1/develop/sms/try-it-out/whatsapp-learn" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
              </a>
            </Button>
          </div>
          <div className="text-sm text-muted-foreground">
            <p>1. Allez dans <strong>Twilio Console → Messaging → WhatsApp Sandbox</strong></p>
            <p>2. Collez l'URL ci-dessus dans "When a message comes in"</p>
            <p>3. Méthode: <strong>HTTP POST</strong></p>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="users" className="space-y-4">
        <TabsList>
          <TabsTrigger value="users" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Utilisateurs ({users.length})
          </TabsTrigger>
          <TabsTrigger value="clients" className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Entreprises ({clients.length})
          </TabsTrigger>
          <TabsTrigger value="test" className="flex items-center gap-2">
            <Send className="h-4 w-4" />
            Test
          </TabsTrigger>
        </TabsList>

        {/* Users Tab */}
        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle>Utilisateurs clients</CardTitle>
              <CardDescription>
                Les utilisateurs avec un numéro de téléphone peuvent envoyer des messages WhatsApp à l'IA
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingUsers ? (
                <div className="text-center py-8 text-muted-foreground">Chargement...</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nom</TableHead>
                      <TableHead>Entreprise</TableHead>
                      <TableHead>Rôle</TableHead>
                      <TableHead>Téléphone</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">{user.nom_complet}</TableCell>
                        <TableCell>{user.clients?.nom_entreprise || "-"}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{user.role_client || "Utilisateur"}</Badge>
                        </TableCell>
                        <TableCell>
                          {user.telephone ? (
                            <div className="flex items-center gap-2">
                              <Phone className="h-4 w-4 text-green-500" />
                              {user.telephone}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">Non renseigné</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {user.telephone ? (
                            <Badge className="bg-green-100 text-green-700">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Activé
                            </Badge>
                          ) : (
                            <Badge variant="secondary">
                              <XCircle className="h-3 w-3 mr-1" />
                              Inactif
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => {
                              setEditingUser(user);
                              setNewPhone(user.telephone || "");
                            }}
                          >
                            <Pencil className="h-4 w-4" />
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

        {/* Clients Tab */}
        <TabsContent value="clients">
          <Card>
            <CardHeader>
              <CardTitle>Entreprises</CardTitle>
              <CardDescription>
                Les numéros de contact des entreprises servent de fallback si l'utilisateur n'est pas trouvé
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingClients ? (
                <div className="text-center py-8 text-muted-foreground">Chargement...</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Entreprise</TableHead>
                      <TableHead>Email contact</TableHead>
                      <TableHead>Téléphone</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clients.map((client) => (
                      <TableRow key={client.id}>
                        <TableCell className="font-medium">{client.nom_entreprise}</TableCell>
                        <TableCell>{client.email_contact || "-"}</TableCell>
                        <TableCell>
                          {client.telephone_contact ? (
                            <div className="flex items-center gap-2">
                              <Phone className="h-4 w-4 text-blue-500" />
                              {client.telephone_contact}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">Non renseigné</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {client.telephone_contact ? (
                            <Badge className="bg-blue-100 text-blue-700">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Connecté
                            </Badge>
                          ) : (
                            <Badge variant="secondary">
                              <XCircle className="h-3 w-3 mr-1" />
                              Non connecté
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => {
                              setEditingClient(client);
                              setNewPhone(client.telephone_contact || "");
                            }}
                          >
                            <Pencil className="h-4 w-4" />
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

        {/* Test Tab */}
        <TabsContent value="test">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="h-5 w-5" />
                Tester l'intégration
              </CardTitle>
              <CardDescription>
                Simulez un message WhatsApp entrant pour vérifier le fonctionnement
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="test-phone">Numéro de téléphone (format: +33612345678)</Label>
                  <Input
                    id="test-phone"
                    placeholder="+33612345678"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="test-message">Message</Label>
                  <Textarea
                    id="test-message"
                    placeholder="Votre message de test..."
                    value={testMessage}
                    onChange={(e) => setTestMessage(e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              <Button onClick={sendTestMessage} disabled={isTesting}>
                {isTesting ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Envoi en cours...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Envoyer le test
                  </>
                )}
              </Button>
              <p className="text-sm text-muted-foreground">
                ⚠️ Ce test simule la réception d'un message. Si le numéro est enregistré, 
                l'orchestrateur Alex répondra via WhatsApp.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit User Dialog */}
      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier le numéro WhatsApp</DialogTitle>
            <DialogDescription>
              {editingUser?.nom_complet} - {editingUser?.clients?.nom_entreprise}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Numéro de téléphone</Label>
              <Input
                placeholder="0612345678 ou +33612345678"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                Le numéro sera normalisé automatiquement
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingUser(null)}>
              Annuler
            </Button>
            <Button 
              onClick={() => editingUser && updateUserPhone.mutate({ userId: editingUser.id, phone: newPhone })}
              disabled={updateUserPhone.isPending}
            >
              {updateUserPhone.isPending ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Client Dialog */}
      <Dialog open={!!editingClient} onOpenChange={(open) => !open && setEditingClient(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier le numéro WhatsApp</DialogTitle>
            <DialogDescription>
              {editingClient?.nom_entreprise}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Numéro de téléphone</Label>
              <Input
                placeholder="0612345678 ou +33612345678"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingClient(null)}>
              Annuler
            </Button>
            <Button 
              onClick={() => editingClient && updateClientPhone.mutate({ clientId: editingClient.id, phone: newPhone })}
              disabled={updateClientPhone.isPending}
            >
              {updateClientPhone.isPending ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
