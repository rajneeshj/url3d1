import * as THREE from 'three';

const cache = new Map();

// Draw text (and an optional card background) into a canvas texture.
// Avoids loading 3D font files from a CDN; uses the site's own web fonts.
export function labelTexture({
  lines,
  width = 1024,
  height = 512,
  font = 'Nunito',
  size = 64,
  weight = 600,
  color = '#121212',
  background = null,
  radius = 48,
  align = 'center',
  padding = 64,
  lineHeight = 1.2,
  eyebrow = null,
  eyebrowColor = '#07727D',
  border = null,
}) {
  const key = JSON.stringify(arguments[0]);
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (background) {
    ctx.fillStyle = background;
    roundRect(ctx, 0, 0, width, height, radius);
    ctx.fill();
  }
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    roundRect(ctx, 3, 3, width - 6, height - 6, radius);
    ctx.stroke();
  }
  if (eyebrow) {
    ctx.fillStyle = eyebrowColor;
    ctx.font = `700 ${Math.round(size * 0.42)}px "${font}", sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillText(eyebrow.toUpperCase(), align === 'center' ? width / 2 : padding, padding * 0.6);
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px "${font}", sans-serif`;
  const wrapped = lines.flatMap((l) => wrap(ctx, l, width - padding * 2));
  const total = wrapped.length * size * lineHeight;
  const x = align === 'center' ? width / 2 : padding;
  wrapped.forEach((l, i) => ctx.fillText(l, x, height / 2 - total / 2 + size * lineHeight * (i + 0.5)));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

function wrap(ctx, text, max) {
  const words = String(text).split(' ');
  const out = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > max && line) {
      out.push(line);
      line = w;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Sample opaque pixels of an image into points, for particles that form a logo.
export async function samplePoints(src, count, worldWidth = 6) {
  const img = await new Promise((res, rej) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
  const w = 400;
  const h = Math.round((img.height / img.width) * w);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const hits = [];
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (data[(y * w + x) * 4 + 3] > 128) hits.push([x, y]);
  const pts = new Float32Array(count * 3);
  const s = worldWidth / w;
  for (let i = 0; i < count; i++) {
    const [x, y] = hits.length ? hits[Math.floor(Math.random() * hits.length)] : [w / 2, h / 2];
    pts[i * 3] = (x - w / 2) * s;
    pts[i * 3 + 1] = -(y - h / 2) * s;
    pts[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
  }
  return pts;
}

// Small seeded random so procedural scenes (map blocks) look the same on every load.
export function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
