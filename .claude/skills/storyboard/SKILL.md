---
name: storyboard
description: Turn a harvested site (out/<domain>/site.json) into a 3D scroll storyboard (storyboard.json) using only the scene types in storyboard/scenes.json. Use after the harvest step and before generating the site.
---

# Storyboard a harvested site

You are the creative director. Read what the harvest found and decide how the new site tells the
business's story as one continuous 3D scroll experience. You pick scenes from a fixed library; the
generator already knows how to build each one well, so your job is selection, order, pacing and
content mapping, never new code.

## Inputs

- `out/<domain>/site.json`: business facts, navigation, pages split into sections, assets.
- `out/<domain>/tokens/`: dembrandt design tokens (`DESIGN.md` is the readable one).
- `out/<domain>/screenshots/`: look at `home.png` before you start so you know the current look.
- `storyboard/scenes.json`: the only scene types, camera moves, scroll lengths and params allowed.

Open a few of the images in `assets/` that you plan to use. File names are hashes; alt text is often
empty, so look before you place a photo.

## Rules

1. **Home page = the scroll experience.** 6 to 10 scenes, 10 to 20 screens of scrolling in total.
   Start with a `hero-*` scene and end with `cta-finale`.
2. **One idea per scene.** Merge thin sections; split a section only when it holds two ideas.
3. **Copy is sacred.** Every visible string in `content` must be copied exactly from `site.json`
   (headings, paragraphs, list items, button labels). Shorten by choosing which sentences to show,
   never by rewording. If a scene truly needs new words (a button label the old site never had), write
   it as `{ "text": "...", "derived": true, "note": "why" }` so it is flagged for the owner's review.
   Keep derived lines to a handful.
4. **Real assets only.** Images come from `assets/` by path. Never invent people, numbers, ratings or
   awards. Anything not in `site.json` does not exist.
5. **Pace it.** Alternate heavy 3D scenes (service-ring, steps-path, location-map) with lighter ones
   (text-reveal, trust-badges) so the page breathes and stays fast on phones.
6. **Theme from tokens.** Copy colours and fonts from the dembrandt tokens into `theme`. Pick a mood
   that fits the business (a dentist is calm and clean, a gym is loud, a bakery is warm).
7. **Inner pages** (services, team, FAQ) stay readable article pages. List each in `pages` with
   `template: "article"` and a hero image if the page has one. Do not turn them into scroll films.
8. **Explain each choice** in one sentence in `why`. The owner reads `storyboard.md` to approve it.

## Output: `out/<domain>/storyboard.json`

```json
{
  "version": 1,
  "site": "site.json",
  "theme": {
    "mood": "calm, clinical-clean, warm",
    "colors": { "primary": "#54C2B5", "background": "#F9F9F9", "text": "#121212", "accent": "#07727D" },
    "fonts": { "heading": "Cormorant Garamond", "body": "Nunito" },
    "motion": "gentle"
  },
  "nav": [{ "label": "OUR SERVICES", "href": "/our-services" }],
  "scenes": [
    {
      "id": "hero",
      "type": "hero-photo-depth",
      "source": ["home#Broomfield's Home for Trusted Dental Care"],
      "camera": { "move": "dolly-in" },
      "scrollLength": 2,
      "params": { "depthStrength": 0.5, "overlay": 0.45, "particles": "dust" },
      "content": {
        "heading": "Broomfield's Home for Trusted Dental Care",
        "image": "assets/9972acfed5dc.webp",
        "ctas": [{ "label": "Schedule with Us", "href": "/make-appointment" }]
      },
      "why": "The real storefront photo makes a grounded, local opening."
    }
  ],
  "pages": [{ "slug": "our-services/crowns", "template": "article", "heroImage": null, "source": "our-services-crowns" }]
}
```

`source` entries are `<page slug>#<section heading>` so every scene traces back to the old site.
`motion` is `gentle`, `standard` or `bold`; it scales camera speeds and particle counts.

## Check it

```bash
node storyboard/validate.mjs out/<domain>/storyboard.json
```

Fix every ERROR and re-run until it passes. Read the warnings and the "new wording" list, and keep
them only if you can defend them. The validator also writes `out/<domain>/storyboard.md`, a table
of scenes to show the owner.
