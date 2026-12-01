# url-to-3d

Turn a simple, old-style website into a 3D, scroll-animated site.

The pipeline has four stages. Each one writes a file the next stage reads:

1. **Harvest** (done): crawl the site and save its text, images, business details and design tokens to `out/<domain>/site.json`.
2. **Storyboard** (done): Claude maps each section of `site.json` to a 3D scene type and camera move, then writes `storyboard.json`.
3. **Generate** (done): a Next.js + React Three Fiber + GSAP ScrollTrigger + Lenis template is filled in from the storyboard.
4. **Ship** (next): mobile fallback, Lighthouse checks, deploy to Vercel. (Scroll-through video export comes later.)

## Harvest

```bash
npm install
npx playwright install chromium
npm run harvest -- https://example.com --max-pages 15
```

Options:

- `--max-pages N`: how many same-site pages to crawl (default 15).
- `--out DIR`: where to write results (default `out`).
- `--no-tokens`: skip the dembrandt design-token step.

If dembrandt can't find a browser, start Chromium with `--remote-debugging-port=9222` and set `BROWSER_CDP_ENDPOINT=http://localhost:9222`.

### Output: `out/<domain>/`

| Path | What it holds |
| --- | --- |
| `site.json` | Business facts (name, phone, address, map coordinates, hours, socials, logo), navigation, and every page split into sections in reading order with their text and images |
| `assets/` | Every image, deduplicated by content hash |
| `screenshots/` | Full-page desktop screenshot of each page, plus `home-mobile.png` |
| `tokens/` | dembrandt output: DTCG tokens (`dembrandt.json`), Tailwind v4 theme (`theme.css`) |

The page text is kept exactly as written. Get the business owner's permission before you publish anything built from their photos and copy.

## Storyboard

In Claude Code, ask: *"Storyboard out/example.com"*. The `storyboard` skill (`.claude/skills/storyboard/SKILL.md`) reads `site.json`, picks scenes from the fixed library in `storyboard/scenes.json`, and writes `out/<domain>/storyboard.json`. Then check it:

```bash
node storyboard/validate.mjs out/example.com/storyboard.json
```

The validator fails if a scene uses an unknown type, camera move or scroll length, misses required content, points to a missing image, or shows any text that isn't word for word from the original site. New wording must be marked `"derived": true` and is listed for review. It also writes `storyboard.md`, a one-page summary to approve.

Scene types: `hero-photo-depth`, `hero-object`, `text-reveal`, `service-ring`, `portrait-spotlight`, `photo-gallery-depth`, `steps-path`, `logo-wall`, `trust-badges`, `location-map`, `cta-finale`.

## Generate

```bash
node generate/generate.mjs out/example.com          # validates the storyboard, then writes sites/example.com
cd sites/example.com && npm install && npm run build
npx serve@14.2.4 out                                # preview at http://localhost:3000
```

`template/` is a Next.js 16 app (static export) with React Three Fiber, drei, GSAP ScrollTrigger and Lenis:

- `components/Experience.jsx`: one fixed WebGL canvas behind the page. Each storyboard scene is a tall `<section>`; ScrollTrigger writes its progress (0 to 1) for the 3D stage and as the CSS variable `--p` for the text layer.
- `components/scenes/`: one 3D stage per scene type. `components/Overlays.jsx`: the matching HTML text, kept as real text for search engines and screen readers.
- `app/[...slug]/page.jsx`: inner pages rendered as clean articles from `site.json`.
- Phones get a wider camera and fewer particles; browsers without WebGL or with reduced motion get the photos behind the same text.
- Fonts are self-hosted from Fontsource; colours come from the storyboard theme. No API keys or map tiles needed.

Harvest results in `out/` are git-ignored, since they contain another business's photos and copy.
