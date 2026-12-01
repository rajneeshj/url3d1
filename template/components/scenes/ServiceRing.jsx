'use client';
import { useMemo, useRef } from 'react';
import { text } from '@/lib/data';
import { ease, lerp } from '@/lib/progress';
import { labelTexture } from '@/lib/textures';
import { useScene } from './common';

// Services as glass cards on a helix. Scrolling turns the helix and lifts it past the camera.
export default function ServiceRing({ scene, theme, active }) {
  const group = useRef();
  const palette = [theme.colors.accent, theme.colors.primary, theme.colors.text];
  const cards = useMemo(() => {
    const out = [];
    (scene.content.groups || []).forEach((g, gi) =>
      g.items.forEach((item) => out.push({ item: text(item), group: text(g.title), color: palette[gi % palette.length] })),
    );
    return out;
  }, [scene]); // eslint-disable-line react-hooks/exhaustive-deps
  const shape = scene.params?.shape || 'helix';
  const perTurn = Math.min(Math.max(cards.length, 6), 10);
  const radius = 4.2;
  const rise = shape === 'helix' ? 0.42 : 0;
  const totalRise = rise * cards.length;
  const degrees = ((scene.camera?.degrees ?? 300) * Math.PI) / 180;

  useScene(scene.id, active, (p, { camera }) => {
    const t = ease(p);
    if (group.current) {
      group.current.rotation.y = -t * degrees;
      group.current.position.y = lerp(-0.6, totalRise - 1.2, t);
    }
    camera.position.set(1.2, 0.8, 11.5);
    camera.lookAt(1.6, 0, 0);
  });

  return (
    <group position={[2.4, 0, 0]}>
      <group ref={group}>
        {cards.map((c, i) => {
          const a = (i / perTurn) * Math.PI * 2;
          const tex = labelTexture({
            lines: [c.item],
            width: 768,
            height: 384,
            font: theme.fonts.body,
            size: 58,
            weight: 700,
            color: theme.colors.text,
            background: 'rgba(255,255,255,0.92)',
            border: c.color,
            eyebrow: c.group,
            eyebrowColor: c.color,
          });
          return (
            <mesh key={i} position={[Math.sin(a) * radius, -i * rise, Math.cos(a) * radius]} rotation={[0, a, 0]}>
              <planeGeometry args={[2.8, 1.4]} />
              <meshBasicMaterial map={tex} transparent toneMapped={false} />
            </mesh>
          );
        })}
        <mesh position={[0, -totalRise / 2, 0]}>
          <cylinderGeometry args={[0.06, 0.06, totalRise + 4, 16]} />
          <meshBasicMaterial color={theme.colors.primary} transparent opacity={0.5} />
        </mesh>
      </group>
    </group>
  );
}
