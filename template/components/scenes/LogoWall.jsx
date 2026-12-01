'use client';
import { useTexture } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { asset } from '@/lib/data';
import { ease, lerp } from '@/lib/progress';
import { aspectOf, useScene } from './common';

// Logos on white tiles in a grid that ripples like a pond as you scroll.
export default function LogoWall({ scene, theme, active }) {
  const texes = useTexture((scene.content.logos || []).map(asset));
  const tiles = useRef([]);
  const portrait = useThree((st) => st.size.width < st.size.height);
  const cols = Math.min(portrait ? 2 : 4, texes.length);
  const rows = Math.ceil(texes.length / cols);
  const ripple = scene.params?.ripple ?? 0.4;
  const W = 2.2;
  const H = 1.25;
  useScene(scene.id, active, (p, { camera, clock }) => {
    const t = ease(p);
    tiles.current.forEach((m, i) => {
      if (!m) return;
      const d = Math.hypot(m.userData.x, m.userData.y);
      m.position.z = Math.sin(d * 1.4 - clock.elapsedTime * 1.6 - p * 8) * 0.35 * ripple;
      m.rotation.x = Math.cos(d * 1.4 - clock.elapsedTime * 1.6) * 0.12 * ripple;
    });
    if (scene.camera?.move === 'crane-up') camera.position.set(0, lerp(-4, 1, t), lerp(9, 10.5, t));
    else camera.position.set(0, 0, 10.5);
    camera.lookAt(0, 0, 0);
  });
  return (
    <group position={[0, -0.9, 0]}>
      {texes.map((tex, i) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const x = ((i % cols) - (cols - 1) / 2) * (W + 0.35);
        const y = -(Math.floor(i / cols) - (rows - 1) / 2) * (H + 0.35);
        const a = aspectOf(tex);
        const lw = Math.min(W * 0.8, H * 0.6 * a);
        return (
          <group key={i} ref={(el) => (tiles.current[i] = el)} position={[x, y, 0]} userData={{ x, y }}>
            <mesh>
              <boxGeometry args={[W, H, 0.08]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, 0, 0.05]}>
              <planeGeometry args={[lw, lw / a]} />
              <meshBasicMaterial map={tex} transparent toneMapped={false} />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0, -0.3]}>
        <planeGeometry args={[cols * (W + 0.35) + 1, rows * (H + 0.35) + 1]} />
        <meshBasicMaterial color={theme.colors.primary} transparent opacity={0.12} />
      </mesh>
    </group>
  );
}
