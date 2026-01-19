import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  ChevronDown, 
  ChevronUp, 
  Loader2, 
  Search, 
  Sparkles, 
  FileText, 
  CheckCircle2, 
  AlertCircle,
  Eye,
  Brain,
  Wrench,
  Image as ImageIcon,
  Globe,
  Zap,
} from "lucide-react";
import type { LiveStep } from "@/hooks/useAgentOperationsStream";

interface LiveOperationsPanelProps {
  isStreaming: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  liveSteps: LiveStep[];
  currentLabel?: string;
  className?: string;
}

const STEP_ICONS: Record<LiveStep["type"], React.ReactNode> = {
  thinking: <Brain className="w-4 h-4" />,
  searching: <Search className="w-4 h-4" />,
  generating: <Sparkles className="w-4 h-4" />,
  processing: <Wrench className="w-4 h-4" />,
  complete: <CheckCircle2 className="w-4 h-4" />,
  error: <AlertCircle className="w-4 h-4" />,
};

const STEP_COLORS: Record<LiveStep["type"], string> = {
  thinking: "text-blue-500",
  searching: "text-purple-500",
  generating: "text-amber-500",
  processing: "text-cyan-500",
  complete: "text-green-500",
  error: "text-red-500",
};

const STEP_BG_COLORS: Record<LiveStep["type"], string> = {
  thinking: "bg-blue-500/10 border-blue-500/20",
  searching: "bg-purple-500/10 border-purple-500/20",
  generating: "bg-amber-500/10 border-amber-500/20",
  processing: "bg-cyan-500/10 border-cyan-500/20",
  complete: "bg-green-500/10 border-green-500/20",
  error: "bg-red-500/10 border-red-500/20",
};

export function LiveOperationsPanel({
  isStreaming,
  isExpanded,
  onToggleExpand,
  liveSteps,
  currentLabel = "Traitement en cours",
  className,
}: LiveOperationsPanelProps) {
  const [elapsedTime, setElapsedTime] = useState(0);
  const activeStep = liveSteps.find(s => s.isActive);

  // Timer for elapsed time
  useEffect(() => {
    if (!isStreaming) {
      setElapsedTime(0);
      return;
    }

    const startTime = Date.now();
    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [isStreaming]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

  if (!isStreaming && liveSteps.length === 0) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        className={cn(
          "rounded-xl border overflow-hidden",
          "bg-gradient-to-br from-background via-background to-muted/30",
          "shadow-lg shadow-primary/5",
          className
        )}
      >
        {/* Header - Always visible */}
        <button
          onClick={onToggleExpand}
          className={cn(
            "w-full flex items-center justify-between gap-3 px-4 py-3",
            "hover:bg-muted/50 transition-colors",
            "border-b border-transparent",
            isExpanded && liveSteps.length > 0 && "border-border"
          )}
        >
          <div className="flex items-center gap-3">
            {/* Animated indicator */}
            <div className="relative">
              {isStreaming ? (
                <motion.div
                  className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center"
                  animate={{
                    scale: [1, 1.05, 1],
                    borderColor: ["hsl(var(--primary) / 0.2)", "hsl(var(--primary) / 0.5)", "hsl(var(--primary) / 0.2)"],
                  }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <Loader2 className="w-4 h-4 text-primary animate-spin" />
                </motion.div>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-green-500/10 border border-green-500/20 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                </div>
              )}
              
              {/* Live indicator dot */}
              {isStreaming && (
                <motion.div
                  className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-green-500"
                  animate={{ scale: [1, 1.2, 1], opacity: [1, 0.7, 1] }}
                  transition={{ duration: 1, repeat: Infinity }}
                />
              )}
            </div>

            <div className="text-left">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">
                  {activeStep?.label || currentLabel}
                </span>
                {isStreaming && (
                  <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                    <motion.span
                      className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5"
                      animate={{ opacity: [1, 0.3, 1] }}
                      transition={{ duration: 1, repeat: Infinity }}
                    />
                    LIVE
                  </Badge>
                )}
              </div>
              {activeStep?.detail && (
                <p className="text-xs text-muted-foreground truncate max-w-[300px]">
                  {activeStep.detail}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isStreaming && (
              <span className="text-xs text-muted-foreground font-mono">
                {formatTime(elapsedTime)}
              </span>
            )}
            {isExpanded ? (
              <ChevronUp className="w-4 h-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            )}
          </div>
        </button>

        {/* Expanded content */}
        <AnimatePresence>
          {isExpanded && liveSteps.length > 0 && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <ScrollArea className="max-h-[200px]">
                <div className="p-3 space-y-2">
                  {liveSteps.map((step, index) => (
                    <motion.div
                      key={step.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className={cn(
                        "flex items-start gap-3 p-2 rounded-lg border",
                        STEP_BG_COLORS[step.type],
                        step.isActive && "ring-1 ring-primary/30"
                      )}
                    >
                      {/* Icon */}
                      <div className={cn(
                        "mt-0.5 shrink-0",
                        STEP_COLORS[step.type]
                      )}>
                        {step.isActive ? (
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          >
                            {STEP_ICONS[step.type]}
                          </motion.div>
                        ) : (
                          STEP_ICONS[step.type]
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn(
                            "text-sm font-medium",
                            step.isActive ? "text-foreground" : "text-muted-foreground"
                          )}>
                            {step.label}
                          </span>
                          <span className="text-xs text-muted-foreground shrink-0">
                            {step.startedAt.toLocaleTimeString("fr-FR", {
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })}
                          </span>
                        </div>
                        {step.detail && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {step.detail}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </ScrollArea>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Progress bar */}
        {isStreaming && (
          <div className="h-1 bg-muted overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-primary via-primary to-primary/50"
              initial={{ x: "-100%" }}
              animate={{ x: "100%" }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            />
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
