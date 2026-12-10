# Independent Creative & Engineering Improvement Pass — Phase 1 Inspection

## 1. Current State (Branch: `arena/7424b15b-nero-credit`)
- **Preview Server**: Live at `https://5173-ifrbr1fda49or1rt8i59a.e2b.app` (PID 14186).
- **Recovery**: Complete (`RECOVERY_REPORT.md`).
- **Active Components**: `ShoalBand.tsx`, `ShoalIntro.tsx`, `ShoalSystem.tsx` (Baseline), `ShoalEngine.ts` (API).
- **Obsolete Component**: `ShoalLab.tsx` (Prototype switcher, unlinked in `CreditsScene.tsx`).

## 2. Source Code Inspection Results

### A. Scene Root (`src/components/scene/CreditsScene.tsx`)
- **Composition**: `AtmosphericBackground` (Tidewater column, light shafts, caustics, kelp, jellyfish) + `EnergyField` + `DiscordLink` + `VisitorCounter` + Character Composition + `ShoalSystem`.
- **Canvas Height**: Desktop (640px), Mobile (1140px).
- **Accessibility**: SR-only title/description; `reducedMotion` support integrated.

### B. Background & Atmosphere (`src/components/scene/AtmosphericBackground.tsx`)
- **Elements**: Gradient water column, radial glow fields (cyan/teal/violet), light shafts, tiled caustics, kelp silhouettes, marine snow, rising glass bubbles.
- **Performance**: Uses `useMemo` for bubble/snow generation; `reducedMotion` disables all animations.
- **Key Insight**: Rising bubbles are already present but are background/ambient (glass-like, rising from bottom).

### C. Jellyfish (`src/components/scene/JellyfishSwarm.tsx` & `Jellyfish.tsx`)
- **Logic**: Shared loop, waypoint routes (rise/sideways/diagonal), avoidance of `[data-jf-avoid]` (characters/Aqua menu), pointer nudge.
- **Visuals**: SVG bell, oral arms, 10 fine tentacles; CSS sway animations; blur/tint/opacity per spec.
- **Performance**: `requestAnimationFrame`, passive listeners, `reducedMotion` support.

### D. Character Composition (`src/components/character/`)
- **`CreditCharacter.tsx`**: Main interaction wrapper. Handles hover/focus/touch, energy registration, and Aqua's social menu state (`closed` -> `open` -> `burst`).
- **`CharacterOrb.tsx`**: Gradient shader glow (`GradientOrb`), avatar mask, glass rim.
- **`AquaSocialLinks.tsx`**: Glass-bubble menu (currently `orbit` variant). Anchored at orb center. Opens on click, bursts on second click.
- **Data Model (`src/data/characters.ts`)**: Defines 5 rendered characters (Aqua, Akuroi, Snow, Shadow, Shizuka) and 2 hidden (Nozomi, Zah). Aqua has 5 socials.

### E. Shoal Architecture (`src/components/shoal/`)
- **`ShoalEngine.ts`**: Core engine API (`ShoalOptions`, `ShoalHandle`, `Phase`). Manages fish sprites, text mask targeting, pointer interaction, and CPU efficiency (settled/offscreen pausing).
- **`ShoalBand.tsx` & `ShoalIntro.tsx`**: Fixed wrappers matching `ShoalOptions`.
- **`ShoalSystem.tsx`**: Existing baseline integration in `CreditsScene`.
- **`ShoalLab.tsx`**: Obsolete prototype switcher (identified for removal).

## 3. Creative Review & New Tasks Assessment

### Background/Atmosphere
- **Immersion**: Strong water column and caustics.
- **Improvement Opportunity**: The rising bubbles in `AtmosphericBackground` are ambient. The **New Aqua Social Links Idea** requires *immediate visibility on load* and *soap bubble pop* interaction specifically for the social links, distinct from the background bubbles.

### Character Composition
- **Balance**: Characters spaced by `position`/`mobilePosition`. Aqua is at (28, 24) desktop / (40, 37.5) mobile.
- **Energy**: `EnergyProvider` connects characters via `connectionPairs`.
- **Aqua Social Links**: Currently uses `orbit` variant (circular ring). The user requests **immediate visibility** (currently hidden until click) and **soap bubble pop** interaction (deformation, sparkle, sound, link preservation, keyboard/reduced motion).

### Shoal Architecture
- **Efficiency**: `ShoalEngine` already pauses when `settled` and `document.hidden`.
- **Integration**: `CreditsScene` uses `ShoalSystem`. `ShoalBand`/`ShoalIntro` are available for replacement if the creative review favors the new intro/persistent flow over the baseline system.

### Jellyfish
- **Movement**: Complex waypoint logic, avoidance of characters (via `data-jf-avoid`).
- **Performance**: Good (passive listeners, RAF).

### Unrequested Improvements
- **Security**: `AquaSocialLinks` uses `href`, `target="_blank"`, `rel="noreferrer"`. URLs in `characters.ts` are hardcoded. (Safe).
- **Performance**: `ShoalEngine` DPR limits (5.5e6 pixels cap). `AtmosphericBackground` uses CSS animations.
- **Code Quality**: `ShoalLab.tsx` is unused; can be removed. `CreditsScene` composition is clean.

## 4. Immediate Next Step: Aqua Social Links "Soap Bubble Pop" Plan
- **Visibility**: Change `AquaSocialLinks` to be visible on load (state `open` or custom `visible` state) instead of `closed`.
- **Interaction**:
  - **Deformation**: CSS/SVG morphing on click/hover (pop effect).
  - **Sparkle/Droplets**: Particle burst (CSS or lightweight canvas) on pop.
  - **Sound**: Trigger `useNeroSound` (hook exists) on pop.
  - **Link Preservation**: Links remain functional during/after pop (transition to `burst` state then `closed` or `visible` again).
  - **Keyboard/Reduced Motion**: Support `Escape`/`Tab` and disable deformation if `reducedMotion`.
- **Removal**: Delete `ShoalLab.tsx` and ensure no references exist (confirmed none in `CreditsScene`).

## 5. Verification Plan
- Test Desktop (1440px), Tablet (768px), Mobile (390px).
- TS/Lint check.
- Screenshots comparison.

---
*Generated by Agent on branch `arena/7424b15b-nero-credit`*
