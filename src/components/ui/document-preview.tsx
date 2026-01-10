import * as React from "react";
import { FileText, Image, FileType, Loader2, AlertCircle } from "lucide-react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { cn } from "@/lib/utils";

type FileType = "image" | "pdf" | "unknown";

interface DocumentPreviewProps {
  fileUrl: string | null;
  fileName?: string;
  size?: "sm" | "md" | "lg";
  showHoverPreview?: boolean;
  className?: string;
  children?: React.ReactNode;
}

const getFileType = (url: string | null): FileType => {
  if (!url) return "unknown";
  const extension = url.split(".").pop()?.toLowerCase().split("?")[0];
  if (["jpg", "jpeg", "png", "gif", "webp", "bmp"].includes(extension || "")) {
    return "image";
  }
  if (extension === "pdf") {
    return "pdf";
  }
  return "unknown";
};

const getFileIcon = (type: FileType) => {
  switch (type) {
    case "image":
      return Image;
    case "pdf":
      return FileType;
    default:
      return FileText;
  }
};

const sizeClasses = {
  sm: "w-4 h-4",
  md: "w-5 h-5",
  lg: "w-6 h-6",
};

const previewSizes = {
  sm: "w-48 h-32",
  md: "w-64 h-48",
  lg: "w-80 h-60",
};

export function DocumentPreview({
  fileUrl,
  fileName,
  size = "md",
  showHoverPreview = true,
  className,
  children,
}: DocumentPreviewProps) {
  const [imageLoaded, setImageLoaded] = React.useState(false);
  const [imageError, setImageError] = React.useState(false);
  const [isHovered, setIsHovered] = React.useState(false);

  const fileType = getFileType(fileUrl);
  const IconComponent = getFileIcon(fileType);

  const iconColorClass = {
    image: "text-green-600",
    pdf: "text-red-600",
    unknown: "text-muted-foreground",
  }[fileType];

  const DefaultIcon = (
    <IconComponent className={cn(sizeClasses[size], iconColorClass, className)} />
  );

  // Reset states when URL changes
  React.useEffect(() => {
    setImageLoaded(false);
    setImageError(false);
  }, [fileUrl]);

  if (!fileUrl || !showHoverPreview) {
    return children || DefaultIcon;
  }

  const renderPreview = () => {
    if (fileType === "image") {
      return (
        <div className={cn("relative overflow-hidden rounded-md bg-muted", previewSizes[size])}>
          {!imageLoaded && !imageError && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          )}
          {imageError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <AlertCircle className="w-8 h-8" />
              <span className="text-xs">Impossible de charger</span>
            </div>
          ) : (
            <img
              src={fileUrl}
              alt={fileName || "Document preview"}
              className={cn(
                "w-full h-full object-contain transition-opacity",
                imageLoaded ? "opacity-100" : "opacity-0"
              )}
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageError(true)}
            />
          )}
        </div>
      );
    }

    if (fileType === "pdf") {
      return (
        <div className={cn("relative overflow-hidden rounded-md bg-muted", previewSizes[size])}>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <FileType className="w-12 h-12 text-red-500" />
            <span className="text-xs text-muted-foreground font-medium">
              Aperçu PDF
            </span>
            <span className="text-xs text-muted-foreground">
              Cliquez pour ouvrir
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className={cn("relative overflow-hidden rounded-md bg-muted", previewSizes[size])}>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
          <FileText className="w-12 h-12 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">
            Aperçu non disponible
          </span>
        </div>
      </div>
    );
  };

  return (
    <HoverCard openDelay={200} closeDelay={100}>
      <HoverCardTrigger asChild onMouseEnter={() => setIsHovered(true)}>
        <span className="cursor-pointer inline-flex">
          {children || DefaultIcon}
        </span>
      </HoverCardTrigger>
      <HoverCardContent 
        side="right" 
        align="start" 
        className="w-auto p-3"
        sideOffset={8}
      >
        <div className="space-y-2">
          {renderPreview()}
          {fileName && (
            <p className="text-sm font-medium truncate max-w-[250px]">
              {fileName}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {fileType === "pdf" ? "Cliquez pour ouvrir le PDF" : "Cliquez pour voir en taille réelle"}
          </p>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

export { getFileType, getFileIcon };
