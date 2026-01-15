import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  FileText
} from "lucide-react";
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
    envVars: ["VITE_HCAPTCHA_SITE_KEY"]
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
    "Email": "bg-pink-500/10 text-pink-600 border-pink-500/20",
    "SMS": "bg-purple-500/10 text-purple-600 border-purple-500/20",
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

export default function AdminOutils() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const externalServices = tools.filter(t => t.envVars && t.envVars.length > 0);
  const libraries = tools.filter(t => !t.envVars || t.envVars.length === 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Outils & Services</h1>
        <p className="text-muted-foreground">
          Gestion des outils, services et assets de la plateforme
        </p>
      </div>

      <Tabs defaultValue="tools" className="space-y-6">
        <TabsList>
          <TabsTrigger value="tools" className="flex items-center gap-2">
            <Wrench className="h-4 w-4" />
            Outils & Services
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
