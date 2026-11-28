// All Three.js / react-three-fiber code lives in this folder. To target an older React,
// downgrade @react-three/fiber to 8 and @react-three/drei to 9, then fix any type errors here only.
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, type Group, type Mesh } from 'three';
import type { NodeId, Scene } from '../core';
import { STATION_LABELS } from '../stations';
import styles from './PipelineScene.module.css';

const CAM_Y = 3.4;
const CAM_Z = 9.5;

export interface PipelineSceneProps {
  stations: NodeId[];
  scene?: Scene;
  reducedMotion: boolean;
}

const SPACING = 2.9;
const BASE = '#8a97ab';
const ACCENT = '#2f5bea';
const GATE = '#e0912b';

const xOf = (i: number, n: number) => (i - (n - 1) / 2) * SPACING;

function Shape({ kind, color, emissive, glow }: { kind: NodeId; color: string; emissive: string; glow: number }) {
  const mat = <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={glow} roughness={0.5} metalness={0.1} />;
  switch (kind) {
    case 'scanner':
      return (
        <group>
          <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.55, 0.7, 1.2, 24]} />{mat}</mesh>
          <mesh position={[0, 1.45, 0]}><sphereGeometry args={[0.35, 24, 16]} />{mat}</mesh>
        </group>
      );
    case 'intake':
      return (
        <group>
          <mesh position={[0, 0.5, 0]}><boxGeometry args={[1.5, 1, 1.2]} />{mat}</mesh>
          <mesh position={[0, 1.15, 0]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.55, 0.5, 4]} />{mat}</mesh>
        </group>
      );
    case 'prioritize':
      return (
        <group>
          <mesh position={[0, 0.8, 0]}><octahedronGeometry args={[0.85]} />{mat}</mesh>
        </group>
      );
    case 'sla':
      return (
        <group>
          <mesh position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.7, 0.18, 16, 32]} />{mat}</mesh>
          <mesh position={[0, 0.9, 0]}><boxGeometry args={[0.1, 0.6, 0.1]} />{mat}</mesh>
        </group>
      );
    case 'ticket':
      return (
        <group>
          <mesh position={[0, 0.7, 0]}><boxGeometry args={[1.3, 1.4, 0.25]} />{mat}</mesh>
          <mesh position={[0, 0.95, 0.15]}><boxGeometry args={[0.9, 0.12, 0.05]} /><meshStandardMaterial color="#fff" /></mesh>
          <mesh position={[0, 0.65, 0.15]}><boxGeometry args={[0.9, 0.12, 0.05]} /><meshStandardMaterial color="#fff" /></mesh>
        </group>
      );
    case 'approval':
      return (
        <group>
          <mesh position={[-0.7, 0.8, 0]}><boxGeometry args={[0.25, 1.6, 0.25]} />{mat}</mesh>
          <mesh position={[0.7, 0.8, 0]}><boxGeometry args={[0.25, 1.6, 0.25]} />{mat}</mesh>
          <mesh position={[0, 1.7, 0]}><boxGeometry args={[1.9, 0.25, 0.25]} />{mat}</mesh>
        </group>
      );
  }
}

function Station({ id, x, active, action, reducedMotion }: { id: NodeId; x: number; active: boolean; action?: Scene['action']; reducedMotion: boolean }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const pulse = active && action === 'pulse' && !reducedMotion ? 1 + 0.07 * Math.sin(clock.elapsedTime * 5) : 1;
    g.scale.setScalar(pulse);
  });
  const base = id === 'approval' ? GATE : BASE;
  return (
    <group position={[x, 0, 0]}>
      <group ref={group}>
        <Shape kind={id} color={active ? ACCENT : base} emissive={ACCENT} glow={active ? 0.45 : 0} />
      </group>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[active ? 1.05 : 0.95, active ? 1.2 : 1.0, 40]} />
        <meshBasicMaterial color={active ? ACCENT : '#c8cfda'} />
      </mesh>
    </group>
  );
}

function Findings({ n, x0, x1, reducedMotion, fast }: { n: number; x0: number; x1: number; reducedMotion: boolean; fast: boolean }) {
  const refs = useRef<(Mesh | null)[]>([]);
  const speed = fast ? 0.16 : 0.07;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const p = reducedMotion ? (i + 0.5) / n : (t * speed + i / n) % 1;
      m.position.set(x0 + p * (x1 - x0), 0.3 + (reducedMotion ? 0 : 0.06 * Math.sin(t * 4 + i)), 1.0);
    });
  });
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }}>
          <sphereGeometry args={[0.16, 16, 12]} />
          <meshStandardMaterial color={i % 3 === 0 ? '#d64545' : i % 3 === 1 ? '#e0912b' : '#3b82c4'} />
        </mesh>
      ))}
    </>
  );
}


/** Text drawn into a canvas texture with system fonts: no font files are downloaded. */
function Label({ x, y, title, sub, active }: { x: number; y: number; title: string; sub?: string; active: boolean }) {
  const { texture, aspect } = useMemo(() => {
    const w = 340;
    const h = sub ? 120 : 76;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.strokeStyle = active ? ACCENT : '#c8cfda';
      g.lineWidth = 6;
      g.beginPath();
      g.roundRect(4, 4, w - 8, h - 8, 22);
      g.fill();
      g.stroke();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = active ? ACCENT : '#1b2430';
      g.font = '600 36px system-ui, sans-serif';
      g.fillText(title, w / 2, sub ? 38 : h / 2, w - 30);
      if (sub) {
        g.font = '500 28px system-ui, sans-serif';
        g.fillText(sub, w / 2, 84, w - 30);
      }
    }
    return { texture: new CanvasTexture(c), aspect: w / h };
  }, [title, sub, active]);
  useEffect(() => () => texture.dispose(), [texture]);
  const height = sub ? 0.8 : 0.5;
  return (
    <sprite position={[x, y, 0]} scale={[height * aspect, height, 1]}>
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  );
}

function CameraRig({ focusX, reducedMotion }: { focusX: number; reducedMotion: boolean }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: { set(x: number, y: number, z: number): void; lerp(v: unknown, a: number): void }; update(): void } | null;
  const goal = useRef({ pos: { x: 0, y: CAM_Y, z: CAM_Z }, look: { x: 0, y: 0.8, z: 0 } });
  const until = useRef(0);

  useEffect(() => {
    goal.current = { pos: { x: focusX, y: CAM_Y, z: CAM_Z }, look: { x: focusX, y: 0.8, z: 0 } };
    if (reducedMotion) {
      camera.position.set(focusX, CAM_Y, CAM_Z);
      controls?.target.set(focusX, 0.8, 0);
      controls?.update();
      until.current = 0;
    } else {
      until.current = performance.now() + 1500;
    }
  }, [focusX, reducedMotion, camera, controls]);

  useFrame((_, dt) => {
    if (!controls || performance.now() > until.current) return;
    const k = 1 - Math.exp(-4 * dt);
    const g = goal.current;
    camera.position.x += (g.pos.x - camera.position.x) * k;
    camera.position.y += (g.pos.y - camera.position.y) * k;
    camera.position.z += (g.pos.z - camera.position.z) * k;
    controls.target.lerp({ x: g.look.x, y: g.look.y, z: g.look.z, isVector3: true }, k);
    controls.update();
  });
  return null;
}

export default function PipelineScene({ stations, scene, reducedMotion }: PipelineSceneProps) {
  const n = stations.length;
  const activeIndex = scene ? stations.indexOf(scene.node) : -1;
  const focusIndex = activeIndex >= 0 ? activeIndex : Math.floor((n - 1) / 2);
  const xs = useMemo(() => stations.map((_, i) => xOf(i, n)), [stations, n]);
  const x0 = xs[0] ?? 0;
  const x1 = xs[n - 1] ?? 0;

  return (
    <div className={styles.root} role="img" aria-label="3D pipeline: findings move through the stations. The step text below describes the current step.">
      <Canvas camera={{ position: [0, CAM_Y, CAM_Z], fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={['#eef1f7']} />
        <ambientLight intensity={1.6} />
        <directionalLight position={[4, 8, 6]} intensity={1.2} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <planeGeometry args={[Math.max(20, n * SPACING + 6), 10]} />
          <meshStandardMaterial color="#e9edf5" />
        </mesh>
        <mesh position={[(x0 + x1) / 2, 0.05, 1.0]}>
          <boxGeometry args={[Math.max(0.1, x1 - x0), 0.06, 0.3]} />
          <meshStandardMaterial color="#b4bfd0" />
        </mesh>
        {stations.map((id, i) => (
          <Station key={id} id={id} x={xs[i] ?? 0} active={i === activeIndex} action={scene?.action} reducedMotion={reducedMotion} />
        ))}
        {stations.map((id, i) => (
          <Label
            key={id}
            x={xs[i] ?? 0}
            y={2.7}
            title={STATION_LABELS[id]}
            sub={i === activeIndex ? scene?.label : undefined}
            active={i === activeIndex}
          />
        ))}
        <Findings n={7} x0={x0} x1={x1} reducedMotion={reducedMotion} fast={scene?.action === 'flow'} />
        <OrbitControls makeDefault enablePan={false} minDistance={3} maxDistance={20} maxPolarAngle={Math.PI / 2.1} />
        <CameraRig focusX={xs[focusIndex] ?? 0} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
}
