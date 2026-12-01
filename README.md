# url-to-3d

Turn a simple, old-style website into a 3D, scroll-animated site.

The pipeline has four stages. Each one writes a file the next stage reads:

1. **Harvest** (done): crawl the site and save its text, images, business details and design tokens to `out/<domain>/site.json`.
2. **Storyboard** (next): Claude maps each section of `site.json` to a 3D scene type and camera move, then writes `storyboard.json`.
3. **Generate**: a Next.js + React Three Fiber + GSAP ScrollTrigger + Lenis template is filled in from the storyboard.
4. **Ship**: mobile fallback, Lighthouse checks, deploy to Vercel. (Scroll-through video export comes later.)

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

Harvest results in `out/` are git-ignored, since they contain another business's photos and copy.
