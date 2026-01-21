import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Eye, Search, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdminClientKpi } from "@/hooks/useAdminKpi";

interface AdminClientKpiTableProps {
  clients: AdminClientKpi[];
  onViewDetail: (clientId: string) => void;
}

type SortField = "client_name" | "operations" | "score" | "value_saved";
type SortOrder = "asc" | "desc";

const colorBadgeMap: Record<string, string> = {
  green: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300",
  yellow: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300",
  orange: "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300",
  red: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300",
};

export function AdminClientKpiTable({ clients, onViewDetail }: AdminClientKpiTableProps) {
  const [search, setSearch] = useState("");
  const [scoreFilter, setScoreFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("score");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const filteredClients = clients
    .filter((c) => {
      const matchesSearch = c.client_name.toLowerCase().includes(search.toLowerCase());
      const matchesScore =
        scoreFilter === "all" ||
        (scoreFilter === "risk" && c.score < 40) ||
        (scoreFilter === "warning" && c.score >= 40 && c.score < 60) ||
        (scoreFilter === "good" && c.score >= 60 && c.score < 80) ||
        (scoreFilter === "excellent" && c.score >= 80);
      return matchesSearch && matchesScore;
    })
    .sort((a, b) => {
      const aVal = a[sortField] ?? 0;
      const bVal = b[sortField] ?? 0;
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortOrder === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortOrder === "asc" ? Number(aVal) - Number(bVal) : Number(bVal) - Number(aVal);
    });

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
          <CardTitle className="text-lg">Détail par client</CardTitle>
          <div className="flex gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9 w-full sm:w-48"
              />
            </div>
            <Select value={scoreFilter} onValueChange={setScoreFilter}>
              <SelectTrigger className="h-9 w-32">
                <SelectValue placeholder="Score" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous</SelectItem>
                <SelectItem value="risk">À risque (&lt;40)</SelectItem>
                <SelectItem value="warning">Attention (40-60)</SelectItem>
                <SelectItem value="good">Bon (60-80)</SelectItem>
                <SelectItem value="excellent">Excellent (&gt;80)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => handleSort("client_name")}
                >
                  <div className="flex items-center gap-1">
                    Client
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </TableHead>
                <TableHead>Secteur</TableHead>
                <TableHead
                  className="cursor-pointer hover:bg-muted/50 text-right"
                  onClick={() => handleSort("operations")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Opérations
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </TableHead>
                <TableHead className="text-right">Images</TableHead>
                <TableHead className="text-right">Heures éco.</TableHead>
                <TableHead
                  className="cursor-pointer hover:bg-muted/50 text-right"
                  onClick={() => handleSort("value_saved")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Valeur €
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer hover:bg-muted/50 text-center"
                  onClick={() => handleSort("score")}
                >
                  <div className="flex items-center justify-center gap-1">
                    Score
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredClients.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    Aucun client trouvé
                  </TableCell>
                </TableRow>
              ) : (
                filteredClients.map((client) => (
                  <TableRow
                    key={client.client_id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => onViewDetail(client.client_id)}
                  >
                    <TableCell className="font-medium">{client.client_name}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {client.sector || "—"}
                    </TableCell>
                    <TableCell className="text-right">{client.operations}</TableCell>
                    <TableCell className="text-right">{client.images}</TableCell>
                    <TableCell className="text-right">{client.hours_saved}h</TableCell>
                    <TableCell className="text-right">
                      {client.value_saved.toLocaleString("fr-FR")} €
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge className={cn("font-mono", colorBadgeMap[client.color])}>
                        {client.score}%
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewDetail(client.client_id);
                        }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
