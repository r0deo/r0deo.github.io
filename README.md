# Ali Izzaldin, a portfolio

A 3D Arabian Nights world in six chapters. Scrolling moves one camera through it, and the
visitor's pointer is the lamp that lights it.

Live at https://r0deo.github.io/

## Run it

```bash
npm install
npm run dev
```

`npm run build` writes the finished site to `dist/`. It is plain static files with relative
paths, so any static host works.

## Publish it

Every push to `main` builds the site and puts it on GitHub Pages (`.github/workflows/pages.yml`).
Keep Settings, Pages, Source on GitHub Actions: with "Deploy from a branch", GitHub would also
publish the unbuilt files over the finished site.

## Change the words

| What | Where |
| --- | --- |
| Every chapter, project, job and link, and the short version | `index.html` |
| Skill constellations, strengths, hidden-lantern notes | `src/data.js` |
| Email address used by the contact form | `src/ui/letter.js` and the links in `index.html` |
| Product screenshots shown in the treasury (1600 × 1000) | `src/shots/` |
| Your name in the sky, and in Arabic in the corner and the finale | `src/world/sets/city.js`, `index.html`, `src/ui/lanterns.js` |

`og.jpg` in `public/` is the picture shown when the link is shared. If the site
moves to another address, change it in `og:url`, `og:image` and `canonical` in `index.html`.

## How it is put together

- `src/main.js` maps scroll to one number, `t` (chapter index plus progress inside it). Everything reads `t`.
- `src/world/World.js` owns the renderer and the frame loop. `src/world/quality.js` picks the sharpest picture the device can keep up with.
- `src/world/sets/*.js` are the six scenes. Each has `camera(p)` and `update(p)`, plus its palette and hidden lanterns.
- `src/world/glsl.js` holds the shared shader pieces: the star pattern, noise and lattice moonlight.
- Hidden lanterns are the `secrets` lists in `src/world/sets/`. `tall` is a second hiding place for upright screens. Their messages are `NOTES` in `src/data.js`.
- `src/ui/` is the text timing, the lantern hunt, the product screens and the contact form. `src/audio.js` synthesises the desert wind, which is the only sound.
- `dev.html` previews a single scene while developing: `/dev.html?set=vault`. It is not part of the build.

All models, patterns and sounds are made in code. The stills in `src/stills/` are renders of the same world, and `src/shots/` holds screenshots of the live products.

## Built in for everyone

- Reduced motion: the camera holds still pictures and cuts between them.
- No WebGL or no JavaScript: the same story as a readable page over the stills.
- Keyboard: every control is reachable, and holding Enter wakes the city.
- "Read the short version" opens the whole CV as plain text at any time.
