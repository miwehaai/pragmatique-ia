import { Suspense, useRef, useMemo, useState, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, Points, PointMaterial, Ring, Line } from "@react-three/drei";
import * as THREE from "three";

/* ----------------------------------------------------------------------
   Hero IA — Holographic HUD (theme-aware)
   - Dark theme: cyan/blue Jarvis palette
   - Light theme: indigo/mint Soft Tech palette (much softer opacities)
   ---------------------------------------------------------------------- */

// Theme-aware palette. Updated whenever the `dark` class on <html> toggles.
type Palette = {
  HUD_COLOR: string;
  HUD_DEEP: string;
  HUD_SOFT: string;
  // Global multiplier applied to opacities so the HUD stays readable on light bg
  intensity: number;
};

const DARK_PALETTE: Palette = {
  HUD_COLOR: "#22d3ee", // cyan-400
  HUD_DEEP: "#0ea5e9",  // sky-500
  HUD_SOFT: "#67e8f9",  // cyan-300
  intensity: 1,
};

const LIGHT_PALETTE: Palette = {
  HUD_COLOR: "#4f46e5", // indigo-600 (primary)
  HUD_DEEP: "#6366f1",  // indigo-500
  HUD_SOFT: "#10b981",  // mint / emerald-500 (accent)
  intensity: 0.55,      // softer on light bg
};

const ThemeContext: { current: Palette } = { current: DARK_PALETTE };

const useThemePalette = (): Palette => {
  const [palette, setPalette] = useState<Palette>(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
      ? DARK_PALETTE
      : LIGHT_PALETTE
  );
  useEffect(() => {
    const update = () => {
      const isDark = document.documentElement.classList.contains("dark");
      const next = isDark ? DARK_PALETTE : LIGHT_PALETTE;
      ThemeContext.current = next;
      setPalette(next);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return palette;
};

// Shared mouse state shape used across all scene components
export type MouseState = { x: number; y: number; vx: number; vy: number; click: number };

// Camera that aggressively follows the cursor for a strong parallax/dolly effect
const CursorCamera = ({ mouse }: { mouse: React.MutableRefObject<{ x: number; y: number; vx: number; vy: number; click: number }> }) => {
  const { camera } = useThree();
  useFrame(() => {
    // Wider amplitude + faster lerp = much more responsive
    const tx = mouse.current.x * 2.6 + mouse.current.vx * 1.5;
    const ty = mouse.current.y * 1.7 + mouse.current.vy * 1.0;
    // Dolly in/out slightly with vertical movement and on click pulse
    const tz = 6.5 - Math.abs(mouse.current.y) * 0.6 - mouse.current.click * 1.2;
    camera.position.x += (tx - camera.position.x) * 0.14;
    camera.position.y += (ty - camera.position.y) * 0.14;
    camera.position.z += (tz - camera.position.z) * 0.08;
    camera.lookAt(0, 0, 0);
  });
  return null;
};

// ---------------------------------------------------------------------
// Holographic ARC — partial torus, rotating, multiple layers
// ---------------------------------------------------------------------
const Arc = ({
  radius,
  thickness = 0.012,
  arc = Math.PI * 1.3,
  speed = 0.4,
  tilt = 0,
  axis = "z",
  opacity = 0.85,
}: {
  radius: number;
  thickness?: number;
  arc?: number;
  speed?: number;
  tilt?: number;
  axis?: "x" | "y" | "z";
  opacity?: number;
}) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    if (axis === "z") ref.current.rotation.z = t * speed + tilt;
    if (axis === "y") ref.current.rotation.y = t * speed + tilt;
    if (axis === "x") ref.current.rotation.x = t * speed + tilt;
  });
  return (
    <mesh ref={ref} rotation={[axis === "x" ? tilt : 0, axis === "y" ? tilt : 0, axis === "z" ? tilt : 0]}>
      <torusGeometry args={[radius, thickness, 16, 96, arc]} />
      <meshBasicMaterial color={ThemeContext.current.HUD_COLOR} transparent opacity={opacity} toneMapped={false} />
    </mesh>
  );
};

// ---------------------------------------------------------------------
// Concentric thin rings (full circles)
// ---------------------------------------------------------------------
const Ringline = ({ radius, opacity = 0.35 }: { radius: number; opacity?: number }) => (
  <Ring args={[radius - 0.005, radius + 0.005, 128]}>
    <meshBasicMaterial color={ThemeContext.current.HUD_SOFT} transparent opacity={opacity} side={THREE.DoubleSide} toneMapped={false} />
  </Ring>
);

// ---------------------------------------------------------------------
// Tick marks around a ring (radial dashes)
// ---------------------------------------------------------------------
const TickRing = ({ radius, count = 60, length = 0.08 }: { radius: number; count?: number; length?: number }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current) ref.current.rotation.z = state.clock.elapsedTime * 0.05;
  });
  const ticks = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => {
        const angle = (i / count) * Math.PI * 2;
        return { angle, big: i % 5 === 0 };
      }),
    [count]
  );
  return (
    <group ref={ref}>
      {ticks.map((tk, i) => {
        const x1 = Math.cos(tk.angle) * radius;
        const y1 = Math.sin(tk.angle) * radius;
        const len = tk.big ? length * 1.8 : length;
        const x2 = Math.cos(tk.angle) * (radius + len);
        const y2 = Math.sin(tk.angle) * (radius + len);
        return (
          <Line
            key={i}
            points={[
              [x1, y1, 0],
              [x2, y2, 0],
            ]}
            color={tk.big ? ThemeContext.current.HUD_COLOR : ThemeContext.current.HUD_SOFT}
            lineWidth={tk.big ? 1.2 : 0.6}
            transparent
            opacity={tk.big ? 0.9 : 0.45}
            toneMapped={false}
          />
        );
      })}
    </group>
  );
};

// ---------------------------------------------------------------------
// Radial sweep — rotating gradient line, like a radar
// ---------------------------------------------------------------------
const RadarSweep = ({ radius = 2.4 }: { radius?: number }) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (ref.current) ref.current.rotation.z = state.clock.elapsedTime * 0.6;
  });
  // Cone-like wedge made from circle geometry
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.absarc(0, 0, radius, 0, Math.PI / 6, false);
    shape.lineTo(0, 0);
    return new THREE.ShapeGeometry(shape);
  }, [radius]);
  return (
    <mesh ref={ref} geometry={geometry}>
      <meshBasicMaterial color={ThemeContext.current.HUD_COLOR} transparent opacity={0.12} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
};

// ---------------------------------------------------------------------
// Central reactor core — clean Jarvis-style core, strong cursor reactivity
// ---------------------------------------------------------------------
const ReactorCore = ({ mouse }: { mouse: React.MutableRefObject<MouseState> }) => {
  const shellRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const nucleusRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const click = mouse.current.click;
    const speed = Math.hypot(mouse.current.vx, mouse.current.vy);
    // Energy = how much the user is interacting (cursor speed + click pulses).
    const energy = click * 0.7 + Math.min(speed, 1.5) * 0.5;

    if (shellRef.current) {
      const pulse = 1 + Math.sin(t * 1.4) * 0.05 + energy * 0.35;
      shellRef.current.scale.setScalar(pulse);
      shellRef.current.rotation.y = t * 0.18;
      (shellRef.current.material as THREE.MeshBasicMaterial).opacity =
        0.1 + Math.sin(t * 1.4) * 0.03 + energy * 0.18;
    }
    if (innerRef.current) {
      const i = 1 + Math.sin(t * 2.6) * 0.12 + energy * 0.5;
      innerRef.current.scale.setScalar(i);
      (innerRef.current.material as THREE.MeshBasicMaterial).opacity =
        0.28 + Math.sin(t * 2.6) * 0.1 + energy * 0.3;
    }
    if (nucleusRef.current) {
      const n = 1 + Math.sin(t * 5) * 0.08 + energy * 0.6;
      nucleusRef.current.scale.setScalar(n);
    }
    if (haloRef.current) {
      haloRef.current.lookAt(state.camera.position);
      const h = 1 + Math.sin(t * 1.0) * 0.1 + energy * 0.5;
      haloRef.current.scale.setScalar(h);
      (haloRef.current.material as THREE.MeshBasicMaterial).opacity =
        0.12 + Math.sin(t * 1.0) * 0.04 + energy * 0.2;
    }
    if (ringRef.current) {
      ringRef.current.rotation.x = Math.PI / 2.4;
      ringRef.current.rotation.z = t * 0.35;
    }
  });

  return (
    <group>
      <mesh ref={haloRef} position={[0, 0, -0.05]}>
        <circleGeometry args={[1.4, 64]} />
        <meshBasicMaterial color={ThemeContext.current.HUD_SOFT} transparent opacity={0.14} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={shellRef}>
        <sphereGeometry args={[0.55, 48, 48]} />
        <meshBasicMaterial color={ThemeContext.current.HUD_COLOR} transparent opacity={0.12} toneMapped={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={innerRef}>
        <sphereGeometry args={[0.3, 32, 32]} />
        <meshBasicMaterial color={ThemeContext.current.HUD_SOFT} transparent opacity={0.35} toneMapped={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={nucleusRef}>
        <sphereGeometry args={[0.1, 24, 24]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <mesh ref={ringRef}>
        <torusGeometry args={[0.85, 0.008, 10, 96]} />
        <meshBasicMaterial color={ThemeContext.current.HUD_COLOR} transparent opacity={0.45} toneMapped={false} />
      </mesh>
    </group>
  );
};

// ---------------------------------------------------------------------
// HUD Group — assembles the central dashboard, tilts with cursor
// ---------------------------------------------------------------------
const JarvisHUD = ({ mouse }: { mouse: React.MutableRefObject<{ x: number; y: number; vx: number; vy: number; click: number }> }) => {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!group.current) return;
    // Stronger tilt + faster response + velocity boost for a "throw" feeling
    const targetY = mouse.current.x * 0.9 + mouse.current.vx * 0.6;
    const targetX = -mouse.current.y * 0.7 + mouse.current.vy * 0.4;
    group.current.rotation.y += (targetY - group.current.rotation.y) * 0.18;
    group.current.rotation.x += (targetX - group.current.rotation.x) * 0.18;
    // Z-roll based on horizontal velocity for extra dynamism
    group.current.rotation.z += (mouse.current.vx * 0.25 - group.current.rotation.z) * 0.12;
    // Scale pulse on click
    const s = 1 + mouse.current.click * 0.15;
    group.current.scale.setScalar(s);
  });

  return (
    <group ref={group}>
      <ReactorCore mouse={mouse} />

      {/* Inner ring + tick marks */}
      <Ringline radius={0.95} opacity={0.28} />
      <TickRing radius={1.05} count={48} length={0.06} />

      {/* Mid arcs — counter-rotating */}
      <Arc radius={1.45} arc={Math.PI * 1.4} speed={0.3} tilt={0.2} opacity={0.5} />
      <Arc radius={1.55} arc={Math.PI * 0.9} speed={-0.45} tilt={1.1} opacity={0.4} />
      <Ringline radius={1.7} opacity={0.14} />

      {/* Outer arcs — slower, larger */}
      <Arc radius={2.1} arc={Math.PI * 1.6} speed={0.18} tilt={-0.4} opacity={0.32} />
      <Arc radius={2.25} arc={Math.PI * 0.6} speed={-0.22} tilt={2.1} opacity={0.28} />
      <TickRing radius={2.4} count={72} length={0.1} />

      {/* Radar sweep on top */}
      <RadarSweep radius={2.35} />

      {/* Tilted equator ring (3D depth feel) */}
      <group rotation={[Math.PI / 2.4, 0, 0]}>
        <Ringline radius={1.9} opacity={0.16} />
      </group>
      <group rotation={[Math.PI / 2.2, 0, Math.PI / 6]}>
        <Ringline radius={2.05} opacity={0.12} />
      </group>
    </group>
  );
};

// ---------------------------------------------------------------------
// Floor grid — perspective grid stretching back into depth
// ---------------------------------------------------------------------
const FloorGrid = () => {
  const ref = useRef<THREE.GridHelper>(null);
  useFrame((state) => {
    if (ref.current) {
      // Subtle pulsing opacity
      const mat = ref.current.material as THREE.LineBasicMaterial;
      mat.opacity = 0.12 + Math.sin(state.clock.elapsedTime * 0.8) * 0.04;
    }
  });
  return (
    <gridHelper
      ref={ref}
      args={[40, 40, ThemeContext.current.HUD_COLOR, ThemeContext.current.HUD_DEEP]}
      position={[0, -3.2, 0]}
      // @ts-ignore — material props
      material-transparent
      material-opacity={0.15}
      material-toneMapped={false}
    />
  );
};

// ---------------------------------------------------------------------
// Floating data glyphs (small wireframe shapes around the HUD)
// ---------------------------------------------------------------------
const FloatingGlyphs = () => {
  const glyphs = useMemo(
    () =>
      Array.from({ length: 7 }).map((_, i) => ({
        pos: [
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 4.5,
          -(Math.random() * 2 + 0.5),
        ] as [number, number, number],
        scale: 0.18 + Math.random() * 0.22,
        speed: 0.4 + Math.random() * 0.7,
        kind: i % 3,
      })),
    []
  );
  return (
    <>
      {glyphs.map((g, i) => (
        <Float key={i} speed={g.speed} rotationIntensity={1.2} floatIntensity={1.8}>
          <mesh position={g.pos}>
            {g.kind === 0 && <octahedronGeometry args={[g.scale, 0]} />}
            {g.kind === 1 && <torusGeometry args={[g.scale, g.scale * 0.12, 12, 32]} />}
            {g.kind === 2 && <icosahedronGeometry args={[g.scale, 0]} />}
            <meshBasicMaterial color={ThemeContext.current.HUD_COLOR} wireframe transparent opacity={0.55} toneMapped={false} />
          </mesh>
        </Float>
      ))}
    </>
  );
};

// ---------------------------------------------------------------------
// Background star/data dust
// ---------------------------------------------------------------------
const Starfield = ({ count = 1000 }: { count?: number }) => {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 35;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 22;
      arr[i * 3 + 2] = -Math.random() * 22 - 4;
    }
    return arr;
  }, [count]);
  useFrame((state) => {
    if (ref.current) ref.current.rotation.y = state.clock.elapsedTime * 0.008;
  });
  return (
    <Points ref={ref} positions={positions} stride={3} frustumCulled={false}>
      <PointMaterial transparent color={ThemeContext.current.HUD_SOFT} size={0.022} sizeAttenuation depthWrite={false} opacity={0.45} />
    </Points>
  );
};

// ---------------------------------------------------------------------
// Data lines criss-crossing the scene (like signal beams)
// ---------------------------------------------------------------------
const SignalLines = () => {
  const lines = useMemo(
    () =>
      Array.from({ length: 5 }).map(() => {
        const a: [number, number, number] = [(Math.random() - 0.5) * 10, (Math.random() - 0.5) * 5, -2];
        const b: [number, number, number] = [(Math.random() - 0.5) * 10, (Math.random() - 0.5) * 5, -2];
        return { a, b, opacity: 0.15 + Math.random() * 0.2 };
      }),
    []
  );
  return (
    <>
      {lines.map((l, i) => (
        <Line key={i} points={[l.a, l.b]} color={ThemeContext.current.HUD_COLOR} lineWidth={0.5} transparent opacity={l.opacity} toneMapped={false} />
      ))}
    </>
  );
};

interface HeroSceneProps {
  mouseRef: React.MutableRefObject<MouseState>;
}

export const HeroScene = ({ mouseRef }: HeroSceneProps) => {
  // Re-mount the Canvas when the theme changes so all baked-in material colors
  // (passed as initial props to <meshBasicMaterial>) refresh with the new palette.
  const palette = useThemePalette();
  const isDark = palette === DARK_PALETTE;

  // Responsive camera: on portrait/mobile viewports, the default FOV/distance
  // crop the Jarvis HUD on the sides. We pull the camera back and widen the
  // FOV so the full ring stays centered and visible.
  const [camera, setCamera] = useState<{ position: [number, number, number]; fov: number }>(() => {
    if (typeof window === "undefined") return { position: [0, 0, 6.5], fov: 55 };
    const isPortrait = window.innerWidth < 768;
    return isPortrait
      ? { position: [0, 0, 9], fov: 70 }
      : { position: [0, 0, 6.5], fov: 55 };
  });

  useEffect(() => {
    const onResize = () => {
      const isPortrait = window.innerWidth < 768;
      setCamera(
        isPortrait
          ? { position: [0, 0, 9], fov: 70 }
          : { position: [0, 0, 6.5], fov: 55 }
      );
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <Canvas
      key={`${isDark ? "dark" : "light"}-${camera.fov}`}
      dpr={[1, 2]}
      camera={camera}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <Suspense fallback={null}>
        <CursorCamera mouse={mouseRef} />

        <ambientLight intensity={isDark ? 0.6 : 0.4} />
        <pointLight position={[0, 0, 4]} intensity={1.4 * palette.intensity} color={palette.HUD_COLOR} />
        <pointLight position={[6, 4, -4]} intensity={0.5 * palette.intensity} color={palette.HUD_DEEP} />

        <Starfield count={900} />
        <FloorGrid />
        <SignalLines />
        <FloatingGlyphs />
        <JarvisHUD mouse={mouseRef} />
      </Suspense>
    </Canvas>
  );
};

export default HeroScene;
