// Scroll progress per scene (0 to 1), written by ScrollTrigger and read inside useFrame.
// A plain mutable object avoids re-rendering React on every scroll tick.
export const progress = {};

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
// Map p from [a, b] to [0, 1], clamped.
export const range = (p, a, b) => clamp01((p - a) / (b - a));
export const lerp = (a, b, t) => a + (b - a) * t;

export function motionScale(theme) {
  return { gentle: 0.7, standard: 1, bold: 1.4 }[theme?.motion] ?? 1;
}
