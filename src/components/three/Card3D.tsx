import { useRef, useState, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { use3DPerf } from "@/hooks/use3DPerf";
import { MOTION_CONFIG } from "@/config/motion";
import { pulseAmbient } from "@/lib/ambientPulse";
import { useCalmMode } from "@/hooks/useCalmMode";

interface Card3DProps {
  children: ReactNode;
  className?: string;
  intensity?: number;
}

/**
 * 3D tilt card — uses pointer position to apply CSS perspective rotation.
 * Pure CSS 3D transforms, no WebGL. Disabled on touch/mobile/reduced-motion.
 */
export const Card3D = ({ children, className, intensity = MOTION_CONFIG.tiltIntensity }: Card3DProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState("");
  const { isMobile, reducedMotion } = use3DPerf();
  const [calm] = useCalmMode();
  const tiltDisabled = isMobile || reducedMotion;
  // Mode Calme: divide tilt amplitude and lift to keep it subtle but alive
  const effectiveIntensity = calm ? intensity * 0.35 : intensity;
  const liftZ = calm ? 8 : 20;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (tiltDisabled) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTransform(
      `perspective(1000px) rotateY(${x * effectiveIntensity}deg) rotateX(${-y * effectiveIntensity}deg) translateZ(${liftZ}px)`
    );
  };

  const handleEnter = () => {
    if (tiltDisabled || calm) return;
    pulseAmbient("soft");
  };

  const handleLeave = () => {
    if (tiltDisabled) return;
    setTransform("perspective(1000px) rotateY(0deg) rotateX(0deg) translateZ(0px)");
  };

  return (
    <div
      ref={ref}
      onMouseEnter={handleEnter}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform,
        transition: "transform 0.4s cubic-bezier(0.23, 1, 0.32, 1)",
        transformStyle: "preserve-3d",
        willChange: "transform",
      }}
      className={cn("relative", className)}
    >
      {children}
    </div>
  );
};

export default Card3D;
