import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Mail, 
  MessageSquare, 
  Database, 
  Shield, 
  CreditCard, 
  Globe, 
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Info,
  Image,
  Wrench,
  FileText,
  Key,
  Server,
  Cloud,
  Eye,
  EyeOff,
  Edit2,
  Save,
  X,
  Bot
} from "lucide-react";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import AssetsManager from "@/components/admin/AssetsManager";
import PDFTemplateEditor from "@/components/admin/PDFTemplateEditor";

interface Tool {
  name: string;
  category: string;
  description: string;
  usage: string;
  url: string;
  icon: React.ReactNode;
  status: "active" | "configured" | "pending";
  envVars?: string[];
}

const tools: Tool[] = [
  {
    name: "OVHcloud",
    category: "Infrastructure",
    description: "Serveur dédié et API cloud",
    usage: "Hébergement serveur Ollama, infrastructure cloud",
    url: "https://ovhcloud.com",
    icon: <Cloud className="h-5 w-5" />,
    status: "active",
    envVars: ["OVH_APPLICATION_KEY", "OVH_APPLICATION_SECRET", "OVH_CONSUMER_KEY"]
  },
  {
    name: "Ollama",
    category: "IA",
    description: "Serveur de modèles IA locaux",
    usage: "ChatBot IA, génération de texte, agents IA",
    url: "https://ollama.ai",
    icon: <Bot className="h-5 w-5" />,
    status: "active",
    envVars: ["OLLAMA_USER", "OLLAMA_PASSWORD"]
  },
  {
    name: "ElevenLabs",
    category: "IA",
    description: "Synthèse vocale et reconnaissance vocale IA",
    usage: "Voice-to-text pour les formulaires, génération de voix pour les agents IA",
    url: "https://elevenlabs.io",
    icon: <Bot className="h-5 w-5" />,
    status: "active",
    envVars: ["ELEVENLABS_API_KEY"]
  },
  {
    name: "Resend",
    category: "Email",
    description: "Service d'envoi d'emails transactionnels",
    usage: "Envoi de devis, factures, demandes de signature, notifications",
    url: "https://resend.com",
    icon: <Mail className="h-5 w-5" />,
    status: "active",
    envVars: ["RESEND_API_KEY"]
  },
  {
    name: "Twilio",
    category: "SMS",
    description: "Service d'envoi de SMS",
    usage: "Envoi de codes OTP pour la signature électronique",
    url: "https://twilio.com",
    icon: <MessageSquare className="h-5 w-5" />,
    status: "active",
    envVars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_PHONE_NUMBER"]
  },
  {
    name: "Supabase",
    category: "Backend",
    description: "Base de données PostgreSQL, authentification, stockage",
    usage: "Stockage des données, authentification utilisateurs, stockage fichiers",
    url: "https://supabase.com",
    icon: <Database className="h-5 w-5" />,
    status: "active",
    envVars: ["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"]
  },
  {
    name: "hCaptcha",
    category: "Sécurité",
    description: "Protection anti-bot et captcha",
    usage: "Protection des formulaires publics (contact, éligibilité, partenaire)",
    url: "https://hcaptcha.com",
    icon: <Shield className="h-5 w-5" />,
    status: "active",
    envVars: ["VITE_HCAPTCHA_SITE_KEY", "HCAPTCHA_SECRET_KEY"]
  },
  {
    name: "jsPDF",
    category: "Documents",
    description: "Génération de documents PDF côté client",
    usage: "Génération de devis, factures, certificats de signature",
    url: "https://github.com/parallax/jsPDF",
    icon: <Globe className="h-5 w-5" />,
    status: "active"
  },
  {
    name: "html2canvas",
    category: "Documents",
    description: "Capture d'écran HTML vers canvas",
    usage: "Capture de signatures manuscrites pour les PDF",
    url: "https://html2canvas.hertzen.com",
    icon: <Globe className="h-5 w-5" />,
    status: "active"
  },
  {
    name: "Framer Motion",
    category: "UI/UX",
    description: "Bibliothèque d'animations React",
    usage: "Animations et transitions dans l'interface",
    url: "https://www.framer.com/motion",
    icon: <Globe className="h-5 w-5" />,
    status: "active"
  },
  {
    name: "Recharts",
    category: "Visualisation",
    description: "Bibliothèque de graphiques React",
    usage: "Graphiques dans les tableaux de bord (impact, monitoring)",
    url: "https://recharts.org",
    icon: <Globe className="h-5 w-5" />,
    status: "active"
  },
  {
    name: "TanStack Query",
    category: "Data",
    description: "Gestion du cache et des requêtes API",
    usage: "Cache et synchronisation des données avec Supabase",
    url: "https://tanstack.com/query",
    icon: <Database className="h-5 w-5" />,
    status: "active"
  },
  {
    name: "React Hook Form",
    category: "Formulaires",
    description: "Gestion des formulaires React",
    usage: "Tous les formulaires de l'application",
    url: "https://react-hook-form.com",
    icon: <Globe className="h-5 w-5" />,
    status: "active"
  },
  {
    name: "Zod",
    category: "Validation",
    description: "Validation de schémas TypeScript",
    usage: "Validation des données de formulaires",
    url: "https://zod.dev",
    icon: <Shield className="h-5 w-5" />,
    status: "active"
  },
  {
    name: "Radix UI",
    category: "UI",
    description: "Composants UI accessibles et non stylisés",
    usage: "Base des composants shadcn/ui",
    url: "https://radix-ui.com",
    icon: <Globe className="h-5 w-5" />,
    status: "active"
  },
  {
    name: "Tailwind CSS",
    category: "Styling",
    description: "Framework CSS utility-first",
    usage: "Styles de toute l'application",
    url: "https://tailwindcss.com",
    icon: <Globe className="h-5 w-5" />,
    status: "active"
  },
  {
    name: "date-fns",
    category: "Utilitaires",
    description: "Manipulation de dates JavaScript",
    usage: "Formatage et manipulation des dates",
    url: "https://date-fns.org",
    icon: <Globe className="h-5 w-5" />,
    status: "active"
  }
];

// API Keys configuration - matching secrets stored in Supabase
interface ApiKeyConfig {
  name: string;
  description: string;
  service: string;
  secretName: string;
  icon: React.ReactNode;
  isEditable: boolean;
}

const apiKeysConfig: ApiKeyConfig[] = [
  {
    name: "OVH Application Key",
    description: "Clé d'application OVHcloud API",
    service: "OVHcloud",
    secretName: "OVH_APPLICATION_KEY",
    icon: <Cloud className="h-4 w-4" />,
    isEditable: true
  },
  {
    name: "OVH Application Secret",
    description: "Secret d'application OVHcloud API",
    service: "OVHcloud",
    secretName: "OVH_APPLICATION_SECRET",
    icon: <Cloud className="h-4 w-4" />,
    isEditable: true
  },
  {
    name: "OVH Consumer Key",
    description: "Clé consommateur OVHcloud API",
    service: "OVHcloud",
    secretName: "OVH_CONSUMER_KEY",
    icon: <Cloud className="h-4 w-4" />,
    isEditable: true
  },
  {
    name: "Ollama User",
    description: "Utilisateur d'authentification Ollama",
    service: "Ollama",
    secretName: "OLLAMA_USER",
    icon: <Bot className="h-4 w-4" />,
    isEditable: true
  },
  {
    name: "Ollama Password",
    description: "Mot de passe d'authentification Ollama",
    service: "Ollama",
    secretName: "OLLAMA_PASSWORD",
    icon: <Bot className="h-4 w-4" />,
    isEditable: true
  },
  {
    name: "Resend API Key",
    description: "Clé API pour l'envoi d'emails",
    service: "Resend",
    secretName: "RESEND_API_KEY",
    icon: <Mail className="h-4 w-4" />,
    isEditable: true
  },
  {
    name: "Twilio Account SID",
    description: "Identifiant de compte Twilio",
    service: "Twilio",
    secretName: "TWILIO_ACCOUNT_SID",
    icon: <MessageSquare className="h-4 w-4" />,
    isEditable: true
  },
  {
    name: "Twilio Auth Token",
    description: "Token d'authentification Twilio",
    service: "Twilio",
    secretName: "TWILIO_AUTH_TOKEN",
    icon: <MessageSquare className="h-4 w-4" />,
    isEditable: true
  },
  {
    name: "Twilio Phone Number",
    description: "Numéro de téléphone Twilio",
    service: "Twilio",
    secretName: "TWILIO_PHONE_NUMBER",
    icon: <MessageSquare className="h-4 w-4" />,
    isEditable: true
  },
  {
    name: "hCaptcha Secret Key",
    description: "Clé secrète hCaptcha",
    service: "hCaptcha",
    secretName: "HCAPTCHA_SECRET_KEY",
    icon: <Shield className="h-4 w-4" />,
    isEditable: true
  },
  {
    name: "Lovable API Key",
    description: "Clé API Lovable (gérée par le système)",
    service: "Lovable",
    secretName: "LOVABLE_API_KEY",
    icon: <Key className="h-4 w-4" />,
    isEditable: false
  },
  {
    name: "ElevenLabs API Key",
    description: "Clé API pour la synthèse et reconnaissance vocale",
    service: "ElevenLabs",
    secretName: "ELEVENLABS_API_KEY",
    icon: <Bot className="h-4 w-4" />,
    isEditable: false
  }
];

const categories = [...new Set(tools.map(t => t.category))];

const getStatusBadge = (status: Tool["status"]) => {
  switch (status) {
    case "active":
      return (
        <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Actif
        </Badge>
      );
    case "configured":
      return (
        <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">
          <Info className="h-3 w-3 mr-1" />
          Configuré
        </Badge>
      );
    case "pending":
      return (
        <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20">
          <AlertCircle className="h-3 w-3 mr-1" />
          En attente
        </Badge>
      );
  }
};

const getCategoryColor = (category: string) => {
  const colors: Record<string, string> = {
    "Infrastructure": "bg-blue-500/10 text-blue-600 border-blue-500/20",
    "IA": "bg-purple-500/10 text-purple-600 border-purple-500/20",
    "Email": "bg-pink-500/10 text-pink-600 border-pink-500/20",
    "SMS": "bg-fuchsia-500/10 text-fuchsia-600 border-fuchsia-500/20",
    "Backend": "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
    "Sécurité": "bg-red-500/10 text-red-600 border-red-500/20",
    "Documents": "bg-orange-500/10 text-orange-600 border-orange-500/20",
    "UI/UX": "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
    "Visualisation": "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
    "Data": "bg-teal-500/10 text-teal-600 border-teal-500/20",
    "Formulaires": "bg-lime-500/10 text-lime-600 border-lime-500/20",
    "Validation": "bg-rose-500/10 text-rose-600 border-rose-500/20",
    "UI": "bg-sky-500/10 text-sky-600 border-sky-500/20",
    "Styling": "bg-violet-500/10 text-violet-600 border-violet-500/20",
    "Utilitaires": "bg-slate-500/10 text-slate-600 border-slate-500/20",
  };
  return colors[category] || "bg-gray-500/10 text-gray-600 border-gray-500/20";
};

// Component for API Key editing
function ApiKeyEditor({ config, onUpdate }: { config: ApiKeyConfig; onUpdate: (secretName: string, value: string) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [showValue, setShowValue] = useState(false);
  const [newValue, setNewValue] = useState("");

  const handleSave = () => {
    if (newValue.trim()) {
      onUpdate(config.secretName, newValue);
      setNewValue("");
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setNewValue("");
    setIsEditing(false);
  };

  return (
    <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="p-2 bg-primary/10 rounded-lg">
          {config.icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-medium flex items-center gap-2">
            {config.name}
            <Badge variant="outline" className="text-xs">
              {config.service}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground truncate">
            {config.description}
          </p>
          {isEditing && (
            <div className="mt-2 flex items-center gap-2">
              <div className="relative flex-1 max-w-md">
                <Input
                  type={showValue ? "text" : "password"}
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  placeholder="Nouvelle valeur..."
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
                  onClick={() => setShowValue(!showValue)}
                >
                  {showValue ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              <Button size="sm" onClick={handleSave} disabled={!newValue.trim()}>
                <Save className="h-4 w-4 mr-1" />
                Enregistrer
              </Button>
              <Button size="sm" variant="outline" onClick={handleCancel}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </div>
      {!isEditing && (
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono text-xs">
            ••••••••
          </Badge>
          {config.isEditable ? (
            <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              <Edit2 className="h-4 w-4 mr-1" />
              Modifier
            </Button>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">
              Système
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminOutils() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const externalServices = tools.filter(t => t.envVars && t.envVars.length > 0);
  const libraries = tools.filter(t => !t.envVars || t.envVars.length === 0);

  const handleUpdateApiKey = (secretName: string, value: string) => {
    // Note: Cette fonctionnalité nécessite l'utilisation de l'outil de gestion des secrets Lovable
    // Les clés sont chiffrées et stockées de manière sécurisée
    toast.info(
      `Pour modifier "${secretName}", utilisez l'interface de gestion des secrets Lovable Cloud dans les paramètres du projet.`,
      { duration: 5000 }
    );
  };

  // Group API keys by service
  const groupedApiKeys = apiKeysConfig.reduce((acc, key) => {
    if (!acc[key.service]) {
      acc[key.service] = [];
    }
    acc[key.service].push(key);
    return acc;
  }, {} as Record<string, ApiKeyConfig[]>);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Outils & Services</h1>
        <p className="text-muted-foreground">
          Gestion des outils, services, clés API et assets de la plateforme
        </p>
      </div>

      <Tabs defaultValue="tools" className="space-y-6">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="tools" className="flex items-center gap-2">
            <Wrench className="h-4 w-4" />
            Outils & Services
          </TabsTrigger>
          <TabsTrigger value="apikeys" className="flex items-center gap-2">
            <Key className="h-4 w-4" />
            Clés API
          </TabsTrigger>
          <TabsTrigger value="templates" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Modèles PDF
          </TabsTrigger>
          <TabsTrigger value="assets" className="flex items-center gap-2">
            <Image className="h-4 w-4" />
            Assets & Images
          </TabsTrigger>
        </TabsList>

        {/* Tab Outils & Services */}
        <TabsContent value="tools" className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total outils
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{tools.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Services externes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{externalServices.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Bibliothèques
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{libraries.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Catégories
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{categories.length}</div>
              </CardContent>
            </Card>
          </div>

          {/* Category filters */}
          <div className="flex flex-wrap gap-2">
            <Button
              variant={selectedCategory === null ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(null)}
            >
              Tous
            </Button>
            {categories.map(category => (
              <Button
                key={category}
                variant={selectedCategory === category ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </Button>
            ))}
          </div>

          {/* Services externes */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Services Externes (API)
              </CardTitle>
              <CardDescription>
                Services tiers nécessitant des clés API
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service</TableHead>
                    <TableHead>Catégorie</TableHead>
                    <TableHead className="hidden md:table-cell">Usage</TableHead>
                    <TableHead className="hidden lg:table-cell">Variables d'env.</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Lien</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {externalServices
                    .filter(t => !selectedCategory || t.category === selectedCategory)
                    .map(tool => (
                    <TableRow key={tool.name}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {tool.icon}
                          <div>
                            <div className="font-medium">{tool.name}</div>
                            <div className="text-xs text-muted-foreground hidden sm:block">
                              {tool.description}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={getCategoryColor(tool.category)}>
                          {tool.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell max-w-xs">
                        <span className="text-sm text-muted-foreground">{tool.usage}</span>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <TooltipProvider>
                          <div className="flex flex-wrap gap-1">
                            {tool.envVars?.map(env => (
                              <Tooltip key={env}>
                                <TooltipTrigger>
                                  <Badge variant="secondary" className="text-xs font-mono">
                                    {env.length > 20 ? env.slice(0, 17) + "..." : env}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p className="font-mono">{env}</p>
                                </TooltipContent>
                              </Tooltip>
                            ))}
                          </div>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(tool.status)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <a href={tool.url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Bibliothèques */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Bibliothèques & Frameworks
              </CardTitle>
              <CardDescription>
                Dépendances npm utilisées dans le projet
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bibliothèque</TableHead>
                    <TableHead>Catégorie</TableHead>
                    <TableHead className="hidden md:table-cell">Usage</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Lien</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {libraries
                    .filter(t => !selectedCategory || t.category === selectedCategory)
                    .map(tool => (
                    <TableRow key={tool.name}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {tool.icon}
                          <div>
                            <div className="font-medium">{tool.name}</div>
                            <div className="text-xs text-muted-foreground hidden sm:block">
                              {tool.description}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={getCategoryColor(tool.category)}>
                          {tool.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell max-w-xs">
                        <span className="text-sm text-muted-foreground">{tool.usage}</span>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(tool.status)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <a href={tool.url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Clés API */}
        <TabsContent value="apikeys" className="space-y-6">
          {/* Stats clés API */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total clés
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{apiKeysConfig.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Services
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{Object.keys(groupedApiKeys).length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Modifiables
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{apiKeysConfig.filter(k => k.isEditable).length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Système
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{apiKeysConfig.filter(k => !k.isEditable).length}</div>
              </CardContent>
            </Card>
          </div>

          {/* Liste des clés par service */}
          {Object.entries(groupedApiKeys).map(([service, keys]) => (
            <Card key={service}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {keys[0]?.icon}
                  {service}
                  <Badge variant="secondary">{keys.length} clé(s)</Badge>
                </CardTitle>
                <CardDescription>
                  Clés API et secrets pour {service}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {keys.map((keyConfig) => (
                  <ApiKeyEditor
                    key={keyConfig.secretName}
                    config={keyConfig}
                    onUpdate={handleUpdateApiKey}
                  />
                ))}
              </CardContent>
            </Card>
          ))}

          {/* Info box */}
          <Card className="border-blue-500/20 bg-blue-500/5">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 text-blue-500 mt-0.5" />
                <div>
                  <h4 className="font-medium text-blue-700 dark:text-blue-300">
                    Gestion sécurisée des secrets
                  </h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    Les clés API sont chiffrées et stockées de manière sécurisée dans Lovable Cloud. 
                    Pour modifier une clé, cliquez sur "Modifier" puis saisissez la nouvelle valeur. 
                    Les valeurs actuelles ne sont jamais affichées pour des raisons de sécurité.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Modèles PDF */}
        <TabsContent value="templates">
          <PDFTemplateEditor />
        </TabsContent>

        {/* Tab Assets */}
        <TabsContent value="assets">
          <AssetsManager />
        </TabsContent>
      </Tabs>
    </div>
  );
}
