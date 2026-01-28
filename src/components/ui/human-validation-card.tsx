import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Clock,
  User,
  FileText,
  Zap,
} from "lucide-react";

export type ValidationStatus = "pending" | "approved" | "rejected" | "expired";
export type ValidationPriority = "low" | "medium" | "high" | "critical";

export interface HumanValidationRequest {
  id: string;
  title: string;
  description: string;
  details?: string;
  agentName?: string;
  taskName?: string;
  priority?: ValidationPriority;
  context?: Record<string, any>;
  expiresAt?: Date;
  createdAt: Date;
}

interface HumanValidationCardProps {
  request: HumanValidationRequest;
  status?: ValidationStatus;
  onApprove?: (id: string, comment?: string) => void;
  onReject?: (id: string, reason?: string) => void;
  className?: string;
}

const priorityConfig: Record<ValidationPriority, { color: string; icon: React.ReactNode; label: string }> = {
  low: {
    color: "bg-muted text-muted-foreground",
    icon: <FileText className="w-3 h-3" />,
    label: "Basse",
  },
  medium: {
    color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    icon: <ShieldCheck className="w-3 h-3" />,
    label: "Moyenne",
  },
  high: {
    color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    icon: <AlertTriangle className="w-3 h-3" />,
    label: "Haute",
  },
  critical: {
    color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    icon: <Zap className="w-3 h-3" />,
    label: "Critique",
  },
};

export function HumanValidationCard({
  request,
  status = "pending",
  onApprove,
  onReject,
  className,
}: HumanValidationCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [comment, setComment] = useState("");
  const [showCommentInput, setShowCommentInput] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const priority = request.priority || "medium";
  const config = priorityConfig[priority];

  const handleApprove = async () => {
    if (!onApprove) return;
    setIsProcessing(true);
    try {
      await onApprove(request.id, comment || undefined);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!onReject) return;
    setIsProcessing(true);
    try {
      await onReject(request.id, comment || undefined);
    } finally {
      setIsProcessing(false);
    }
  };

  const timeAgo = () => {
    const seconds = Math.floor((Date.now() - request.createdAt.getTime()) / 1000);
    if (seconds < 60) return "À l'instant";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `Il y a ${minutes}min`;
    const hours = Math.floor(minutes / 60);
    return `Il y a ${hours}h`;
  };

  if (status !== "pending") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          "rounded-xl border-2 p-4",
          status === "approved" 
            ? "border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/20" 
            : "border-red-200 bg-red-50/50 dark:border-red-900 dark:bg-red-950/20",
          className
        )}
      >
        <div className="flex items-center gap-3">
          {status === "approved" ? (
            <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
          )}
          <div className="flex-1">
            <p className={cn(
              "font-medium",
              status === "approved" ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"
            )}>
              {status === "approved" ? "Validé" : "Refusé"}: {request.title}
            </p>
            <p className="text-sm text-muted-foreground">
              {request.agentName && `Par ${request.agentName}`}
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "rounded-xl border-2 overflow-hidden transition-all duration-200",
        "border-amber-200 bg-gradient-to-br from-amber-50/80 to-orange-50/50",
        "dark:border-amber-800/50 dark:from-amber-950/30 dark:to-orange-950/20",
        "shadow-lg shadow-amber-100/50 dark:shadow-amber-900/20",
        className
      )}
    >
      {/* Header */}
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-start gap-3">
          {/* Icon */}
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-semibold text-foreground">{request.title}</h4>
              <Badge className={cn("text-[10px] px-1.5 py-0 gap-1", config.color)}>
                {config.icon}
                {config.label}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
              {request.description}
            </p>

            {/* Meta */}
            <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
              {request.agentName && (
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3" />
                  {request.agentName}
                </span>
              )}
              {request.taskName && (
                <span className="flex items-center gap-1">
                  <FileText className="w-3 h-3" />
                  {request.taskName}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {timeAgo()}
              </span>
            </div>
          </div>

          {/* Expand toggle */}
          {request.details && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
              className="shrink-0 h-8 w-8 p-0"
            >
              {isExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Expandable details */}
      <AnimatePresence>
        {isExpanded && request.details && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-3">
              <div className="p-3 rounded-lg bg-background/60 border text-sm">
                <pre className="whitespace-pre-wrap font-sans text-muted-foreground">
                  {request.details}
                </pre>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Comment input */}
      <AnimatePresence>
        {showCommentInput && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-3">
              <Textarea
                placeholder="Ajouter un commentaire (optionnel)..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="min-h-[60px] text-sm bg-background/60"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Actions */}
      <div className="px-4 pb-4">
        <div className="flex items-center gap-2">
          <Button
            onClick={handleApprove}
            disabled={isProcessing}
            className="flex-1 gap-2 bg-green-600 hover:bg-green-700 text-white"
          >
            <CheckCircle2 className="w-4 h-4" />
            Approuver
          </Button>
          <Button
            onClick={handleReject}
            disabled={isProcessing}
            variant="outline"
            className="flex-1 gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
          >
            <XCircle className="w-4 h-4" />
            Refuser
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowCommentInput(!showCommentInput)}
            className={cn(
              "shrink-0",
              showCommentInput && "bg-accent"
            )}
          >
            <MessageSquare className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

// Simplified inline version for chat messages
export function InlineValidationRequest({
  title,
  description,
  onApprove,
  onReject,
  isProcessing = false,
}: {
  title: string;
  description: string;
  onApprove?: () => void;
  onReject?: () => void;
  isProcessing?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="my-3 rounded-xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50/50 dark:border-amber-800/50 dark:from-amber-950/30 dark:to-orange-950/20 p-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4.5 h-4.5 text-amber-600 dark:text-amber-400" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-sm">{title}</h4>
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3">
        <Button
          size="sm"
          onClick={onApprove}
          disabled={isProcessing}
          className="flex-1 h-8 gap-1.5 bg-green-600 hover:bg-green-700 text-white text-xs"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          Approuver
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={onReject}
          disabled={isProcessing}
          className="flex-1 h-8 gap-1.5 border-red-200 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 text-xs"
        >
          <XCircle className="w-3.5 h-3.5" />
          Refuser
        </Button>
      </div>
    </motion.div>
  );
}
