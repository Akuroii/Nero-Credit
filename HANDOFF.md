# Nero Credit — Handoff Checkpoint

**Read this whole file before doing anything.** The ZIP is a *delta*, not the repo. Do not restart the audit; resume at "Next action".

## Base
- Repo: https://github.com/Akuroii/Nero-Credit — base commit **8f4e661a192464b42e122f2d2b9671a791021313** (`main`, "Delete DELETE_THESE_FILES.txt", 2026-12-09). Confirmed equal to `origin/main` when this checkpoint was taken.
- Work was done in a **local clone**, branch `improve-round`, HEAD = base commit (**0 commits**, nothing pushed). All changes are uncommitted (some staged). No stash, no renames. Nothing deployed.
- Apply: check out the base commit, extract the ZIP over the project root, then delete the paths in `DELETED_FILES.txt`. Verify `git status` matches the list below before trusting it.

## Files (vs base)
Modified (9): `src/components/character/AquaSocialLinks.tsx` (rewritten), `CreditCharacter.tsx`, `CurvedName.tsx`, `src/components/scene/CreditsScene.tsx`, `src/components/shoal/ShoalSystem.tsx`, `shoalConfig.ts`, `shoalEngine.ts`, `src/data/characters.ts`, `src/index.css`.
Added (4): `.gitignore`, `public/audio/bubble-pop.mp3` (user's upload, unmodified), `src/components/shoal/introPolicy.ts`, `src/hooks/useBubblePopSound.ts`.
Deleted (8): see `DELETED_FILES.txt` (each proven unreferenced before deletion).
`package.json`, lockfile, `vercel.json`, `vite.config.ts`, visitor counter: untouched.

## Implemented (what changed)
- **Aqua orbit**: 5 bubbles always visible, CSS `offset-path` tilted ellipse (no per-frame JS), depth via second keyframe track (far half smaller/dimmer/behind orb/inert; near half in front). Pauses on hover/focus; focused bubble comes forward. Aqua button `z-index:1`. Aqua's click does nothing. Reduced motion = static arc, no pop visuals, sound still plays.
- **Per-bubble lifecycle** enter→idle→pop(400ms)→hidden(1.4–1.8s)→regrow(650ms)→idle; real `<a target=_blank rel="noopener noreferrer">`, never `preventDefault` except repeat activation while popping/hidden. Click + middle-click (auxclick) both pop.
- **Sound**: Web Audio, gain 0.6, ±6% rate; bytes prefetched at idle, AudioContext created/decoded on first `pointerup`/`keydown` only. Only bubble activation plays it.
- **Shoal**: Skip button removed (Escape kept); `waitForClickSeconds` 9→4; `introPolicy.ts` (localStorage key `nero-credit:intro-at`, written when a full intro STARTS; <7 days → quick arrival; `?intro` forces full; storage errors safe); engine now reads `mobile` at runtime, new `setMobile()` + phase-aware `relayout()`, `intro:false` quick mode; engine no longer recreated on breakpoint change; `assign()` guards empty target list; faint light shaft in the band.
- **Names**: dark halo (stroke+paintOrder) on `CurvedName` — cause of "names covered by fish" was low contrast, NOT z-order (names are above fish: z 82 vs 25).
- **Mobile layout**: Aqua y 37.5→33.3, Akuroi 50→48, Snow 61.4, Shadow 75.1, Shizuka 88.7; canvas height 1140→1060.
- **Cleanup**: 8 files deleted, `.gitignore` added.
- Orbit final values (authored for 140px orb, ×orbSize/140=1.1): desktop rx112 ry32 tilt16°; mobile rx104 ry30 tilt −18° (right end rises, away from Akuroi). Deliberately NOT the proposed "170×50, 20°": 170px across would put 44–62px bubbles on top of the 154px orb.

## Tested (real headless Chromium, production build, software WebGL)
- `npm run build` OK; `oxlint src` 0/0. (No test suite exists.)
- Orbit visible at load (1366). Aqua click: no phase change, no sound, no tab.
- Pop on a near bubble: only that bubble changes; lifecycle observed pop 0.04s / hidden 0.43s / regrow 1.55s / idle 2.21s (wall, one run); link opened in new tab; 3 rapid clicks → 1 sound, 1 tab; keyboard Enter then Enter again while hidden → 1 sound, 1 tab; middle-click → 1 sound, 1 tab. No AudioContext before first gesture, no sound at load. Decoded buffer ≈0.084s.
- Reduced motion: orbit static, intro settled/no dim, click → 1 sound, bubble stays, tab opens.
- Orbit scrubbed over full period at 1366/901/820/390/360 (1024 earlier config): never overlaps Aqua name (≥30px), role badge (≥8px), Discord icon; ≥25px from viewport edges; no horizontal overflow. Only contact: ≤1px circle tangency of dim far-side bubbles with Nero subtitle (901) / Akuroi name (360).
- Full first-visit intro: vortex→formed (sim 3.65s)→migrate (sim 7.66s, i.e. 4.0s auto-advance)→settled; no Skip control at any poll; 1 timestamp write; no errors.
- Policy (first 6s): first visit=full; 6.9 days=quick (no dim, no write); 7.1 days=full; `?intro`=full; corrupt/future timestamp=full; storage throwing=full, no errors; reduced motion=no dim/settled. Escape during vortex → migrate.
- Console: no errors in any run (ignoring sandbox DNS failure of the visitor-counter host).

## Implemented but NOT fully tested / inspected only / not started
- **NOT tested**: resize across 900px in each phase (vortex, formed, swirl, held). Only a resize at `formed` (and a tiny viewport) was run: no error, but it did not prove phase preservation (phase may simply have advanced). 
- **NOT tested**: click on formed text → `SENSE AQUA` after the engine changes; reload-mid-intro (my reload test was INVALID: an earlier case had already written the timestamp, so load 1 was already "quick"; need a fresh browser context).
- **NOT reviewed visually** (files exist in `/mnt/user-data/outputs/audit/`, may not persist): `a-energy-desktop.png` (orbit vs energy lines), `a-tablet.png`, `s-settled-desktop.png` (band light shaft), `names-snow-after.png` (name halo), pop animation frames. Only `a-load-desktop.png` and `a-mobile.png` were looked at (mobile viewed BEFORE the last tilt/Akuroi tweaks).
- **Not observed**: jellyfish motion (code untouched; a sampling script failed on a regex — use `translate3d\(([-\d.]+)px,\s*([-\d.]+)px`), real-device touch, perceived loudness (can't listen), `offset-distance` animation cost (main-thread in Chrome), idle prefetch (timer did not fire inside 2.5s under load; decode-on-gesture path works).
- Not started: any jellyfish tuning (none requested without evidence).

## Known issues / decisions needing the user
1. One unexplained page error (`Cannot read properties of undefined (reading 'x')`, formed phase) occurred ONCE while two browsers competed for CPU; not reproducible in 3 tries. A guard was added in `assign()`; root cause is inferred, not confirmed.
2. Aqua's idle repel is now **permanently off** (`repelPaused: hasSocials`) — otherwise her group drifts away from the pointer aiming at a bubble. Needs user OK (other characters unchanged).
3. Names now have a thin dark halo (all characters). Needs user OK.
4. Near-side bubble minimum ≈40px (44px bubble × 0.9 scale) — slightly under the 44px touch guideline; far-side bubbles are inert by design.
5. Orbit values differ from the proposed 170×50/20° (reason above).
6. Stale comment in `src/components/nero/NeroCore.tsx` still mentions `CharacterBubble` (untouched on purpose).
7. `.gitignore` does not untrack anything already tracked.

## Next action (resume here)
1. Extract ZIP onto base `8f4e661`, `npm ci`, `npm run build`, `npx oxlint src`.
2. Run the **resize-in-each-phase test**: `?intro`, resize 1366→390 during vortex, formed, swirl (click letters to trigger), held; assert phases only move forward, `localStorage` write count stays 1, no errors. Then the valid reload test (fresh context) and the NERO SAMA→SENSE AQUA click.
3. View the unreviewed screenshots; fix only real problems.
4. Observe jellyfish for a short run; tune only on evidence.
5. Rebuild, lint, produce the final changes-only ZIP (+ CHANGES.md/README) as originally specified.

## Test-harness notes (environment may not persist)
Playwright's browser download is blocked; use `puppeteer-core` + `@sparticuz/chromium` (npm) with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`, `headless:'shell'`. Serve `dist/` with `python3 -m http.server 4173 -d dist` **started in the same command as the test** (background servers die between calls). Never `pkill -f chromium` (kills your own shell). Software GL is slow (3–15 fps): measure engine time with an rAF accumulator of `min(dt,0.12)`, not wall time. Scrub orbit with `document.getAnimations()` (`soOrbit`/`soDepth`, set `currentTime`). Run one browser at a time.
