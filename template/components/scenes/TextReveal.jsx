'use client';
import { lerp } from '@/lib/progress';
import { Blobs, useScene } from './common';

// Calm drifting blobs behind a statement; the words themselves reveal in the DOM overlay.
// Also used as the fallback stage for scene types that are text-led (trust-badges, hero-object).
export default function TextReveal({ scene, theme, active }) {
  useScene(scene.id, active, (p, { camera }) => {
    camera.position.set(0, 0, lerp(9, 7, p));
    camera.lookAt(0, 0, 0);
  });
  return <Blobs colors={[theme.colors.primary, theme.colors.accent, '#ffffff']} count={8} />;
}
