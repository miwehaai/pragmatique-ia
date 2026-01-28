/**
 * ToolCallsPanel - Real-time visualization of tool executions
 */
import { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Wrench,
  Globe,
  Database,
  FileText,
  Image as ImageIcon,
  Mail,
  Send,
  Search,
  Code,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  Clock,
  Zap,
  ArrowRight,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { ExecutionStep } from "./types";

interface ToolCallsPanelProps {
  operations: ExecutionStep[];
  className?: string;
}

interface ToolExecution {
  id: string;
  toolName: string;
  status: string;
  startedAt: Date;
  completedAt?: Date;
  duration?: number;
  input?: unknown;
  output?: unknown;
  error?: string;
}

const TOOL_ICONS: Record<string, React.ReactNode> = {
  web_search: <Globe className="w-4 h-4" />,
  serper_search: <Search className="w-4 h-4" />,
  database_query: <Database className="w-4 h-4" />,
  file_read: <FileText className="w-4 h-4" />,
  file_write: <FileText className="w-4 h-4" />,
  image_analysis: <ImageIcon className="w-4 h-4" />,
  image_generation: <ImageIcon className="w-4 h-4" />,
  send_email: <Mail className="w-4 h-4" />,
  send_message: <Send className="w-4 h-4" />,
  code_execution: <Code className="w-4 h-4" />,
  api_call: <Zap className="w-4 h-4" />,
};

const STATUS_CONFIG: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  pending: { color: "text-amber-500", bg: "bg-amber-500/10", icon: <Clock className="w-3 h-3" /> },
  running: { color: "text-blue-500", bg: "bg-blue-500/10", icon: <Loader2 className="w-3 h-3 animate-spin" /> },
  completed: { color: "text-green-500", bg: "bg-green-500/10", icon: <CheckCircle2 className="w-3 h-3" /> },
  failed: { color: "text-red-500", bg: "bg-red-500/10", icon: <XCircle className="w-3 h-3" /> },
  error: { color: "text-red-500", bg: "bg-red-500/10", icon: <XCircle className="w-3 h-3" /> },
};

function ToolIcon({ toolName }: { toolName: string }) {
  const normalizedName = toolName.toLowerCase().replace(/[-_\s]/g, "_");
  
  for (const [key, icon] of Object.entries(TOOL_ICONS)) {
    if (normalizedName.includes(key)) {
      return <>{icon}</>;
    }
  }
  
  return <Wrench className="w-4 h-4" />;
}

function JsonPreview({ data, maxLength = 200 }: { data: unknown; maxLength?: number }) {
  const jsonString = useMemo(() => {
    try {
      const str = JSON.stringify(data, null, 2);
      if (str.length > maxLength) {
        return str.slice(0, maxLength) + "...";
      }
      return str;
    } catch {
      return String(data);
    }
  }, [data, maxLength]);

  return (
    <pre className="text-xs font-mono bg-muted/50 rounded p-2 overflow-x-auto whitespace-pre-wrap">
      {jsonString}
    </pre>
  );
}

export function ToolCallsPanel({ operations, className }: ToolCallsPanelProps) {
  // Filter only tool_call operations
  const toolCalls = useMemo((): ToolExecution[] => {
    return operations
      .filter(op => op.operation_type === "tool_call" && op.tool_name)
      .map(op => ({
        id: op.id,
        toolName: op.tool_name!,
        status: op.status,
        startedAt: new Date(op.started_at),
        completedAt: op.completed_at ? new Date(op.completed_at) : undefined,
        duration: op.duration_ms || undefined,
        input: op.input_data,
        output: op.output_data,
        error: op.error_message || undefined,
      }));
  }, [operations]);

  const runningCount = toolCalls.filter(t => t.status === "running").length;
  const completedCount = toolCalls.filter(t => t.status === "completed").length;
  const failedCount = toolCalls.filter(t => t.status === "failed" || t.status === "error").length;

  if (toolCalls.length === 0) {
    return (
      <div className={cn("rounded-xl border bg-card p-6", className)}>
        <div className="flex flex-col items-center justify-center text-muted-foreground">
          <Wrench className="w-10 h-10 mb-3 opacity-30" />
          <p className="text-sm">Aucun appel d'outil</p>
          <p className="text-xs mt-1">Les outils utilisés apparaîtront ici</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("rounded-xl border bg-card overflow-hidden", className)}>
      {/* Header */}
      <div className="p-4 border-b bg-muted/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-primary" />
            <h3 className="font-semibold">Appels d'outils</h3>
            <Badge variant="secondary" className="text-xs">
              {toolCalls.length}
            </Badge>
          </div>
          
          <div className="flex items-center gap-3 text-xs">
            {runningCount > 0 && (
              <div className="flex items-center gap-1 text-blue-500">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>{runningCount} en cours</span>
              </div>
            )}
            {completedCount > 0 && (
              <div className="flex items-center gap-1 text-green-500">
                <CheckCircle2 className="w-3 h-3" />
                <span>{completedCount}</span>
              </div>
            )}
            {failedCount > 0 && (
              <div className="flex items-center gap-1 text-red-500">
                <XCircle className="w-3 h-3" />
                <span>{failedCount}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tool calls list */}
      <ScrollArea className="h-[300px]">
        <div className="p-2 space-y-2">
          <AnimatePresence mode="popLayout">
            {toolCalls.map((tool, index) => {
              const config = STATUS_CONFIG[tool.status] || STATUS_CONFIG.pending;
              
              return (
                <motion.div
                  key={tool.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ delay: index * 0.03 }}
                >
                  <Collapsible>
                    <CollapsibleTrigger asChild>
                      <div
                        className={cn(
                          "flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all",
                          "hover:bg-muted/50",
                          config.bg,
                          tool.status === "running" && "ring-1 ring-blue-500/30"
                        )}
                      >
                        {/* Tool icon */}
                        <div className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center",
                          config.bg
                        )}>
                          <div className={config.color}>
                            <ToolIcon toolName={tool.toolName} />
                          </div>
                        </div>

                        {/* Tool info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium truncate">
                              {tool.toolName}
                            </span>
                            {tool.status === "running" && (
                              <motion.div
                                className="flex items-center gap-0.5"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                              >
                                {[0, 1, 2].map(i => (
                                  <motion.div
                                    key={i}
                                    className="w-1 h-1 rounded-full bg-blue-500"
                                    animate={{ opacity: [0.3, 1, 0.3] }}
                                    transition={{ duration: 0.8, delay: i * 0.15, repeat: Infinity }}
                                  />
                                ))}
                              </motion.div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>{format(tool.startedAt, "HH:mm:ss", { locale: fr })}</span>
                            {tool.duration && (
                              <>
                                <ArrowRight className="w-3 h-3" />
                                <span className="font-mono">{tool.duration}ms</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Status */}
                        <div className={cn("flex items-center gap-1.5", config.color)}>
                          {config.icon}
                          <ChevronDown className="w-4 h-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                        </div>
                      </div>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                      <div className="px-3 py-2 space-y-2 bg-muted/20 rounded-b-lg border-x border-b -mt-1">
                        {tool.input && (
                          <div>
                            <span className="text-xs font-medium text-muted-foreground">Entrée:</span>
                            <JsonPreview data={tool.input} />
                          </div>
                        )}
                        {tool.output && (
                          <div>
                            <span className="text-xs font-medium text-muted-foreground">Sortie:</span>
                            <JsonPreview data={tool.output} />
                          </div>
                        )}
                        {tool.error && (
                          <div className="p-2 bg-red-500/10 rounded text-xs text-red-500">
                            <strong>Erreur:</strong> {tool.error}
                          </div>
                        )}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </ScrollArea>
    </div>
  );
}
