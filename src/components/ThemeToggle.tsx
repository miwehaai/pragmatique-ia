import { Moon, Sun, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const NEXT: Record<ThemeMode, ThemeMode> = {
  light: "dark",
  dark: "system",
  system: "light",
};

const LABEL: Record<ThemeMode, string> = {
  light: "Thème clair",
  dark: "Thème sombre",
  system: "Thème système",
};

const ThemeToggle = ({ className = "" }: { className?: string }) => {
  const { theme, setTheme } = useTheme();

  const Icon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`${LABEL[theme]} — cliquer pour changer`}
            onClick={() => setTheme(NEXT[theme])}
            className={`relative h-9 w-9 ${className}`}
          >
            <Icon
              className="h-[1.1rem] w-[1.1rem] transition-transform duration-300 hover:rotate-12"
              aria-hidden
            />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {LABEL[theme]} (clic : {LABEL[NEXT[theme]].toLowerCase()})
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export default ThemeToggle;
