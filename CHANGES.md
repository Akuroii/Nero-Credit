# Nero Credit: character, jellyfish and motion/performance pass

Base: `main` @ `8dd1493` (PR #11 is **already merged**: `6b24a5f` is an ancestor of main. PR #12 untouched.)
Nothing deployed, nothing pushed. Apply: check out base, unzip over the project root, delete the paths in `DELETED_FILES.txt`, `npm ci`.

## 1. Rio (new Assistant)
- Name **Rio** is taken from the uploaded filename `Rio.png`. You gave no other name: confirm or tell me to change it (one string in `characters.ts`).
- `#2B10D9` is exact for the name fill. It measures about **1.6:1** on the water, so three controlled aids were added (all per-character fields: `halo`, `plate`, `energy`): a light name halo, a light role plate (accent text on pale, about 8.7:1) and a lighter energy-dot tint `#8f7dff` (only the travelling dot, since a dark-blue dot is invisible).
- Connected to Akuroi, symmetric (Akuroi now lists 5 links). Artwork untouched: centred crop of the supplied 4096px PNG, 640px WebP. `orbHue` 300 so its orb differs from Akuroi's.
- Layout: desktop assistants are an even arc (Snow, Shadow, Rio, Shizuka); mobile is a six-step stagger (canvas 1060 to 1200px).

## 2/3. Jellyfish
- `Jellyfish.tsx` (anatomy, stroke cycle, physics) + `JellyfishSwarm.tsx` (one canvas, one loop). 3 species (moon / sea-nettle / pelagia): different bell shapes, frilled oral arms, fringe, rope-physics tentacles with per-chain stiffness, damping and sway.
- Swimming follows Gemmell 2013, Gemmell 2018, Costello 2021: fast contraction, slow relaxation, variable pause, extra push from passive energy recapture, drag highest when the bell is open, turns by asymmetric margin contraction (skid). No waypoints. Headless sim: net acceleration in contraction (+30 px/s²) vs deceleration in relaxation (-18), stroke periods 1.7-6.5 s, 90-100 % on screen over 10 sim-minutes.
- Your GIF is an extra animal: lossless sprite sheet (97 KB to 42 KB, **verified pixel-identical** to all 7 frames), original 100 ms timing, thrust locked to its own contraction frames. Rendered on the same canvas, behind everything, so it cannot cover characters, names or controls.

## 4. Motion
- Character idle: non-repeating two-wave drift replaces the 4-keyframe CSS loop; hover eases the drift to 20 % instead of freezing it; staggered entrance.
- Aqua orbit: angle-driven (slow at the ends, quick across the middle, like a real tilted ring); eases to a stop on hover; no `offset-path` animation.
- Energy lines: draw-on, eased travel with per-link pace, gradient glow instead of an SVG blur filter per dot, live target positions.
- Left alone on purpose: Shoal/fish (already event-driven and stops when settled), NeroCore sound/behaviour.

## 5. Names
Manrope SemiBold 600, self-hosted variable WOFF2 (24 KB, latin, OFL included), preloaded, no remote request. Drawn in real px: **19 px desktop / 17 px mobile** for every name. Thin halo behind glyphs. Dynamo Shadow kept for Nero's arcs.

## 6. Performance (same harness before/after; headless Chromium, software GL)
| | before | after |
|---|---|---|
| Cold-load transfer (brotli) | 1,744 KB | **513 KB** (-71 %) |
| Images | 1,443 KB | 353 KB |
| JS raw / brotli | 1,272 / 273 KB | 389 / 107 KB |
| Startup CPU, 4x throttled phone, first 3 s (task / script / load event) | 4,386 / 3,834 / 4,499 ms | **1,817 / 1,112 / 1,544 ms** |
| Orb shading, desktop dpr1 (px per second) | 10.9 M (5 orbs, 60 fps) | 6.3 M (6 orbs, 30 fps) |
| Orb shading, phone dpr2.75 | 24.5 M | 9.8 M |
| Steady CPU desktop (task ms/s) | 101 | 43 |
| Steady CPU phone, 4x (task ms/s) | 83 | 69 |
| rAF script desktop / phone (ms/s) | 38.7 / 16.8 | 8.7 / 11.1 |
| Style recalc desktop (ms/s) | 18.1 | 6.6 |
| DOM nodes desktop / phone | 365 / 311 | 276 / 258 |

What did it: dropped three.js + react-three-fiber (same fragment shader in raw WebGL, one context per orb, 30 fps, `low-power`, no MSAA, dpr cap 1.25); avatars/portrait/cat to WebP (visually identical at 2x zoom); jellyfish DOM+SVG+CSS animations to one canvas; removed redundant blur/blend-mode layers (their gradients already fade out); shared ticker. `vercel.json`: `/assets/*` immutable cache.

**Not proven:** real-GPU fps (software GL is bound by CPU shading, so fps is not claimed), real-device thermals, perceived loudness of audio, three.js-vs-raw-WebGL pixel parity on a physical GPU (shader text is byte-identical; blending matched; checked by eye).

## Decisions for you
1. Removing `three` / `@react-three/fiber` / `@types/three` is the biggest single win but is a dependency change. It is isolated in `gradient-orb.tsx` (same API) if you want it reverted.
2. Existing avatars were converted PNG to WebP (originals remain in git history).
3. Rio's name (above); light halo/plate for Rio only.
4. Repo has no `.gitignore` on main: add one before `git add -A` (node_modules/dist were nearly staged).
