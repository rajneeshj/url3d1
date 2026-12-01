#!/usr/bin/env node
// Checks a storyboard against the scene library and the harvested site, then writes storyboard.md.
// Usage: node storyboard/validate.mjs out/<domain>/storyboard.json
//
// Rules:
//  - every scene type, camera move and scroll length must come from storyboard/scenes.json
//  - every required content field for the scene type must be present
//  - every piece of visible text must appear word for word in site.json, unless it is written as
//    { "text": "...", "derived": true } (new microcopy, which is listed as a warning for review)
//  - every image, logo and asset path must exist in the harvest folder
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2];
if (!file) {
  console.error('Usage: node storyboard/validate.mjs out/<domain>/storyboard.json');
  process.exit(1);
}
const dir = path.dirname(path.resolve(file));
const lib = JSON.parse(fs.readFileSync(path.join(here, 'scenes.json'), 'utf8'));
const sb = JSON.parse(fs.readFileSync(file, 'utf8'));
const site = JSON.parse(fs.readFileSync(path.join(dir, sb.site || 'site.json'), 'utf8'));

const norm = (s) => String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
const strings = [];
(function collect(v) {
  if (typeof v === 'string') strings.push(v);
  else if (Array.isArray(v)) v.forEach(collect);
  else if (v && typeof v === 'object') Object.values(v).forEach(collect);
})(site);
const corpus = strings.map(norm).join('\u0000');
const errors = [];
const warnings = [];
const derived = [];

const NON_TEXT_KEYS = new Set(['image', 'images', 'logo', 'logos', 'object', 'geo', 'href', 'file', 'src', 'icon', 'url']);

function checkText(value, where) {
  if (value == null) return;
  if (Array.isArray(value)) return value.forEach((v, i) => checkText(v, `${where}[${i}]`));
  if (typeof value === 'object') {
    if (typeof value.text === 'string' && value.derived) {
      derived.push({ where, text: value.text, note: value.note || '' });
      return;
    }
    for (const [k, v] of Object.entries(value)) if (!NON_TEXT_KEYS.has(k)) checkText(v, `${where}.${k}`);
    return;
  }
  if (typeof value !== 'string') return;
  if (!corpus.includes(norm(value))) errors.push(`${where}: text not found in site.json: "${value.slice(0, 80)}"`);
}

function checkAsset(p, where) {
  if (!p) return;
  const rel = typeof p === 'string' ? p : p.file;
  if (!rel) return errors.push(`${where}: image has no file`);
  if (!fs.existsSync(path.join(dir, rel))) errors.push(`${where}: missing asset ${rel}`);
}

if (!Array.isArray(sb.scenes) || !sb.scenes.length) errors.push('storyboard has no scenes');
const ids = new Set();
let totalScroll = 0;
for (const [i, s] of (sb.scenes || []).entries()) {
  const at = `scenes[${i}] (${s.id || 'no id'})`;
  if (!s.id) errors.push(`${at}: missing id`);
  if (ids.has(s.id)) errors.push(`${at}: duplicate id`);
  ids.add(s.id);
  const t = lib.types[s.type];
  if (!t) {
    errors.push(`${at}: unknown type "${s.type}"`);
    continue;
  }
  const move = s.camera?.move;
  if (!t.camera.includes(move)) errors.push(`${at}: camera "${move}" not allowed for ${s.type} (use ${t.camera.join(', ')})`);
  const [lo, hi] = t.scrollLength;
  if (!(s.scrollLength >= lo && s.scrollLength <= hi)) errors.push(`${at}: scrollLength ${s.scrollLength} outside ${lo}-${hi}`);
  totalScroll += Number(s.scrollLength) || 0;
  for (const req of t.content.required) if (s.content?.[req] == null) errors.push(`${at}: missing required content "${req}"`);
  for (const k of Object.keys(s.content || {})) {
    if (![...t.content.required, ...t.content.optional].includes(k)) warnings.push(`${at}: content "${k}" is not used by ${s.type}`);
  }
  for (const k of Object.keys(s.params || {})) if (!(k in t.params)) warnings.push(`${at}: unknown param "${k}"`);
  if (!s.source?.length) warnings.push(`${at}: no source section listed`);
  const c = s.content || {};
  checkText(c, at);
  checkAsset(c.image, `${at}.image`);
  (c.images || []).forEach((im, j) => checkAsset(im, `${at}.images[${j}]`));
  (c.logos || []).forEach((im, j) => checkAsset(im, `${at}.logos[${j}]`));
  if (c.logo) checkAsset(c.logo, `${at}.logo`);
}
if (totalScroll > 25) warnings.push(`total scroll is ${totalScroll} screens; over 25 tends to feel long`);
if (sb.scenes?.[0] && !/^hero-/.test(sb.scenes[0].type)) warnings.push('first scene is not a hero type');
if (sb.scenes?.length && sb.scenes.at(-1).type !== 'cta-finale') warnings.push('last scene is not cta-finale');

// Human-readable summary for review.
const md = [];
md.push(`# Storyboard: ${site.business?.name || site.source}`, '');
md.push(`Source: ${site.source}  `);
md.push(`Mood: ${sb.theme?.mood || '-'}  `);
md.push(`${sb.scenes?.length || 0} scenes, about ${totalScroll.toFixed(1)} screens of scrolling`, '');
md.push('| # | Scene | Type | Camera | Screens | From |', '| --- | --- | --- | --- | --- | --- |');
(sb.scenes || []).forEach((s, i) => {
  const head = s.content?.heading;
  const h = typeof head === 'object' ? head?.text : head;
  md.push(`| ${i + 1} | ${(h || s.id).replace(/\|/g, '/')} | ${s.type} | ${s.camera?.move}${s.camera?.degrees ? ` ${s.camera.degrees}°` : ''} | ${s.scrollLength} | ${(s.source || []).join(', ')} |`);
});
md.push('');
for (const s of sb.scenes || []) if (s.why) md.push(`- **${s.id}:** ${s.why}`);
if (sb.pages?.length) {
  md.push('', '## Inner pages', '', '| Page | Template | Hero image |', '| --- | --- | --- |');
  for (const p of sb.pages) md.push(`| ${p.slug} | ${p.template} | ${p.heroImage || '-'} |`);
}
if (derived.length) {
  md.push('', '## New wording to review', '', 'These lines are not from the original site. Approve or replace them.', '');
  for (const d of derived) md.push(`- ${d.where}: "${d.text}"${d.note ? ` (${d.note})` : ''}`);
}
fs.writeFileSync(path.join(dir, 'storyboard.md'), md.join('\n') + '\n');

for (const w of warnings) console.log(`warning: ${w}`);
for (const d of derived) console.log(`review:  ${d.where} is new wording: "${d.text}"`);
for (const e of errors) console.log(`ERROR:   ${e}`);
console.log(`\n${errors.length ? '✗' : '✓'} ${sb.scenes?.length || 0} scenes, ${totalScroll.toFixed(1)} screens, ${errors.length} errors, ${warnings.length} warnings, ${derived.length} new lines to review`);
console.log(`Summary written to ${path.relative(process.cwd(), path.join(dir, 'storyboard.md'))}`);
process.exit(errors.length ? 1 : 0);
