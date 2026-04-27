import { Suspense, useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Points, PointMaterial } from "@react-three/drei";
import * as THREE from "three";
import { scaleParticles } from "@/config/motion";

// Lightweight ambient particles for in-section backgrounds
const AmbientParticles = ({ count = 600 }: { count?: number }) => {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 14;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 10;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    return arr;
  }, [count]);

  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.025;
  });

  return (
    <Points ref={ref} positions={positions} stride={3} frustumCulled={false}>
      <PointMaterial transparent color="#22d3ee" size={0.02} sizeAttenuation depthWrite={false} opacity={0.45} />
    </Points>
  );
};

// Floating geometric shapes
const FloatingGeometry = ({ variant = "octahedron" }: { variant?: "octahedron" | "torus" | "icosahedron" }) => {
  const shapes = useMemo(
    () =>
      Array.from({ length: 5 }).map((_, i) => ({
        pos: [
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 4 - 2,
        ] as [number, number, number],
        scale: 0.3 + Math.random() * 0.5,
        speed: 0.4 + Math.random() * 0.8,
        rotation: Math.random() * Math.PI,
      })),
    []
  );

  return (
    <>
      {shapes.map((s, i) => (
        <Float key={i} speed={s.speed} rotationIntensity={0.6} floatIntensity={1.5}>
          <mesh position={s.pos} rotation={[s.rotation, s.rotation, 0]}>
            {variant === "octahedron" && <octahedronGeometry args={[s.scale, 0]} />}
            {variant === "torus" && <torusGeometry args={[s.scale, s.scale * 0.25, 16, 32]} />}
            {variant === "icosahedron" && <icosahedronGeometry args={[s.scale, 0]} />}
            <meshStandardMaterial
              color="#0891b2"
              emissive="#22d3ee"
              emissiveIntensity={0.4}
              metalness={0.8}
              roughness={0.3}
              wireframe
            />
          </mesh>
        </Float>
      ))}
    </>
  );
};

interface AmbientSceneProps {
  variant?: "octahedron" | "torus" | "icosahedron";
  particleCount?: number;
}

export const AmbientScene = ({ variant = "octahedron", particleCount }: AmbientSceneProps) => {
  // Apply global density multiplier when no explicit count is provided,
  // otherwise scale the requested baseline by the same factor.
  const finalCount = scaleParticles(particleCount ?? 500);
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 5], fov: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={0.3} />
        <pointLight position={[5, 5, 5]} intensity={0.8} color="#22d3ee" />
        <AmbientParticles count={finalCount} />
        <FloatingGeometry variant={variant} />
      </Suspense>
    </Canvas>
  );
};

export default AmbientScene;
