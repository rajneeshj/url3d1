'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { asset } from '@/lib/data';
import { ease, range } from '@/lib/progress';
import { samplePoints } from '@/lib/textures';
import { useScene } from './common';

// Scattered particles gather into the logo as you scroll, then the call to action appears (DOM).
export default function CtaFinale({ scene, theme, active }) {
  const COUNT = typeof window !== 'undefined' && window.innerWidth < 700 ? 3500 : 7000;
  const [targets, setTargets] = useState(null);
  const points = useRef();
  const start = useMemo(() => {
    const a = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const r = 2.5 + Math.random() * 4.5;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      a[i * 3] = r * Math.sin(ph) * Math.cos(th);
      a[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      a[i * 3 + 2] = r * Math.cos(ph);
    }
    return a;
  }, [COUNT]);
  const current = useMemo(() => start.slice(), [start]);
  const colors = useMemo(() => {
    const c = new Float32Array(COUNT * 3);
    const a = new THREE.Color(theme.colors.primary);
    const b = new THREE.Color(theme.colors.accent);
    for (let i = 0; i < COUNT; i++) {
      const m = a.clone().lerp(b, Math.random());
      c.set([m.r, m.g, m.b], i * 3);
    }
    return c;
  }, [COUNT, theme]);

  useEffect(() => {
    const src = asset(scene.content.logo);
    if (src) samplePoints(src, COUNT, 7).then(setTargets).catch(() => setTargets(null));
  }, [scene.content.logo, COUNT]);

  useScene(scene.id, active, (p, { camera, clock }) => {
    const t = ease(range(p, 0, 0.6));
    const geo = points.current?.geometry;
    if (geo) {
      for (let i = 0; i < COUNT * 3; i++) {
        const target = targets ? targets[i] : start[i] * 0.15;
        current[i] = start[i] + (target - start[i]) * t + (1 - t) * Math.sin(clock.elapsedTime + i) * 0.02;
      }
      geo.attributes.position.needsUpdate = true;
    }
    const move = scene.camera?.move;
    camera.position.set(0, 0.8 - t * 0.8, move === 'dolly-out' ? 6 + t * 3 : 9);
    camera.lookAt(0, 0.6, 0);
  });

  return (
    <points ref={points} position={[0, 1.2, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[current, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.05} vertexColors transparent opacity={0.95} depthWrite={false} />
    </points>
  );
}
