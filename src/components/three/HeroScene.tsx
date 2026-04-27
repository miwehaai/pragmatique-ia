import { Suspense, useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial, Sphere, Points, PointMaterial } from "@react-three/drei";
import * as THREE from "three";

// Particle field — neural network feel
const ParticleField = ({ count = 1500 }: { count?: number }) => {
  const ref = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const radius = 4 + Math.random() * 6;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      arr[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      arr[i * 3 + 2] = radius * Math.cos(phi);
    }
    return arr;
  }, [count]);

  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.04;
    ref.current.rotation.x = state.clock.elapsedTime * 0.02;
  });

  return (
    <Points ref={ref} positions={positions} stride={3} frustumCulled={false}>
      <PointMaterial
        transparent
        color="#22d3ee"
        size={0.025}
        sizeAttenuation
        depthWrite={false}
        opacity={0.7}
      />
    </Points>
  );
};

// Central reactive sphere
const CoreSphere = ({ mouse }: { mouse: React.MutableRefObject<{ x: number; y: number }> }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!groupRef.current) return;
    // Smooth follow mouse
    groupRef.current.rotation.y += (mouse.current.x * 0.5 - groupRef.current.rotation.y) * 0.05;
    groupRef.current.rotation.x += (mouse.current.y * 0.3 - groupRef.current.rotation.x) * 0.05;
    groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.6) * 0.15;
  });

  return (
    <group ref={groupRef}>
      <Float speed={1.2} rotationIntensity={0.4} floatIntensity={0.6}>
        <Sphere args={[1.4, 64, 64]}>
          <MeshDistortMaterial
            color="#0891b2"
            distort={0.45}
            speed={1.8}
            roughness={0.1}
            metalness={0.85}
            emissive="#22d3ee"
            emissiveIntensity={0.35}
          />
        </Sphere>
        {/* Inner glow */}
        <Sphere args={[1.0, 32, 32]}>
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.08} />
        </Sphere>
      </Float>

      {/* Orbiting rings */}
      <OrbitRing radius={2.2} speed={0.4} tilt={0.6} />
      <OrbitRing radius={2.7} speed={-0.3} tilt={-0.4} />
      <OrbitRing radius={3.2} speed={0.25} tilt={1.1} />
    </group>
  );
};

const OrbitRing = ({ radius, speed, tilt }: { radius: number; speed: number; tilt: number }) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (ref.current) ref.current.rotation.z = state.clock.elapsedTime * speed;
  });
  return (
    <mesh ref={ref} rotation={[tilt, 0, 0]}>
      <torusGeometry args={[radius, 0.008, 16, 128]} />
      <meshBasicMaterial color="#22d3ee" transparent opacity={0.35} />
    </mesh>
  );
};

// Floating tech nodes
const FloatingNodes = () => {
  const nodes = useMemo(
    () =>
      Array.from({ length: 8 }).map(() => ({
        pos: [
          (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 5,
          (Math.random() - 0.5) * 4,
        ] as [number, number, number],
        scale: 0.05 + Math.random() * 0.08,
        speed: 0.5 + Math.random() * 1.2,
      })),
    []
  );
  return (
    <>
      {nodes.map((n, i) => (
        <Float key={i} speed={n.speed} rotationIntensity={0.5} floatIntensity={1.2}>
          <mesh position={n.pos}>
            <octahedronGeometry args={[n.scale, 0]} />
            <meshStandardMaterial
              color="#22d3ee"
              emissive="#22d3ee"
              emissiveIntensity={0.8}
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>
        </Float>
      ))}
    </>
  );
};

interface HeroSceneProps {
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
}

export const HeroScene = ({ mouseRef }: HeroSceneProps) => {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0, 6], fov: 55 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={0.4} />
        <pointLight position={[10, 10, 10]} intensity={1.2} color="#22d3ee" />
        <pointLight position={[-10, -5, -10]} intensity={0.6} color="#0891b2" />
        <directionalLight position={[0, 5, 5]} intensity={0.5} />

        <ParticleField count={1200} />
        <CoreSphere mouse={mouseRef} />
        <FloatingNodes />
      </Suspense>
    </Canvas>
  );
};

export default HeroScene;
