# Changes, December 2026

This section is the latest pass. The section below it is the earlier one and is partly out of date: the procedural jellyfish and Bubble Boom no longer exist (see "Replaced").

## Done
- **Name font:** character names use Alloy Ink (`public/fonts/AlloyInk-Regular.woff2`, preloaded in `index.html`), not Bubble Boom.
- **Nozomi:** shown again, role Assistant, linked to Aqua and Akuroi. Her avatar is now a 46 KB WebP.
- **Links:** Aqua lists Akuroi, Nozomi and Rio. Rio also links to Aqua.
- **Roles:** Shizuka is Artist.
- **Layout:** desktop has Nozomi in the middle under Nero, Rio on the left and Shadow on the right of the bottom row. Mobile is a seven-step stagger (canvas 1345 px).
- **Rio's colours:** the name halo is translucent. The role badge now has the same design as everyone else's, in a lighter tint (`tint`, `#9788fc`) because `#2B10D9` is too dark to read there. The name fill stays exactly `#2B10D9`.
- **Jellyfish:** one electric jellyfish (`ElectricJelly.tsx`) wanders the screen. When the cursor comes within about 3.9 bell radii it chases and zaps; it gives up past about 5 radii. A tap does the same for 1.3 s. Speed is the `cruise` constant.
- **GIF jellyfish:** back as `SpriteJellies.tsx`. Pixel-art ones wander; the blue/green ones swim straight up their own lane and re-enter from the bottom. Desktop shows 2 of each, mobile 2 of each. The tables at the top of the file set size, opacity and start point.
- **Page meta:** description, theme colour, dark colour scheme and basic share tags in `index.html`. The favicon went from 72 KB to 6 KB.

## Replaced
- `Jellyfish.tsx` and `JellyfishSwarm.tsx` (three procedural medusae plus the sprites on one canvas) are deleted. Their sprite sheets stay in `public/creatures/`.

## Not checked
- Nothing was run on a real phone or a real GPU. Frame rates and the feel of the chase are untested outside a headless browser.
- The page description is a guess from the on-page text. Edit it if the project is described differently.

# Nero Credit: character, jellyfish and motion/performance pass

Base: `main` @ `8dd1493` (PR #11 is **already merged**: `6b24a5f` is an ancestor of main. PR #12 untouched.)
Nothing deployed, nothing pushed. Apply: check out base, unzip over the project root, delete the paths in `DELETED_FILES.txt`, `npm ci`.

## 1. Rio (new Assistant)
- Name **Rio** is taken from the uploaded filename `Rio.png`. You gave no other name: confirm or tell me to change it (one string in `characters.ts`).
- `#2B10D9` is exact for the name fill. It measures about **1.6:1** on the water, so three controlled aids were added (all per-character fields: `halo`, `tint` (first written as `plate`), `energy`): a light name halo, a light role plate (accent text on pale, about 8.7:1) and a lighter energy-dot tint `#8f7dff` (only the travelling dot, since a dark-blue dot is invisible).
- Connected to Akuroi, symmetric (Akuroi now lists 5 links). Artwork untouched: centred crop of the supplied 4096px PNG, 640px WebP. `orbHue` 300 so its orb differs from Akuroi's.
- Layout: desktop assistants are an even arc (Snow, Shadow, Rio, Shizuka); mobile is a six-step stagger (canvas 1060 to 1200px).

## 2/3. Jellyfish
- `Jellyfish.tsx` (anatomy, stroke cycle, physics) + `JellyfishSwarm.tsx` (one canvas, one loop). 3 species (moon / sea-nettle / pelagia): different bell shapes, frilled oral arms, fringe, rope-physics tentacles with per-chain stiffness, damping and sway.
- Swimming follows Gemmell 2013, Gemmell 2018, Costello 2021: fast contraction, slow relaxation, variable pause, extra push from passive energy recapture, drag highest when the bell is open, turns by asymmetric margin contraction (skid). No waypoints. Headless sim: net acceleration in contraction (+30 px/s²) vs deceleration in relaxation (-18), stroke periods 1.7-6.5 s, 90-100 % on screen over 10 sim-minutes.
- Your pixel GIF is an extra animal: lossless sprite sheet (97 KB to 42 KB, **verified pixel-identical** to all 7 frames), original 100 ms timing, thrust locked to its own contraction frames. **Now 4 instances** (desktop widths 58/72/84/96 px, opacity .42/.58/.68/.82, depth-sorted; mobile 40/50/58/72 px).
- Second GIF (`795175-jellyfishjam.gif`, blue-to-green colour-cycling): **2 instances** (desktop 88 px at .72, 64 px at .55; mobile 64/48 px) from a 35-frame sheet using the GIF's own per-frame timing. 342 KB to 118 KB (lossy WebP q92, alpha lossless, zero alpha mismatches). 847 stray near-white matte pixels in the tentacle zone (the art never exceeds channel-min 109; the specks exceed 160) were removed; nothing else was edited.
- All 9 creatures (3 procedural + 4 + 2) share one canvas, one loop and one two-pass clear/draw. Sprites use the existing pixel-jelly physics unchanged. Everything stays behind characters, names and controls.

## 4. Motion
- Character idle: non-repeating two-wave drift replaces the 4-keyframe CSS loop; hover eases the drift to 20 % instead of freezing it; staggered entrance.
- Aqua orbit: angle-driven (slow at the ends, quick across the middle, like a real tilted ring); eases to a stop on hover; no `offset-path` animation.
- Energy lines: draw-on, eased travel with per-link pace, gradient glow instead of an SVG blur filter per dot, live target positions.
- Left alone on purpose: Shoal/fish (already event-driven and stops when settled), NeroCore sound/behaviour.

## 5. Names
**Bubble Boom Regular**, self-hosted as a 27 KB Latin-subset WOFF2, preloaded, no remote request. Compared against Alloy Ink in the real scene at 19/17 px: Alloy Ink is caps-only (renders "Aqua" as "AQUA"), runs wide on the arcs and crowds at 17 px; Bubble Boom keeps each name's casing, is narrower (3.09 vs 3.47 em for "Shizuka" than the previous Manrope) with a near-identical x-height (0.561 vs 0.54), and echoes the bubble identity. Same 19 px desktop / 17 px mobile, thin halo kept, weight 400 (the only weight shipped, so the browser never fakes a bold). Manrope and the unused Alloy Ink are not in the project. Dynamo Shadow stays for the Nero wordmark. There are no other visible headings (the `h1` is screen-reader-only). **Licence: neither font file embeds licence text; confirm the web-embedding rights before shipping.**

## 5b. Intro
The full intro plays on every page load and refresh. `introPolicy.ts` (localStorage timestamp, 7-day rule, `?intro`) is deleted; nothing is stored. The engine is created once per mount, so re-renders and breakpoint changes never restart it. Reduced motion still skips the intro (unchanged accessibility behaviour). The engine's unused `intro:false` quick path is left untouched.

## 6. Performance (same harness before/after; headless Chromium, software GL)
| | before | after |
|---|---|---|
| Cold-load transfer (brotli) | 1,744 KB | **639 KB** (-63 %) |
| Images | 1,443 KB | 472 KB |
| JS raw / brotli | 1,272 / 273 KB | 389 / 107 KB |
| Startup CPU, 4x throttled phone, first 3 s (task / script / load event) | 4,386 / 3,834 / 4,499 ms | **1,817 / 1,112 / 1,544 ms** |
| Orb shading, desktop dpr1 (px per second) | 10.9 M (5 orbs, 60 fps) | 6.3 M (6 orbs, 30 fps) |
| Orb shading, phone dpr2.75 | 24.5 M | 9.8 M |
| Steady CPU desktop (task ms/s) | 101 | 45 |
| Steady CPU phone, 4x (task ms/s) | 83 | 69 |
| rAF script desktop / phone (ms/s) | 38.7 / 16.8 | 9.8 / 11.1 |
| Style recalc desktop (ms/s) | 18.1 | 6.1 |
| DOM nodes desktop / phone | 365 / 311 | 276 / 258 |

What did it: dropped three.js + react-three-fiber (same fragment shader in raw WebGL, one context per orb, 30 fps, `low-power`, no MSAA, dpr cap 1.25); avatars/portrait/cat to WebP (visually identical at 2x zoom); jellyfish DOM+SVG+CSS animations to one canvas; removed redundant blur/blend-mode layers (their gradients already fade out); shared ticker. `vercel.json`: `/assets/*` immutable cache.

Desktop figures were re-measured after the sprite/font/intro changes; the phone and startup rows are from the earlier state and were not re-run.

**Not proven:** real-GPU fps (software GL is bound by CPU shading, so fps is not claimed), real-device thermals, perceived loudness of audio, three.js-vs-raw-WebGL pixel parity on a physical GPU (shader text is byte-identical; blending matched; checked by eye).

## Decisions for you
1. Removing `three` / `@react-three/fiber` / `@types/three` is the biggest single win but is a dependency change. It is isolated in `gradient-orb.tsx` (same API) if you want it reverted.
2. Existing avatars were converted PNG to WebP (originals remain in git history).
3. Rio's name (above); light halo/plate for Rio only.
4. Repo has no `.gitignore` on main: add one before `git add -A` (node_modules/dist were nearly staged).
