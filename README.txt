NERO CREDIT - CHANGED FILES (manual merge)
==========================================
NOT build-tested. NOT browser-tested. I had no repository and no browser.
Only AquaSocialLinks.tsx and CreditCharacter.tsx were type-checked, and only
against stub imports. gradient-orb.tsx was type-checked against real
three / @react-three/fiber types.

1) REPLACE these existing files (complete versions, same paths):
   src/components/character/AquaSocialLinks.tsx
   src/components/character/CreditCharacter.tsx
   src/components/ui/gradient-orb.tsx
   src/index.css   (original content + a bubble-pop block appended at the end)

2) ADD this new file:
   vercel.json   - security headers. If you already have a vercel.json,
                   MERGE the "headers" entry instead of overwriting.

3) DELETE manually (not in the ZIP, a ZIP cannot delete):
   src/components/shoal/ShoalBand.tsx   - unused; CreditsScene only imports ShoalSystem.
   src/components/shoal/ShoalIntro.tsx  - unused; calls an old engine API, breaks `tsc -b`.
   src/components/shoal/ShoalLab.tsx    - prototype-only switcher, unused.
   NOTES.txt, DELETE_THESE_FILES.txt    - leftover notes at repo root (if present).
   public/avatars/Moon_Head.png, public/avatars/Partner_Unnamed_Head.png
                                         - only if still present (listed by your earlier notes).
   Before deleting the three shoal files run:
     grep -r "ShoalBand\|ShoalIntro\|ShoalLab" src
   Nothing should reference them.

4) REVERT if the other agent's recovery patch is applied (not in the ZIP):
   vite.config.ts and package.json dev-server changes (--host, hardcoded
   sandbox host, permissive CORS). I saw these in the patch; verify with
   git diff. Also delete any RECOVERY_REPORT.md.

WHAT CHANGED
- Aqua's 5 social bubbles are now visible right after load (fan on her left),
  not hidden behind a click. Clicking Aqua bursts them; they regrow.
- Each bubble pops on click (swell, ring, droplets, ~1.5 s later regrows).
  The link is a normal target=_blank anchor: no preventDefault, no delay.
  Keyboard Enter works the same. Reduced motion = short fade only.
- Aqua no longer pauses repel/float state via the menu; repel is disabled
  for her so bubbles do not run from the cursor. Outside-click/Escape
  handlers were removed (bubbles never close).
- rel on social links is now "noopener noreferrer".
- GradientOrb stops rendering while off-screen; frame delta is clamped.
- vercel.json: nosniff, referrer policy, permissions policy, and a CSP in
  REPORT-ONLY mode.

MANUAL STEPS
- npm run build, then look at the site in a browser.
- Open DevTools console for CSP violation reports. When clean, rename
  "Content-Security-Policy-Report-Only" to "Content-Security-Policy".

UNVERIFIED / UNFINISHED
- Bubble placement: check no overlap with Aqua's name, role pill, and the
  Discord icon at ~900-1100px width and on mobile. Tap-target sizes.
- Pop timing and look.
- CSP is untested; it allows the visitor-counter host. VisitorCounter
  itself (public third-party counter anyone can inflate) is untouched.
- NOT done: intro replaying when the viewport crosses 900px, intro playing
  on every visit, per-character animation-frame loops, background polish,
  jellyfish tuning, Shoal changes.
