import { Suspense, useRef, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, Points, PointMaterial, Text, Line } from "@react-three/drei";
import * as THREE from "three";

/* ----------------------------------------------------------------------
   Hero IA — Neural network universe
   Theme: AI agency. Connected neurons + data flow + floating tech tokens.
   Strong cursor reactivity (camera dolly + parallax + node attraction).
   ---------------------------------------------------------------------- */

// Camera that smoothly follows the cursor for a parallax + dolly feel
const CursorCamera = ({ mouse }: { mouse: React.MutableRefObject<{ x: number; y: number }> }) => {
  const { camera } = useThree();
  useFrame(() => {
    const targetX = mouse.current.x * 1.4;
    const targetY = mouse.current.y * 0.9;
    camera.position.x += (targetX - camera.position.x) * 0.06;
    camera.position.y += (targetY - camera.position.y) * 0.06;
    camera.lookAt(0, 0, 0);
  });
  return null;
};

// Deep starfield (slow drift, far depth)
const Starfield = ({ count = 1400 }: { count?: number }) => {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 40;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 25;
      arr[i * 3 + 2] = -Math.random() * 25 - 5;
    }
    return arr;
  }, [count]);

  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.01;
  });

  return (
    <Points ref={ref} positions={positions} stride={3} frustumCulled={false}>
      <PointMaterial transparent color="#67e8f9" size={0.025} sizeAttenuation depthWrite={false} opacity={0.5} />
    </Points>
  );
};

// Animated neural network: nodes + dynamic connections that pulse
type Node = { base: THREE.Vector3; pos: THREE.Vector3; speed: number; phase: number };

const NeuralNetwork = ({
  mouse,
  nodeCount = 28,
}: {
  mouse: React.MutableRefObject<{ x: number; y: number }>;
  nodeCount?: number;
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const meshesRef = useRef<THREE.InstancedMesh>(null);
  const linesRef = useRef<THREE.LineSegments>(null);

  // Generate nodes spread across the hero plane
  const nodes = useMemo<Node[]>(() => {
    const arr: Node[] = [];
    for (let i = 0; i < nodeCount; i++) {
      arr.push({
        base: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 5.5,
          (Math.random() - 0.5) * 3
        ),
        pos: new THREE.Vector3(),
        speed: 0.3 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return arr;
  }, [nodeCount]);

  // Build edge list (connect each node to its 3 nearest neighbours)
  const edges = useMemo(() => {
    const list: [number, number][] = [];
    for (let i = 0; i < nodes.length; i++) {
      const dists = nodes
        .map((n, j) => ({ j, d: nodes[i].base.distanceTo(n.base) }))
        .filter((e) => e.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 3);
      dists.forEach((e) => {
        if (!list.find(([a, b]) => (a === i && b === e.j) || (a === e.j && b === i))) {
          list.push([i, e.j]);
        }
      });
    }
    return list;
  }, [nodes]);

  // Geometry/Material for line segments
  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const positions = new Float32Array(edges.length * 6);
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, [edges]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const mouseVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    if (!meshesRef.current || !linesRef.current) return;
    const t = state.clock.elapsedTime;

    // Mouse projected into world space (loose mapping)
    mouseVec.set(mouse.current.x * 5, mouse.current.y * 3, 0);

    // Update node positions: floating + attraction toward cursor
    nodes.forEach((n, i) => {
      const wob = new THREE.Vector3(
        Math.sin(t * n.speed + n.phase) * 0.25,
        Math.cos(t * n.speed * 0.8 + n.phase) * 0.2,
        Math.sin(t * 0.4 + n.phase) * 0.15
      );
      n.pos.copy(n.base).add(wob);

      // Cursor attraction (stronger when close)
      const toMouse = mouseVec.clone().sub(n.pos);
      const dist = toMouse.length();
      const influence = Math.max(0, 1 - dist / 4) * 0.6;
      n.pos.add(toMouse.normalize().multiplyScalar(influence));

      dummy.position.copy(n.pos);
      const pulse = 1 + Math.sin(t * 2 + n.phase) * 0.2 + influence * 1.2;
      dummy.scale.setScalar(0.06 * pulse);
      dummy.updateMatrix();
      meshesRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshesRef.current.instanceMatrix.needsUpdate = true;

    // Update edge positions
    const posAttr = lineGeo.attributes.position as THREE.BufferAttribute;
    edges.forEach(([a, b], idx) => {
      const pa = nodes[a].pos;
      const pb = nodes[b].pos;
      posAttr.setXYZ(idx * 2, pa.x, pa.y, pa.z);
      posAttr.setXYZ(idx * 2 + 1, pb.x, pb.y, pb.z);
    });
    posAttr.needsUpdate = true;

    // Group subtle parallax with cursor
    if (groupRef.current) {
      groupRef.current.rotation.y += (mouse.current.x * 0.15 - groupRef.current.rotation.y) * 0.04;
      groupRef.current.rotation.x += (-mouse.current.y * 0.1 - groupRef.current.rotation.x) * 0.04;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Glowing neuron nodes */}
      <instancedMesh ref={meshesRef} args={[undefined, undefined, nodes.length]}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#22d3ee"
          emissiveIntensity={1.4}
          metalness={0.6}
          roughness={0.2}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Synaptic connections */}
      <lineSegments ref={linesRef} geometry={lineGeo}>
        <lineBasicMaterial color="#22d3ee" transparent opacity={0.18} toneMapped={false} />
      </lineSegments>
    </group>
  );
};

// Data packets racing along random paths — feeling of "AI in action"
const DataStream = ({ count = 18 }: { count?: number }) => {
  const ref = useRef<THREE.Points>(null);
  const data = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const offsets = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 12;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 3;
      speeds[i] = 0.4 + Math.random() * 1.2;
      offsets[i] = Math.random() * 10;
    }
    return { positions, speeds, offsets };
  }, [count]);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    const arr = ref.current.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < count; i++) {
      arr[i * 3] = Math.sin(t * data.speeds[i] + data.offsets[i]) * 5;
      arr[i * 3 + 1] = Math.cos(t * data.speeds[i] * 0.7 + data.offsets[i]) * 3;
      arr[i * 3 + 2] = Math.sin(t * 0.5 + data.offsets[i]) * 2;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <Points ref={ref} positions={data.positions} stride={3} frustumCulled={false}>
      <PointMaterial transparent color="#00e5ff" size={0.08} sizeAttenuation depthWrite={false} opacity={0.9} toneMapped={false} />
    </Points>
  );
};

// Floating holographic AI tokens (subtle, in the back)
const HoloTokens = () => {
  const tokens = useMemo(
    () =>
      Array.from({ length: 6 }).map(() => ({
        pos: [
          (Math.random() - 0.5) * 11,
          (Math.random() - 0.5) * 6,
          -(Math.random() * 3 + 1),
        ] as [number, number, number],
        scale: 0.18 + Math.random() * 0.22,
        speed: 0.4 + Math.random() * 0.6,
      })),
    []
  );

  return (
    <>
      {tokens.map((tk, i) => (
        <Float key={i} speed={tk.speed} rotationIntensity={1} floatIntensity={1.5}>
          <mesh position={tk.pos}>
            <torusGeometry args={[tk.scale, tk.scale * 0.12, 16, 48]} />
            <meshStandardMaterial
              color="#0891b2"
              emissive="#22d3ee"
              emissiveIntensity={0.5}
              metalness={0.9}
              roughness={0.25}
              wireframe
              toneMapped={false}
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
      camera={{ position: [0, 0, 8], fov: 55 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <Suspense fallback={null}>
        <CursorCamera mouse={mouseRef} />

        <ambientLight intensity={0.5} />
        <pointLight position={[8, 6, 6]} intensity={1.4} color="#22d3ee" />
        <pointLight position={[-8, -4, -6]} intensity={0.8} color="#0ea5e9" />
        <directionalLight position={[0, 5, 5]} intensity={0.4} />

        <Starfield count={1200} />
        <HoloTokens />
        <NeuralNetwork mouse={mouseRef} nodeCount={26} />
        <DataStream count={20} />
      </Suspense>
    </Canvas>
  );
};

export default HeroScene;
