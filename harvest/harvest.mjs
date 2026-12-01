#!/usr/bin/env node
// Stage 1 of url-to-3d: harvest an existing website into site.json + assets + screenshots.
// Usage: node harvest/harvest.mjs <url> [--max-pages 15] [--out out] [--no-tokens]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const startUrl = args.find((a) => /^https?:\/\//.test(a));
if (!startUrl) {
  console.error('Usage: node harvest/harvest.mjs <url> [--max-pages 15] [--out out] [--no-tokens]');
  process.exit(1);
}
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};
const MAX_PAGES = Number(opt('--max-pages', 15));
const origin = new URL(startUrl);
const host = origin.hostname.replace(/^www\./, '');
const OUT = path.resolve(opt('--out', 'out'), host);
const SKIP_EXT = /\.(pdf|jpe?g|png|gif|webp|svg|zip|mp4|mov|docx?|xlsx?)$/i;

await fs.mkdir(path.join(OUT, 'assets'), { recursive: true });
await fs.mkdir(path.join(OUT, 'screenshots'), { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  userAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
});

// Keep image bytes as the browser loads them (the browser honours the system proxy; request APIs may not).
const captured = new Map();
context.on('response', async (r) => {
  try {
    if (r.request().resourceType() === 'image' && r.ok() && !captured.has(r.url())) {
      captured.set(r.url(), { buf: await r.body(), type: (r.headers()['content-type'] || '').split(';')[0] });
    }
  } catch {}
});
const fetchBytes = (src) => {
  if (captured.has(src)) return captured.get(src);
  const r = spawnSync('curl', ['-sSL', '--max-time', '30', '-A', 'Mozilla/5.0', '-o', '-', '-w', '%{content_type}', '-D', '/dev/null', src],
    { encoding: 'buffer', maxBuffer: 50 * 1024 * 1024 });
  if (r.status !== 0) throw new Error((r.stderr || '').toString().trim().split('\n').pop() || 'curl failed');
  // content type is appended after the body by -w; split it off.
  const out = r.stdout;
  const m = out.toString('latin1').match(/(image\/[a-z0-9.+-]+|text\/[a-z]+|application\/[a-z0-9.+-]+)[^\n]*$/);
  const type = m ? m[1] : '';
  return { buf: m ? out.subarray(0, out.length - Buffer.byteLength(m[0], 'latin1')) : out, type };
};

const normalize = (u) => {
  try {
    const x = new URL(u, startUrl);
    x.hash = '';
    x.pathname = x.pathname.replace(/\/index\.(html?|php)$/i, '/');
    if (x.pathname !== '/' && x.pathname.endsWith('/')) x.pathname = x.pathname.slice(0, -1);
    return x.toString();
  } catch {
    return null;
  }
};
const sameSite = (u) => new URL(u).hostname.replace(/^www\./, '') === host;
const slug = (u) => {
  const p = new URL(u).pathname.replace(/^\/|\/$/g, '');
  return p ? p.replace(/[^a-z0-9]+/gi, '-').toLowerCase() : 'home';
};

// Runs inside the page: extracts content in reading order, images, links, business data, styles.
function extractPage() {
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const main = document.querySelector('main') || document.body;

  // Sections: split the main content at h1/h2 boundaries, keeping text blocks in order.
  const sections = [];
  let cur = { heading: null, level: 0, blocks: [], images: [] };
  const push = () => {
    if (cur.heading || cur.blocks.length || cur.images.length) sections.push(cur);
  };
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_ELEMENT);
  const seenText = new Set();
  for (let el = walker.currentNode; el; el = walker.nextNode()) {
    const tag = el.tagName.toLowerCase();
    if (['script', 'style', 'noscript', 'svg', 'nav', 'header', 'footer', 'form'].includes(tag)) continue;
    if (el.closest('nav, header, footer, [aria-hidden="true"], .sr-only, .visually-hidden')) continue;
    if (/^h[1-2]$/.test(tag) && visible(el)) {
      push();
      cur = { heading: clean(el.innerText), level: Number(tag[1]), blocks: [], images: [] };
    } else if (/^(h[3-6]|p|li|blockquote|dt|dd|figcaption)$/.test(tag) && visible(el)) {
      const t = clean(el.innerText);
      if (t && t.length > 1 && !seenText.has(t)) {
        seenText.add(t);
        cur.blocks.push({ type: tag, text: t });
      }
    } else if (/^(div|span|strong|em|time|address)$/.test(tag) && visible(el)
      && !el.closest('p, li, h1, h2, h3, h4, h5, h6, blockquote, dt, dd, figcaption, a, button, label')
      && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      // Loose text in divs/spans (hours tables, step descriptions, badges) that site builders often use.
      const t = clean(el.innerText);
      if (t && t.length > 1 && t.length < 600 && !seenText.has(t)) {
        seenText.add(t);
        cur.blocks.push({ type: 'text', text: t });
      }
    } else if (tag === 'img' && visible(el)) {
      const src = el.currentSrc || el.src;
      if (src && !src.startsWith('data:')) {
        cur.images.push({ src, alt: el.alt || '', width: el.naturalWidth, height: el.naturalHeight });
      }
    }
  }
  push();

  // Background images (hero banners are often CSS backgrounds).
  const bgImages = [];
  for (const el of document.querySelectorAll('body *')) {
    const bg = getComputedStyle(el).backgroundImage;
    const m = bg && bg.match(/url\(["']?(https?:[^"')]+)["']?\)/);
    if (m && visible(el)) {
      const r = el.getBoundingClientRect();
      bgImages.push({ src: m[1], width: Math.round(r.width), height: Math.round(r.height), top: Math.round(r.top + scrollY) });
    }
  }

  const allImages = [...document.images]
    .filter((i) => (i.currentSrc || i.src) && !(i.currentSrc || i.src).startsWith('data:'))
    .map((i) => ({ src: i.currentSrc || i.src, alt: i.alt || '', width: i.naturalWidth, height: i.naturalHeight }));

  const links = [...document.querySelectorAll('a[href]')].map((a) => ({ href: a.href, text: clean(a.innerText) }));
  const navLinks = [...document.querySelectorAll('header a[href], nav a[href]')]
    .map((a) => ({ href: a.href, text: clean(a.innerText) }))
    .filter((l) => l.text);

  const jsonLd = [];
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { jsonLd.push(JSON.parse(s.textContent)); } catch {}
  }

  const logoEl =
    document.querySelector('header img[alt*="logo" i], header a[href="/"] img, img[class*="logo" i], img[src*="logo" i], header img');
  const meta = (n) =>
    document.querySelector(`meta[name="${n}"], meta[property="${n}"]`)?.getAttribute('content') || null;

  // Colour and font usage weighted by visible area, as a cross-check for dembrandt.
  const colorArea = {};
  const textColors = {};
  const fonts = {};
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const bg = cs.backgroundColor;
    if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') colorArea[bg] = (colorArea[bg] || 0) + r.width * r.height;
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      textColors[cs.color] = (textColors[cs.color] || 0) + 1;
      const f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      fonts[f] = (fonts[f] || 0) + 1;
    }
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ value: k, weight: Math.round(v) }));

  return {
    title: document.title,
    description: meta('description') || meta('og:description'),
    ogImage: meta('og:image'),
    lang: document.documentElement.lang || null,
    h1: [...document.querySelectorAll('h1')].map((h) => clean(h.innerText)).filter(Boolean),
    sections,
    images: allImages,
    backgroundImages: bgImages,
    links,
    navLinks,
    jsonLd,
    logo: logoEl ? { src: logoEl.currentSrc || logoEl.src, alt: logoEl.alt || '' } : null,
    phones: [...new Set([...document.querySelectorAll('a[href^="tel:"]')].map((a) => a.getAttribute('href').slice(4).trim()))],
    emails: [...new Set([...document.querySelectorAll('a[href^="mailto:"]')].map((a) => a.getAttribute('href').slice(7).split('?')[0].trim()))],
    styles: { backgrounds: top(colorArea, 8), textColors: top(textColors, 8), fonts: top(fonts, 6) },
    pageHeight: document.documentElement.scrollHeight,
  };
}

async function autoScroll(page) {
  // Trigger lazy-loaded images and scroll-reveal animations.
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(500);
}

const queue = [normalize(startUrl)];
const visited = new Set();
const pages = [];
const imageSet = new Map();

while (queue.length && pages.length < MAX_PAGES) {
  const url = queue.shift();
  if (visited.has(url)) continue;
  visited.add(url);
  const page = await context.newPage();
  try {
    const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 }).catch(() =>
      page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }));
    if (!res || res.status() >= 400) throw new Error(`HTTP ${res?.status()}`);
    await autoScroll(page);
    const data = await page.evaluate(extractPage);
    const name = slug(url);
    await page.screenshot({ path: path.join(OUT, 'screenshots', `${name}.png`), fullPage: true });
    pages.push({ url, slug: name, ...data });
    for (const img of [...data.images, ...data.backgroundImages]) if (!imageSet.has(img.src)) imageSet.set(img.src, img);
    if (data.logo?.src && !imageSet.has(data.logo.src)) imageSet.set(data.logo.src, data.logo);
    for (const l of data.links) {
      const n = normalize(l.href);
      if (n && n.startsWith('http') && sameSite(n) && !SKIP_EXT.test(n) && !visited.has(n) && !queue.includes(n)) queue.push(n);
    }
    console.log(`✓ ${url}  (${data.sections.length} sections, ${data.images.length} images)`);
  } catch (e) {
    console.log(`✗ ${url}  ${e.message}`);
  } finally {
    await page.close();
  }
}

// Mobile screenshot of the home page.
{
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const p = await m.newPage();
  await p.goto(normalize(startUrl), { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await autoScroll(p);
  await p.screenshot({ path: path.join(OUT, 'screenshots', 'home-mobile.png'), fullPage: true });
  await m.close();
}

// Download images, keyed by content hash so duplicates collapse.
const assets = [];
const srcToFile = {};
for (const [src, info] of imageSet) {
  try {
    const { buf, type } = fetchBytes(src);
    if (!buf?.length) throw new Error('empty');
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/gif': 'gif', 'image/avif': 'avif' }[type]
      || (path.extname(new URL(src).pathname).slice(1) || 'bin');
    const file = `${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 12)}.${ext}`;
    if (!assets.find((a) => a.file === file)) {
      await fs.writeFile(path.join(OUT, 'assets', file), buf);
      assets.push({ file: `assets/${file}`, src, alt: info.alt || '', width: info.width || null, height: info.height || null, bytes: buf.length, type });
    }
    srcToFile[src] = `assets/${file}`;
  } catch (e) {
    console.log(`  image skipped: ${src.slice(0, 90)} (${String(e.message).split('\n')[0]})`);
  }
}
await browser.close();

// Business facts from schema.org JSON-LD, falling back to links on the page.
const ld = pages.flatMap((p) => p.jsonLd).flatMap((x) => (Array.isArray(x) ? x : x['@graph'] || [x]));
const biz = ld.find((x) => /Dentist|LocalBusiness|MedicalBusiness|Organization|Physician|Restaurant|Store/i.test([].concat(x['@type']).join(' '))) || {};
const addr = biz.address && (Array.isArray(biz.address) ? biz.address[0] : biz.address);
const social = [...new Set(pages.flatMap((p) => p.links.map((l) => l.href)))].filter((h) =>
  /facebook\.com|instagram\.com|twitter\.com|x\.com|linkedin\.com|youtube\.com|tiktok\.com|yelp\.com|pinterest\.com/i.test(h));

let tokens = null;
const tokenFile = path.join(OUT, 'tokens', 'dembrandt.json');
if (!args.includes('--no-tokens')) {
  await fs.mkdir(path.dirname(tokenFile), { recursive: true });
  console.log('Extracting design tokens with dembrandt...');
  const env = { ...process.env };
  const r = spawnSync('npx', ['dembrandt', normalize(startUrl), '--json-only', '--dtcg', '--design-md',
    '--tailwind', path.join(OUT, 'tokens', 'theme.css')], { env, encoding: 'utf8', timeout: 280000, cwd: OUT });
  if (r.status === 0 && r.stdout.trim().startsWith('{')) {
    await fs.writeFile(tokenFile, r.stdout);
    tokens = 'tokens/dembrandt.json';
    // dembrandt writes DESIGN.md under ./output/<domain>/; move it next to the other tokens.
    const dm = path.join(OUT, 'output', origin.hostname, 'DESIGN.md');
    if (existsSync(dm)) await fs.rename(dm, path.join(OUT, 'tokens', 'DESIGN.md'));
    await fs.rm(path.join(OUT, 'output'), { recursive: true, force: true });
  } else {
    console.log('  dembrandt failed (set BROWSER_CDP_ENDPOINT to a running Chromium). Using computed-style fallback only.');
  }
}

const home = pages[0] || {};
const site = {
  source: normalize(startUrl),
  harvestedAt: new Date().toISOString(),
  business: {
    name: biz.name || home.title?.split(/[|\-–]/).pop().trim() || host,
    description: biz.description || home.description,
    phones: [...new Map([biz.telephone, ...pages.flatMap((p) => p.phones)].filter(Boolean)
      .map((t) => [t.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), t])).values()],
    emails: [...new Set([biz.email, ...pages.flatMap((p) => p.emails)].filter(Boolean))],
    address: addr ? [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode].filter(Boolean).join(', ') : null,
    geo: biz.geo ? { lat: Number(biz.geo.latitude), lng: Number(biz.geo.longitude) } : null,
    // schema.org uses 00:00-00:00 for closed days on many site builders.
    hours: [].concat(biz.openingHoursSpecification || biz.openingHours || []).map((h) =>
      typeof h === 'string' ? h.replace(/00:00-00:00$/, 'closed') : h),
    rating: biz.aggregateRating || null,
    social,
    logo: home.logo ? { ...home.logo, file: srcToFile[home.logo.src] || null } : null,
  },
  design: {
    tokens,
    observed: home.styles || null,
  },
  navigation: [...new Map((home.navLinks || []).map((l) => [normalize(l.href), { text: l.text, href: l.href }])).values()]
    .filter((l) => sameSite(l.href)),
  pages: pages.map((p) => ({
    url: p.url,
    slug: p.slug,
    title: p.title,
    description: p.description,
    h1: p.h1,
    screenshot: `screenshots/${p.slug}.png`,
    sections: p.sections.map((s) => ({
      ...s,
      images: s.images.map((i) => ({ ...i, file: srcToFile[i.src] || null })),
    })),
    heroBackgrounds: p.backgroundImages.filter((b) => b.top < 1000).map((b) => ({ ...b, file: srcToFile[b.src] || null })),
  })),
  assets,
};

await fs.writeFile(path.join(OUT, 'site.json'), JSON.stringify(site, null, 2));
console.log(`\nDone: ${pages.length} pages, ${assets.length} images → ${path.relative(process.cwd(), OUT)}/site.json`);
