'use client';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ease, lerp, range } from '@/lib/progress';
import { seeded } from '@/lib/textures';
import { useScene } from './common';

// A stylised neighbourhood: a street grid with extruded blocks, and a pin that drops on the spot.
// Procedural so it needs no map tiles or API keys; seeded by the real coordinates so it is stable.
export default function LocationMap({ scene, theme, active }) {
  const pin = useRef();
  const geo = scene.content.geo || { lat: 0, lng: 0 };
  const blocks = useMemo(() => {
    const rnd = seeded(Math.abs(Math.round(geo.lat * 1e4) ^ Math.round(geo.lng * 1e4)));
    const out = [];
    for (let gx = -6; gx <= 6; gx++)
      for (let gz = -6; gz <= 6; gz++) {
        if (gx === 0 && gz === 0) continue;
        if (rnd() < 0.25) continue;
        const h = scene.params?.buildings === false ? 0.05 : 0.2 + rnd() * rnd() * 2.2;
        out.push({ x: gx * 1.6 + (rnd() - 0.5) * 0.3, z: gz * 1.6 + (rnd() - 0.5) * 0.3, w: 0.8 + rnd() * 0.5, d: 0.8 + rnd() * 0.5, h });
      }
    return out;
  }, [geo.lat, geo.lng, scene.params]);
  const dark = scene.params?.mapStyle === 'dark';
  const ground = dark ? '#1b2326' : '#e3f1ef';
  const block = dark ? '#2c3a3e' : '#fbfdfd';

  useScene(scene.id, active, (p, { camera, clock }) => {
    const t = ease(p);
    const drop = range(p, 0.15, 0.45);
    if (pin.current) {
      pin.current.position.y = lerp(9, 0, 1 - Math.pow(1 - drop, 3)) + Math.sin(clock.elapsedTime * 2) * 0.06 * drop;
      pin.current.rotation.y = clock.elapsedTime * 0.8;
    }
    const a = t * 0.9 + 0.3;
    camera.position.set(Math.sin(a) * lerp(4, 10, t), lerp(18, 7, t), Math.cos(a) * lerp(4, 10, t));
    camera.lookAt(0, 0, 0);
  });

  return (
    <group position={[2.2, -1, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshBasicMaterial color={ground} />
      </mesh>
      <gridHelper args={[30, 19, theme.colors.primary, theme.colors.primary]} position={[0, 0.01, 0]} material-transparent material-opacity={0.25} />
      {blocks.map((b, i) => (
        <mesh key={i} position={[b.x, b.h / 2, b.z]}>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color={block} roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.6, 0.9, 64]} />
        <meshBasicMaterial color={theme.colors.primary} transparent opacity={0.6} side={THREE.DoubleSide} />
      </mesh>
      <group ref={pin}>
        <mesh position={[0, 1.7, 0]}>
          <sphereGeometry args={[0.55, 48, 48]} />
          <meshStandardMaterial color={theme.colors.accent} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.75, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.42, 1.4, 48]} />
          <meshStandardMaterial color={theme.colors.accent} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.7, 0.5]}>
          <sphereGeometry args={[0.18, 24, 24]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  );
}
