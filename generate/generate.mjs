#!/usr/bin/env node
// Stage 3 of url-to-3d: turn out/<domain>/storyboard.json into a Next.js site.
// Usage: node generate/generate.mjs out/<domain> [sites/<domain>]
// Then:  cd sites/<domain> && npm install && npm run build   (static site in sites/<domain>/out)
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2];
if (!src) {
  console.error('Usage: node generate/generate.mjs out/<domain> [sites/<domain>]');
  process.exit(1);
}
const srcDir = path.resolve(src);
const domain = path.basename(srcDir);
const dest = path.resolve(process.argv[3] || path.join(root, 'sites', domain));

// 1. The storyboard must pass validation first.
const v = spawnSync('node', [path.join(root, 'storyboard/validate.mjs'), path.join(srcDir, 'storyboard.json')], { stdio: 'inherit' });
if (v.status !== 0) {
  console.error('\nFix the storyboard before generating.');
  process.exit(1);
}

const storyboard = JSON.parse(await fs.readFile(path.join(srcDir, 'storyboard.json'), 'utf8'));
const site = JSON.parse(await fs.readFile(path.join(srcDir, 'site.json'), 'utf8'));

// 2. Copy the template (keeping node_modules if the site was generated before, for fast rebuilds).
await fs.mkdir(dest, { recursive: true });
await fs.cp(path.join(root, 'template'), dest, {
  recursive: true,
  filter: (p) => !/[\\/](node_modules|\.next|out)([\\/]|$)/.test(path.relative(path.join(root, 'template'), p)),
});

// 3. Content and assets.
await fs.mkdir(path.join(dest, 'data'), { recursive: true });
await fs.writeFile(path.join(dest, 'data/storyboard.json'), JSON.stringify(storyboard, null, 2));
await fs.writeFile(path.join(dest, 'data/site.json'), JSON.stringify(site, null, 2));
await fs.rm(path.join(dest, 'public/assets'), { recursive: true, force: true });
await fs.cp(path.join(srcDir, 'assets'), path.join(dest, 'public/assets'), { recursive: true });

// 4. Theme: colours as CSS variables, fonts self-hosted through Fontsource packages.
const c = storyboard.theme?.colors || {};
const fonts = storyboard.theme?.fonts || {};
const fontPkg = (name) => `@fontsource/${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
await fs.writeFile(
  path.join(dest, 'app/theme.css'),
  `/* Generated from storyboard.json */
:root {
  --c-primary: ${c.primary || '#3b82f6'};
  --c-accent: ${c.accent || c.primary || '#1d4ed8'};
  --c-bg: ${c.background || '#ffffff'};
  --c-surface: ${c.surface || '#f3f4f6'};
  --c-text: ${c.text || '#111111'};
  --f-heading: "${fonts.heading || 'Georgia'}", Georgia, serif;
  --f-body: "${fonts.body || 'system-ui'}", system-ui, sans-serif;
}
`,
);
const pkg = JSON.parse(await fs.readFile(path.join(dest, 'package.json'), 'utf8'));
pkg.name = `${domain.replace(/[^a-z0-9-]/gi, '-')}-3d`;
const fontCss = ['/* Generated from storyboard.json */'];
for (const [name, weights] of [[fonts.heading, [500, 600, 700]], [fonts.body, [400, 700]]]) {
  if (!name) continue;
  const p = fontPkg(name);
  const check = spawnSync('npm', ['view', p, 'version'], { encoding: 'utf8' });
  if (check.status === 0 && check.stdout.trim()) {
    pkg.dependencies[p] = `^${check.stdout.trim()}`;
    for (const w of weights) fontCss.push(`@import '${p}/${w}.css';`);
  } else {
    console.log(`note: no Fontsource package for "${name}"; the browser will fall back to a system font.`);
  }
}
await fs.writeFile(path.join(dest, 'app/fonts.css'), [...new Set(fontCss)].join('\n') + '\n');
await fs.writeFile(path.join(dest, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');

console.log(`\n✓ Generated ${path.relative(process.cwd(), dest)}`);
console.log(`  cd ${path.relative(process.cwd(), dest)} && npm install && npm run build`);
console.log(`  Static site lands in ${path.relative(process.cwd(), path.join(dest, 'out'))}; deploy that folder (e.g. vercel deploy out).`);
if (!existsSync(path.join(dest, 'node_modules'))) console.log('  First install takes a minute or two.');
