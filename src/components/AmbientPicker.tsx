import { Sparkles, Check } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAmbientVariant, AmbientVariant } from "@/hooks/useAmbientVariant";
import { use3DPerf } from "@/hooks/use3DPerf";

const PRIVATE_PREFIXES = ["/admin", "/portail", "/partenaire"];

const OPTIONS: { value: AmbientVariant; label: string; hint: string }[] = [
  { value: "octahedron", label: "Octa", hint: "Cristallin, géométrique" },
  { value: "torus", label: "Torus", hint: "Anneaux, fluide" },
  { value: "icosahedron", label: "Icosa", hint: "Facettes, futuriste" },
];

/**
 * Discrete floating button to pick the 3D ambient variant.
 * Hidden when 3D is skipped (mobile / reduced-motion).
 */
export const AmbientPicker = () => {
  const [variant, setVariant] = useAmbientVariant();
  const { skip3D } = use3DPerf();
  const { pathname } = useLocation();

  const isPrivate = PRIVATE_PREFIXES.some((p) => pathname.startsWith(p));
  if (skip3D || isPrivate) return null;

  return (
    <div className="fixed bottom-4 left-4 z-40 print:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            aria-label="Changer l'ambiance 3D"
            className="h-9 w-9 rounded-full bg-background/50 backdrop-blur-md border-primary/30 hover:bg-primary/10 hover:border-primary/60 transition-all opacity-60 hover:opacity-100"
          >
            <Sparkles className="h-4 w-4 text-primary" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          side="top"
          className="w-48 bg-background/90 backdrop-blur-xl border-primary/20"
        >
          <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
            Ambiance 3D
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {OPTIONS.map((opt) => (
            <DropdownMenuItem
              key={opt.value}
              onClick={() => setVariant(opt.value)}
              className="flex items-start justify-between gap-2 cursor-pointer"
            >
              <div className="flex flex-col">
                <span className="text-sm font-medium">{opt.label}</span>
                <span className="text-xs text-muted-foreground">{opt.hint}</span>
              </div>
              {variant === opt.value && (
                <Check className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default AmbientPicker;
