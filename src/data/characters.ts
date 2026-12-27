/**
 * Nero Sama — credits data model.
 *
 * Single source of truth for the constellation of people credited on
 * the site. Layout, motion, the energy graph, and orb tinting are all
 * data-driven from here — no per-character markup duplication.
 *
 * RELATIONSHIP STRUCTURE (source of truth, do not infer extra edges):
 *   Aqua  → Akuroi, Nozomi, Rio
 *   Akuroi → Shizuka, Shadow, Snow, Rio, Nozomi          (Akuroi is the hub)
 * Zah is `hidden` (kept recoverable, not rendered, and no longer linked
 * from Aqua). Joe Fadl and GetTheMoon were removed.
 * Each character's `connections` is populated symmetrically (both
 * directions of every edge) so the energy system fires the same way
 * regardless of which end of a link is hovered.
 *
 * `position` values follow the layout reference the user provided
 * (composition/spacing only — no artwork or styling copied from it).
 * `mobilePosition` is a single stacked column (x always 50) spaced by
 * `y`; the gaps are kept close to even (~11–12 apart) so no row sits
 * meaningfully tighter than its neighbors as the orb scale changes.
 *
 * NOTE on `displayScale`: presentation-layer normalization only — a
 * CSS transform that equalizes apparent head size across avatars whose
 * source crops fill different proportions of their canvas. Never
 * touches/crops/redraws the art.
 *
 * SIZE_SCALE: a single global multiplier applied on top of every
 * `baseSize` (and Nero's own core size) at render time, so the whole
 * cast can be nudged larger/smaller in one place without touching each
 * character's individual numbers.
 */
export const SIZE_SCALE = 1.1;

export type CharacterId =
  | 'akuroi'
  | 'rio'
  | 'aqua'
  | 'zah'
  | 'nozomi'
  | 'shadow'
  | 'snow'
  | 'shizuka';

export interface CharacterPosition {
  x: number;
  y: number;
}

export interface SocialLink {
  id: 'youtube' | 'twitch' | 'discord' | 'tiktok' | 'instagram';
  label: string;
  url: string;
}

export interface Character {
  id: CharacterId;
  name: string;
  role: string;
  avatar: string;
  position: CharacterPosition;
  mobilePosition: CharacterPosition;
  depth: number;
  baseSize: number;
  displayScale: number;
  connections: CharacterId[];
  motionSeed: number;
  accent: string;
  orbHue: number;
  /** Name halo colour. Defaults to a dark halo; a very dark accent needs a light one to stay readable. */
  halo?: string;
  /** Role badge colour when the accent is too dark to read on the water: a lighter tint, same badge design as everyone else. */
  tint?: string;
  /** Energy-dot colour when the accent is too dark to see travelling on the water (defaults to accent). */
  energy?: string;
  /** Only Aqua has this. */
  socials?: SocialLink[];
  /** Kept in the data (and recoverable) but not rendered in the scene. */
  hidden?: boolean;
}

const allCharacters: Character[] = [
  {
    id: 'aqua',
    name: 'Aqua',
    role: "Nero's Father",
    avatar: '/avatars/Aqua_Head.webp',
    position: { x: 28, y: 24 },
    mobilePosition: { x: 40, y: 26.2 },
    depth: 0,
    baseSize: 140,
    displayScale: 1.0,
    connections: ['akuroi', 'nozomi', 'rio'],
    motionSeed: 0.31,
    accent: '#ffc266',
    orbHue: 30,
    socials: [
      { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@aquahoshin' },
      { id: 'twitch', label: 'Twitch', url: 'https://www.twitch.tv/aquahoshiin' },
      { id: 'discord', label: 'Discord', url: 'https://discord.gg/UTEmgnDHHq' },
      { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@aquahoshini' },
      { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/aquahoshin' },
    ],
  },
  {
    id: 'akuroi',
    name: 'Akuroi',
    role: 'Developer',
    avatar: '/avatars/Akuroi_Head.webp',
    position: { x: 72, y: 22 },
    mobilePosition: { x: 68, y: 37 },
    depth: 0.02,
    baseSize: 140,
    displayScale: 1.0,
    connections: ['aqua', 'shizuka', 'shadow', 'snow', 'rio', 'nozomi'],
    motionSeed: 0.12,
    accent: '#c9a6ff',
    orbHue: 255,
  },
  {
    id: 'snow',
    name: 'Snow',
    role: 'Assistant',
    avatar: '/avatars/Snow_Head.webp',
    position: { x: 14, y: 58 },
    mobilePosition: { x: 32, y: 69.4 },
    depth: 0.18,
    baseSize: 124,
    displayScale: 1.1,
    connections: ['akuroi'],
    motionSeed: 0.42,
    accent: '#b28fff',
    orbHue: 270,
  },
  {
    id: 'shadow',
    name: 'Shadow',
    role: 'Assistant',
    avatar: '/avatars/Shadow_Head.webp',
    position: { x: 62, y: 79 },
    mobilePosition: { x: 68, y: 80.2 },
    depth: 0.15,
    baseSize: 126,
    displayScale: 1.14,
    connections: ['akuroi'],
    motionSeed: 0.74,
    accent: '#ff8fae',
    orbHue: 330,
  },
  {
    id: 'shizuka',
    name: 'Shizuka',
    role: 'Artist',
    avatar: '/avatars/Shizuka_Head.webp',
    position: { x: 86, y: 58 },
    mobilePosition: { x: 32, y: 91 },
    depth: 0.18,
    baseSize: 116,
    displayScale: 1.5,
    connections: ['akuroi'],
    motionSeed: 0.89,
    accent: '#dfe6ff',
    orbHue: 200,
  },
  {
    id: 'rio',
    name: 'Rio',
    role: 'Assistant',
    avatar: '/avatars/Rio_Head.webp',
    position: { x: 38, y: 79 },
    mobilePosition: { x: 68, y: 58.6 },
    depth: 0.16,
    baseSize: 124,
    displayScale: 1.0,
    connections: ['akuroi', 'aqua'],
    motionSeed: 0.23,
    accent: '#2B10D9',
    orbHue: 300,
    // #2B10D9 is ~1.6:1 against the deep water, so the accent stays exact and
    // gets help instead: a light name halo, a lighter role badge, a lighter energy dot.
    halo: 'rgba(210,220,255,0.5)',
    tint: '#7b9aff',
    energy: '#7b9aff',
  },
  {
    id: 'nozomi',
    name: 'Nozomi',
    role: 'Assistant',
    avatar: '/avatars/Nozomi_Head.webp',
    position: { x: 50, y: 56 },
    mobilePosition: { x: 32, y: 47.8 },
    depth: 0.24,
    baseSize: 118,
    displayScale: 1.12,
    connections: ['aqua', 'akuroi'],
    motionSeed: 0.66,
    accent: '#00DFBF',
    orbHue: 235,
  },
  {
    id: 'zah',
    name: 'Zah',
    role: 'Partner',
    avatar: '/avatars/Zah_Head.webp',
    position: { x: 84, y: 90 },
    mobilePosition: { x: 50, y: 51 },
    depth: 0.3,
    baseSize: 116,
    displayScale: 1.18,
    connections: ['aqua'],
    motionSeed: 0.57,
    accent: '#8fb8ff',
    orbHue: 195,
    hidden: true,
  },
];

/** Characters actually rendered in the scene (hidden ones excluded). */
export const characters: Character[] = allCharacters.filter((c) => !c.hidden);

/** Looks up any character, including hidden ones. */
export const getCharacter = (id: CharacterId): Character | undefined =>
  allCharacters.find((c) => c.id === id);

/** Resolve full connection pairs (deduped) for the energy system */
export const connectionPairs: [CharacterId, CharacterId][] = (() => {
  const seen = new Set<string>();
  const pairs: [CharacterId, CharacterId][] = [];
  for (const c of characters) {
    for (const target of c.connections) {
      const key = [c.id, target].sort().join('|');
      if (!seen.has(key)) {
        seen.add(key);
        pairs.push([c.id, target]);
      }
    }
  }
  return pairs;
})();
