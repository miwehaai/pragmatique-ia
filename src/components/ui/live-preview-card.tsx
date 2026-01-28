import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "./badge";
import { Button } from "./button";
import {
  ChevronRight,
  FileCode,
  FileImage,
  FileText,
  Play,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  File,
  ExternalLink,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export type PreviewStatus = "editing" | "generating" | "completed" | "error";
export type PreviewType = "code" | "image" | "document" | "file" | "custom";

interface LivePreviewCardProps {
  /** File name or title */
  fileName: string;
  /** Description of what's happening */
  description: string;
  /** Current status of the operation */
  status?: PreviewStatus;
  /** Type of content being previewed */
  type?: PreviewType;
  /** Preview image URL or base64 */
  previewImage?: string;
  /** Code/text preview snippet */
  previewCode?: string;
  /** Language for code highlighting badge */
  codeLanguage?: string;
  /** Whether the card is expanded */
  isExpanded?: boolean;
  /** Callback when expand is toggled */
  onToggleExpand?: () => void;
  /** Callback when clicking the main action */
  onAction?: () => void;
  /** Additional action label */
  actionLabel?: string;
  /** Custom className */
  className?: string;
  /** Whether to animate the appearance */
  animate?: boolean;
  /** Progress percentage (0-100) for generating state */
  progress?: number;
}

const typeIcons: Record<PreviewType, React.ReactNode> = {
  code: <FileCode className="w-4 h-4" />,
  image: <FileImage className="w-4 h-4" />,
  document: <FileText className="w-4 h-4" />,
  file: <File className="w-4 h-4" />,
  custom: <FileSpreadsheet className="w-4 h-4" />,
};

const statusStyles: Record<PreviewStatus, { bg: string; text: string; icon: React.ReactNode }> = {
  editing: {
    bg: "bg-blue-500/10 border-blue-500/30",
    text: "text-blue-600 dark:text-blue-400",
    icon: <Play className="w-3 h-3" />,
  },
  generating: {
    bg: "bg-amber-500/10 border-amber-500/30",
    text: "text-amber-600 dark:text-amber-400",
    icon: <Loader2 className="w-3 h-3 animate-spin" />,
  },
  completed: {
    bg: "bg-green-500/10 border-green-500/30",
    text: "text-green-600 dark:text-green-400",
    icon: <CheckCircle2 className="w-3 h-3" />,
  },
  error: {
    bg: "bg-red-500/10 border-red-500/30",
    text: "text-red-600 dark:text-red-400",
    icon: <AlertCircle className="w-3 h-3" />,
  },
};

const statusLabels: Record<PreviewStatus, string> = {
  editing: "Editing",
  generating: "Generating",
  completed: "Completed",
  error: "Error",
};

export function LivePreviewCard({
  fileName,
  description,
  status = "editing",
  type = "file",
  previewImage,
  previewCode,
  codeLanguage,
  isExpanded: controlledExpanded,
  onToggleExpand,
  onAction,
  actionLabel,
  className,
  animate = true,
  progress,
}: LivePreviewCardProps) {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const isExpanded = controlledExpanded ?? internalExpanded;
  const toggleExpand = onToggleExpand ?? (() => setInternalExpanded(!internalExpanded));
  
  const cardRef = useRef<HTMLDivElement>(null);
  const statusStyle = statusStyles[status];

  const content = (
    <div
      ref={cardRef}
      className={cn(
        "relative overflow-hidden rounded-lg border bg-card transition-all duration-300",
        statusStyle.bg,
        isExpanded && "shadow-lg",
        className
      )}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between p-3 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={toggleExpand}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Status badge */}
          <Badge
            variant="outline"
            className={cn(
              "shrink-0 gap-1 font-medium",
              statusStyle.text,
              statusStyle.bg
            )}
          >
            {statusStyle.icon}
            {statusLabels[status]}
          </Badge>

          {/* File name badge */}
          <Badge variant="secondary" className="shrink-0 gap-1 font-mono text-xs">
            {typeIcons[type]}
            {fileName}
          </Badge>

          {/* Code language badge */}
          {codeLanguage && (
            <Badge variant="outline" className="shrink-0 text-xs font-mono">
              {codeLanguage}
            </Badge>
          )}
        </div>

        {/* Expand arrow */}
        <ChevronRight
          className={cn(
            "w-5 h-5 text-muted-foreground transition-transform duration-200 shrink-0",
            isExpanded && "rotate-90"
          )}
        />
      </div>

      {/* Description */}
      <div className="px-3 pb-2">
        <p className="text-sm text-muted-foreground line-clamp-2">{description}</p>
      </div>

      {/* Progress bar for generating state */}
      {status === "generating" && progress !== undefined && (
        <div className="px-3 pb-2">
          <div className="h-1 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Preview content - expandable */}
      <AnimatePresence>
        {isExpanded && (previewImage || previewCode) && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3">
              {/* Image preview */}
              {previewImage && (
                <div className="relative rounded-md overflow-hidden border bg-muted/30">
                  <img
                    src={previewImage}
                    alt={fileName}
                    className="w-full max-h-48 object-contain"
                  />
                  {/* Overlay for actions */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 hover:opacity-100 transition-opacity flex items-end justify-center p-2">
                    <Button size="sm" variant="secondary" onClick={onAction}>
                      <ExternalLink className="w-3 h-3 mr-1" />
                      {actionLabel || "Open"}
                    </Button>
                  </div>
                </div>
              )}

              {/* Code preview */}
              {previewCode && !previewImage && (
                <div className="relative rounded-md overflow-hidden border bg-zinc-900 dark:bg-zinc-950">
                  <pre className="p-3 text-xs text-zinc-300 overflow-x-auto max-h-40 font-mono">
                    <code>{previewCode}</code>
                  </pre>
                  {/* Fade overlay at bottom */}
                  {previewCode.split("\n").length > 8 && (
                    <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-zinc-900 dark:from-zinc-950 to-transparent pointer-events-none" />
                  )}
                </div>
              )}

              {/* Action button */}
              {onAction && !previewImage && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2 w-full"
                  onClick={onAction}
                >
                  <ExternalLink className="w-3 h-3 mr-1" />
                  {actionLabel || "View Details"}
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  if (animate) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {content}
      </motion.div>
    );
  }

  return content;
}

/**
 * Variant specifically for code file changes (like Lovable's editing cards)
 */
interface CodeEditPreviewProps {
  fileName: string;
  description: string;
  code?: string;
  language?: string;
  status?: PreviewStatus;
  className?: string;
}

export function CodeEditPreview({
  fileName,
  description,
  code,
  language,
  status = "editing",
  className,
}: CodeEditPreviewProps) {
  return (
    <LivePreviewCard
      fileName={fileName}
      description={description}
      type="code"
      status={status}
      previewCode={code}
      codeLanguage={language}
      className={className}
    />
  );
}

/**
 * Variant for image generation/editing previews
 */
interface ImagePreviewProps {
  fileName: string;
  description: string;
  imageUrl?: string;
  status?: PreviewStatus;
  progress?: number;
  onViewFull?: () => void;
  className?: string;
}

export function ImageGenerationPreview({
  fileName,
  description,
  imageUrl,
  status = "generating",
  progress,
  onViewFull,
  className,
}: ImagePreviewProps) {
  return (
    <LivePreviewCard
      fileName={fileName}
      description={description}
      type="image"
      status={status}
      previewImage={imageUrl}
      progress={progress}
      onAction={onViewFull}
      actionLabel="View Full"
      className={className}
    />
  );
}

/**
 * Variant for document previews
 */
interface DocumentPreviewProps {
  fileName: string;
  description: string;
  thumbnailUrl?: string;
  status?: PreviewStatus;
  onOpen?: () => void;
  className?: string;
}

export function DocumentEditPreview({
  fileName,
  description,
  thumbnailUrl,
  status = "editing",
  onOpen,
  className,
}: DocumentPreviewProps) {
  return (
    <LivePreviewCard
      fileName={fileName}
      description={description}
      type="document"
      status={status}
      previewImage={thumbnailUrl}
      onAction={onOpen}
      actionLabel="Open Document"
      className={className}
    />
  );
}
