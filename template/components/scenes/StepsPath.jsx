'use client';
import { useMemo } from 'react';
import * as THREE from 'three';
import { ease } from '@/lib/progress';
import { labelTexture } from '@/lib/textures';
import { Dust, useScene } from './common';

const OFFSET = 3.6;

// The camera travels a curved path past one numbered waypoint per step.
export default function StepsPath({ scene, theme, active }) {
  const steps = scene.content.steps || [];
  const n = Math.max(steps.length, 2);
  const kind = scene.params?.path || 's-curve';
  const curve = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= n + 1; i++) {
      const z = -i * 6;
      const x = kind === 'straight' ? 0 : kind === 'spiral' ? Math.sin(i * 1.3) * 3 : (i % 2 ? 1.6 : -1.6);
      const y = kind === 'spiral' ? Math.cos(i * 1.3) * 1.5 : 0;
      pts.push(new THREE.Vector3(x, y, z));
    }
    return new THREE.CatmullRomCurve3(pts);
  }, [n, kind]);
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 200, 0.05, 8, false), [curve]);
  const markers = steps.map((_, i) => curve.getPoint((i + 1) / (n + 1)));

  useScene(scene.id, active, (p, { camera }) => {
    const t = 0.02 + ease(p) * ((n + 0.4) / (n + 1) - 0.02);
    const pos = curve.getPoint(Math.max(0, t - 0.06));
    const look = curve.getPoint(Math.min(1, t + 0.04));
    camera.position.set(OFFSET + pos.x * 0.5 - 1.6, pos.y + 1.4, pos.z + 5.5);
    camera.lookAt(OFFSET + look.x, look.y, look.z);
  });

  return (
    <group position={[OFFSET, 0, 0]}>
      <mesh geometry={tube}>
        <meshBasicMaterial color={theme.colors.primary} />
      </mesh>
      {markers.map((m, i) => (
        <group key={i} position={m}>
          <mesh>
            <sphereGeometry args={[0.55, 48, 48]} />
            <meshStandardMaterial color={theme.colors.accent} roughness={0.25} metalness={0.1} />
          </mesh>
          <mesh position={[0, 0, 0.56]}>
            <planeGeometry args={[0.8, 0.8]} />
            <meshBasicMaterial
              transparent
              toneMapped={false}
              map={labelTexture({ lines: [String(i + 1)], width: 256, height: 256, size: 170, font: theme.fonts.heading, weight: 700, color: '#ffffff' })}
            />
          </mesh>
          <mesh position={[0, -0.6, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.8, 0.86, 64]} />
            <meshBasicMaterial color={theme.colors.primary} transparent opacity={0.6} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      <Dust count={600} color={theme.colors.primary} size={0.04} spread={[14, 6, 6 * (n + 2)]} opacity={0.5} />
    </group>
  );
}
