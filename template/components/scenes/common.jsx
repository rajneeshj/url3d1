'use client';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { progress } from '@/lib/progress';

// Runs fn(p, state, dt) every frame while this scene is the active one.
export function useScene(id, active, fn) {
  useFrame((state, dt) => {
    if (!active) return;
    fn(progress[id] ?? 0, state, Math.min(dt, 0.05));
    // Portrait screens: widen the view so scenes framed for desktop still fit.
    const aspect = state.size.width / state.size.height;
    const zoom = aspect < 1 ? Math.max(0.5, aspect * 0.85 + 0.15) : 1;
    if (state.camera.zoom !== zoom) {
      state.camera.zoom = zoom;
      state.camera.updateProjectionMatrix();
    }
  });
}

// Floating dust / bokeh particles used by several scenes.
export function Dust({ count = 400, color = '#ffffff', size = 0.03, spread = [12, 7, 6], opacity = 0.6 }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      a[i * 3] = (Math.random() - 0.5) * spread[0];
      a[i * 3 + 1] = (Math.random() - 0.5) * spread[1];
      a[i * 3 + 2] = (Math.random() - 0.5) * spread[2];
    }
    return a;
  }, [count, spread]);
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.y += dt * 0.02;
      ref.current.position.y = Math.sin(performance.now() / 4000) * 0.1;
    }
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={size} transparent opacity={opacity} depthWrite={false} sizeAttenuation />
    </points>
  );
}

// Soft coloured blobs that drift; a calm background for text scenes.
export function Blobs({ colors, count = 7 }) {
  const group = useRef();
  const blobs = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        pos: [(Math.random() - 0.5) * 10, (Math.random() - 0.5) * 6, -2 - Math.random() * 4],
        scale: 0.6 + Math.random() * 1.4,
        color: colors[i % colors.length],
        speed: 0.2 + Math.random() * 0.4,
      })),
    [colors, count],
  );
  useFrame(({ clock }) => {
    group.current?.children.forEach((m, i) => {
      const b = blobs[i];
      m.position.y = b.pos[1] + Math.sin(clock.elapsedTime * b.speed + i) * 0.4;
      m.position.x = b.pos[0] + Math.cos(clock.elapsedTime * b.speed * 0.7 + i) * 0.3;
    });
  });
  return (
    <group ref={group}>
      {blobs.map((b, i) => (
        <mesh key={i} position={b.pos} scale={b.scale}>
          <icosahedronGeometry args={[1, 12]} />
          <meshStandardMaterial color={b.color} roughness={0.35} metalness={0.05} transparent opacity={0.55} />
        </mesh>
      ))}
    </group>
  );
}

export function aspectOf(tex) {
  const img = tex?.image;
  return img?.width && img?.height ? img.width / img.height : 1.5;
}

export const color = (c) => new THREE.Color(c);
