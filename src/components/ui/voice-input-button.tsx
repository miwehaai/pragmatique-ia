import { Mic, MicOff, Loader2 } from "lucide-react";
import { Button, ButtonProps } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface VoiceInputButtonProps extends Omit<ButtonProps, 'onClick'> {
  isListening: boolean;
  isSupported: boolean;
  isLoading?: boolean;
  onToggle: () => void;
  tooltipText?: {
    start?: string;
    stop?: string;
    unsupported?: string;
  };
}

export function VoiceInputButton({
  isListening,
  isSupported,
  isLoading = false,
  onToggle,
  tooltipText = {},
  className,
  size = "icon",
  variant = "ghost",
  disabled,
  ...props
}: VoiceInputButtonProps) {
  const {
    start = "Dicter (cliquez pour parler)",
    stop = "Arrêter l'écoute",
    unsupported = "Reconnaissance vocale non supportée",
  } = tooltipText;

  // Always show for ElevenLabs (works on all browsers)
  // Keep the check for backward compatibility but don't return null

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant={isListening ? "default" : variant}
            size={size}
            onClick={onToggle}
            disabled={disabled || isLoading}
            className={cn(
              "transition-all",
              isListening && "bg-red-500 hover:bg-red-600 text-white animate-pulse",
              className
            )}
            {...props}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isListening ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>{isListening ? stop : start}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
