/**
 * ReplayControls - Controls for replaying past executions
 */
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import {
  Play, Pause, SkipBack, SkipForward, RotateCcw, FastForward
} from "lucide-react";

interface ReplayControlsProps {
  isReplaying: boolean;
  currentIndex: number;
  totalSteps: number;
  speed: number;
  canGoNext: boolean;
  canGoPrev: boolean;
  onStart: () => void;
  onStop: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSpeedChange: (speed: number) => void;
  className?: string;
}

const SPEED_OPTIONS = [0.5, 1, 2, 5];

export function ReplayControls({
  isReplaying,
  currentIndex,
  totalSteps,
  speed,
  canGoNext,
  canGoPrev,
  onStart,
  onStop,
  onNext,
  onPrev,
  onSpeedChange,
  className,
}: ReplayControlsProps) {
  const progress = totalSteps > 0 ? ((currentIndex + 1) / totalSteps) * 100 : 0;

  return (
    <div className={cn("flex items-center gap-4 p-3 bg-muted/30 rounded-lg border", className)}>
      {/* Main controls */}
      <div className="flex items-center gap-1">
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8"
          onClick={onPrev}
          disabled={!canGoPrev || !isReplaying}
        >
          <SkipBack className="w-4 h-4" />
        </Button>

        <Button
          size="icon"
          variant={isReplaying ? "secondary" : "default"}
          className="h-9 w-9"
          onClick={isReplaying ? onStop : onStart}
          disabled={totalSteps === 0}
        >
          {isReplaying ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4" />
          )}
        </Button>

        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8"
          onClick={onNext}
          disabled={!canGoNext || !isReplaying}
        >
          <SkipForward className="w-4 h-4" />
        </Button>
      </div>

      {/* Progress */}
      <div className="flex-1 flex items-center gap-3">
        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="text-xs text-muted-foreground font-mono shrink-0">
          {currentIndex + 1}/{totalSteps}
        </span>
      </div>

      {/* Speed control */}
      <div className="flex items-center gap-2">
        <FastForward className="w-4 h-4 text-muted-foreground" />
        <div className="flex gap-1">
          {SPEED_OPTIONS.map((s) => (
            <Button
              key={s}
              size="sm"
              variant={speed === s ? "secondary" : "ghost"}
              className="h-7 px-2 text-xs"
              onClick={() => onSpeedChange(s)}
            >
              {s}x
            </Button>
          ))}
        </div>
      </div>

      {/* Reset */}
      {isReplaying && (
        <Button
          size="sm"
          variant="outline"
          className="h-7"
          onClick={onStop}
        >
          <RotateCcw className="w-3 h-3 mr-1" />
          Reset
        </Button>
      )}
    </div>
  );
}
