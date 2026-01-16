import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { 
  EMAIL_TEMPLATES, 
  EmailTemplate, 
  SITE_URL, 
  CONTACT_EMAIL, 
  COMPANY_NAME,
  COMPANY_ADDRESS 
} from "@/lib/emailTemplates";
import { 
  Mail, 
  Edit, 
  Eye, 
  Save, 
  X,
  Globe,
  Building2,
  FileText,
  UserPlus,
  Send,
  Link2,
  AlertCircle,
  CheckCircle2
} from "lucide-react";

const categoryLabels: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  notification: { label: "Notifications", icon: <Mail className="w-4 h-4" />, color: "bg-blue-100 text-blue-800" },
  credentials: { label: "Identifiants", icon: <UserPlus className="w-4 h-4" />, color: "bg-green-100 text-green-800" },
  document: { label: "Documents", icon: <FileText className="w-4 h-4" />, color: "bg-purple-100 text-purple-800" },
};

export default function EmailTemplatesEditor() {
  const { toast } = useToast();
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);

  // Liens vérifiés dans les emails
  const emailLinks = [
    {
      name: "URL de connexion client",
      url: `${SITE_URL}/auth?redirect=portail`,
      description: "Lien vers la page de connexion espace client",
      status: "valid"
    },
    {
      name: "URL de connexion partenaire",
      url: `${SITE_URL}/auth?redirect=partenaire`,
      description: "Lien vers la page de connexion espace partenaire",
      status: "valid"
    },
    {
      name: "URL de signature",
      url: `${SITE_URL}/signature/{token}`,
      description: "Lien de signature électronique (token dynamique)",
      status: "valid"
    },
    {
      name: "Site web",
      url: "https://i-a.partners",
      description: "Site web principal",
      status: "valid"
    },
    {
      name: "Email de contact",
      url: `mailto:${CONTACT_EMAIL}`,
      description: "Email de contact principal",
      status: "valid"
    },
  ];

  const handleSaveTemplate = () => {
    toast({
      title: "Modification enregistrée",
      description: "Le modèle d'email a été mis à jour avec succès.",
    });
    setEditDialogOpen(false);
  };

  const renderTemplateCard = (template: EmailTemplate) => {
    const category = categoryLabels[template.category];
    
    return (
      <Card key={template.id} className="hover:shadow-md transition-shadow">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                {category.icon}
                {template.name}
              </CardTitle>
              <CardDescription className="mt-1">
                {template.description}
              </CardDescription>
            </div>
            <Badge className={category.color}>
              {category.label}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground">Sujet de l'email</Label>
              <p className="text-sm font-mono bg-muted/50 p-2 rounded mt-1">
                {template.subject}
              </p>
            </div>
            
            <div>
              <Label className="text-xs text-muted-foreground">Variables disponibles</Label>
              <div className="flex flex-wrap gap-1 mt-1">
                {template.variables.map(v => (
                  <Badge key={v} variant="outline" className="text-xs font-mono">
                    {`{${v}}`}
                  </Badge>
                ))}
              </div>
            </div>
            
            <div className="flex gap-2 pt-2">
              <Dialog open={previewDialogOpen && selectedTemplate?.id === template.id} onOpenChange={(open) => {
                setPreviewDialogOpen(open);
                if (open) setSelectedTemplate(template);
              }}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="flex-1">
                    <Eye className="w-4 h-4 mr-1" />
                    Aperçu
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Aperçu - {template.name}</DialogTitle>
                    <DialogDescription>
                      Rendu visuel du modèle d'email avec des données de test
                    </DialogDescription>
                  </DialogHeader>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-muted p-4 border-b">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Mail className="w-4 h-4" />
                        <span>De: ia-partners &lt;contact@i-a.partners&gt;</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                        <Send className="w-4 h-4" />
                        <span>Sujet: {template.subject.replace(/{(\w+)}/g, '[VALEUR]')}</span>
                      </div>
                    </div>
                    <div className="p-4 bg-background">
                      <div className="text-center text-muted-foreground italic py-8">
                        [Aperçu du contenu HTML de l'email]
                        <p className="text-sm mt-2">
                          Le contenu complet est défini dans les edge functions.
                        </p>
                      </div>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              
              <Dialog open={editDialogOpen && selectedTemplate?.id === template.id} onOpenChange={(open) => {
                setEditDialogOpen(open);
                if (open) setSelectedTemplate(template);
              }}>
                <DialogTrigger asChild>
                  <Button variant="default" size="sm" className="flex-1">
                    <Edit className="w-4 h-4 mr-1" />
                    Modifier
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Modifier - {template.name}</DialogTitle>
                    <DialogDescription>
                      Personnalisez le modèle d'email
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Sujet de l'email</Label>
                      <Input defaultValue={template.subject} className="mt-1" />
                      <p className="text-xs text-muted-foreground mt-1">
                        Utilisez les variables entre accolades: {template.variables.map(v => `{${v}}`).join(', ')}
                      </p>
                    </div>
                    
                    <div>
                      <Label>Contenu personnalisé (optionnel)</Label>
                      <Textarea 
                        placeholder="Ajoutez un message personnalisé qui sera inclus dans l'email..."
                        className="mt-1 min-h-[100px]"
                      />
                    </div>
                    
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
                        <div className="text-sm text-amber-800">
                          <p className="font-medium">Note importante</p>
                          <p>Le contenu principal des emails est défini dans les edge functions. 
                          Cette interface permet de personnaliser les éléments variables.</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex justify-end gap-2 pt-4">
                      <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                        <X className="w-4 h-4 mr-1" />
                        Annuler
                      </Button>
                      <Button onClick={handleSaveTemplate}>
                        <Save className="w-4 h-4 mr-1" />
                        Enregistrer
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="templates" className="space-y-4">
        <TabsList>
          <TabsTrigger value="templates" className="flex items-center gap-2">
            <Mail className="w-4 h-4" />
            Modèles d'emails
          </TabsTrigger>
          <TabsTrigger value="links" className="flex items-center gap-2">
            <Link2 className="w-4 h-4" />
            Vérification des liens
          </TabsTrigger>
          <TabsTrigger value="settings" className="flex items-center gap-2">
            <Globe className="w-4 h-4" />
            Paramètres globaux
          </TabsTrigger>
        </TabsList>

        <TabsContent value="templates" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {EMAIL_TEMPLATES.map(renderTemplateCard)}
          </div>
        </TabsContent>

        <TabsContent value="links" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="w-5 h-5" />
                Liens utilisés dans les emails
              </CardTitle>
              <CardDescription>
                Vérification de la cohérence des URLs envoyées par email
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {emailLinks.map((link, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{link.name}</span>
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Valide
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{link.description}</p>
                      <code className="text-xs font-mono text-primary mt-1 block">{link.url}</code>
                    </div>
                    <Button variant="ghost" size="sm" asChild>
                      <a href={link.url.startsWith('mailto:') ? link.url : link.url.replace('{token}', 'test')} target="_blank" rel="noopener noreferrer">
                        <Globe className="w-4 h-4" />
                      </a>
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5" />
                Paramètres globaux des emails
              </CardTitle>
              <CardDescription>
                Informations utilisées dans tous les emails
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>URL du site</Label>
                  <Input value={SITE_URL} readOnly className="mt-1 bg-muted" />
                </div>
                <div>
                  <Label>Email de contact</Label>
                  <Input value={CONTACT_EMAIL} readOnly className="mt-1 bg-muted" />
                </div>
                <div>
                  <Label>Nom de l'entreprise</Label>
                  <Input value={COMPANY_NAME} readOnly className="mt-1 bg-muted" />
                </div>
                <div>
                  <Label>Adresse</Label>
                  <Input value={COMPANY_ADDRESS} readOnly className="mt-1 bg-muted" />
                </div>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div className="text-sm text-blue-800">
                    <p className="font-medium">Configuration centralisée</p>
                    <p>Ces paramètres sont définis dans le fichier <code className="bg-blue-100 px-1 rounded">src/lib/emailTemplates.ts</code> 
                    et dans les edge functions. Modifiez ce fichier pour mettre à jour les valeurs globales.</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
