'use client';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { asset } from '@/lib/data';
import { ease, lerp } from '@/lib/progress';
import { aspectOf, useScene } from './common';

// Photos float at different depths; the camera slides past them for parallax.
export default function PhotoGalleryDepth({ scene, active }) {
  const srcs = (scene.content.images || []).map(asset);
  const texes = useTexture(srcs);
  const spread = scene.params?.spread === 'tight' ? 2.6 : 3.6;
  const tilt = ((scene.params?.tilt ?? 8) * Math.PI) / 180;
  const layout = texes.map((t, i) => {
    t.colorSpace = THREE.SRGBColorSpace;
    const side = i % 2 ? 1 : -1;
    return { x: (i - (texes.length - 1) / 2) * spread, y: side * 0.7, z: -i * 1.4 + (i % 2) * 0.6, r: side * tilt, aspect: aspectOf(t) };
  });
  const span = ((texes.length - 1) / 2) * spread;
  useScene(scene.id, active, (p, { camera }) => {
    const t = ease(p);
    const move = scene.camera?.move;
    if (move === 'dolly-in') camera.position.set(0, 0, lerp(11, 5, t));
    else camera.position.set(lerp(-span - 1.5, span + 1.5, t), lerp(0.4, -0.2, t), 7.5);
    camera.lookAt(camera.position.x * 0.6, 0, -1.5);
  });
  return (
    <group>
      {layout.map((l, i) => (
        <mesh key={i} position={[l.x, l.y, l.z]} rotation={[0, l.r, 0]}>
          <planeGeometry args={[3 * l.aspect, 3]} />
          <meshBasicMaterial map={texes[i]} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
