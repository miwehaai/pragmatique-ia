import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  FileText,
  Download,
  Eye,
  Clock,
  Filter,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Document {
  id: string;
  titre_affiche: string;
  categorie: string | null;
  statut: string;
  created_at: string;
  fichier_joint: string | null;
  projets?: { nom_projet: string } | null;
}

export default function ClientDocuments() {
  const { clientUser } = useClientAuth();
  const [categorieFilter, setCategorieFilter] = useState<string>("all");

  const { data: documents = [], isLoading } = useQuery({
    queryKey: ["client-documents", clientUser?.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select(`
          id, titre_affiche, categorie, statut, created_at, fichier_joint,
          projets (nom_projet)
        `)
        .eq("visible_client", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Document[];
    },
    enabled: !!clientUser?.client_id,
  });

  const categories = [...new Set(documents.map((d) => d.categorie).filter(Boolean))];

  const filteredDocuments = categorieFilter === "all"
    ? documents
    : documents.filter((d) => d.categorie === categorieFilter);

  const getStatutBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      brouillon: { label: "Brouillon", className: "bg-gray-500/20 text-gray-500" },
      valide: { label: "Validé", className: "bg-green-500/20 text-green-500" },
      signe: { label: "Signé", className: "bg-blue-500/20 text-blue-500" },
      archive: { label: "Archivé", className: "bg-muted text-muted-foreground" },
    };
    const variant = variants[statut] || { label: statut, className: "bg-muted text-muted-foreground" };
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold">Documents</h1>
          <p className="text-muted-foreground">Accédez à vos documents contractuels et projets</p>
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <Select value={categorieFilter} onValueChange={setCategorieFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Toutes catégories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes catégories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat || ""}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Total documents</p>
            <p className="text-2xl font-bold">{documents.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Validés</p>
            <p className="text-2xl font-bold text-green-500">
              {documents.filter((d) => d.statut === "valide").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Signés</p>
            <p className="text-2xl font-bold text-blue-500">
              {documents.filter((d) => d.statut === "signe").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">En attente</p>
            <p className="text-2xl font-bold text-yellow-500">
              {documents.filter((d) => d.statut === "brouillon").length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Documents Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Clock className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Aucun document disponible</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Catégorie</TableHead>
                    <TableHead>Projet</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDocuments.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">{doc.titre_affiche}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {doc.categorie ? (
                          <Badge variant="outline">{doc.categorie}</Badge>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        {doc.projets?.nom_projet || "-"}
                      </TableCell>
                      <TableCell>{getStatutBadge(doc.statut)}</TableCell>
                      <TableCell>
                        {format(new Date(doc.created_at), "dd/MM/yyyy", { locale: fr })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="icon">
                            <Eye className="w-4 h-4" />
                          </Button>
                          {doc.fichier_joint && (
                            <Button variant="ghost" size="icon">
                              <Download className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
