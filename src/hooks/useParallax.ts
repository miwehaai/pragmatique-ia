import { useEffect, useRef, useState } from "react";
import { use3DPerf } from "@/hooks/use3DPerf";

/**
 * Returns a translateY offset based on scroll position relative to the element.
 * Use for parallax background layers.
 */
export const useParallax = (speed: number = 0.3) => {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const { skip3D } = use3DPerf();

  useEffect(() => {
    if (skip3D) {
      setOffset(0);
      return;
    }
    let frame = 0;
    const handleScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        const viewportH = window.innerHeight;
        const center = rect.top + rect.height / 2;
        const distance = center - viewportH / 2;
        setOffset(-distance * speed);
      });
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      cancelAnimationFrame(frame);
    };
  }, [speed, skip3D]);

  return { ref, offset };
};

export default useParallax;
