/**
 * Nero Sama — credits data model.
 *
 * Single source of truth for the constellation of people credited on
 * the site. Layout, motion, the energy graph, and orb tinting are all
 * data-driven from here — no per-character markup duplication.
 *
 * RELATIONSHIP STRUCTURE (source of truth, do not infer extra edges):
 *   Aqua  → Akuroi
 *   Akuroi → Shizuka, Shadow, Snow                       (Akuroi is the hub)
 * Zah and Nozomi are `hidden` (kept recoverable, not rendered, and no
 * longer linked from Aqua). Joe Fadl and GetTheMoon were removed.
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
  /** Optional per-character multiplier on the curved-name text size.
   *  Defaults to 1 when omitted — used sparingly for names that read
   *  a little small at their orb's given size. */
  nameFontScale?: number;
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
    avatar: '/avatars/Aqua_Head.png',
    position: { x: 35, y: 15.5 },
    mobilePosition: { x: 50, y: 33.7 },
    depth: 0,
    baseSize: 140,
    displayScale: 1.0,
    connections: ['akuroi'],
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
    avatar: '/avatars/Akuroi_Head.png',
    position: { x: 65, y: 12.5 },
    mobilePosition: { x: 50, y: 49 },
    depth: 0.02,
    baseSize: 140,
    displayScale: 1.0,
    connections: ['aqua', 'shizuka', 'shadow', 'snow'],
    motionSeed: 0.12,
    accent: '#c9a6ff',
    orbHue: 255,
  },
  {
    id: 'snow',
    name: 'Snow',
    role: 'Assistant',
    avatar: '/avatars/Snow_Head.png',
    position: { x: 15, y: 70 },
    mobilePosition: { x: 50, y: 62.6 },
    depth: 0.18,
    baseSize: 124,
    displayScale: 1.1,
    connections: ['akuroi'],
    motionSeed: 0.42,
    accent: '#b28fff',
    orbHue: 270,
    nameFontScale: 1.15,
  },
  {
    id: 'shadow',
    name: 'Shadow',
    role: 'Assistant',
    avatar: '/avatars/Shadow_Head.png',
    position: { x: 50, y: 67 },
    mobilePosition: { x: 50, y: 76.3 },
    depth: 0.15,
    baseSize: 126,
    displayScale: 1.14,
    connections: ['akuroi'],
    motionSeed: 0.74,
    accent: '#ff8fae',
    orbHue: 330,
    nameFontScale: 1.15,
  },
  {
    id: 'shizuka',
    name: 'Shizuka',
    role: 'Assistant',
    avatar: '/avatars/Shizuka_Head.png',
    position: { x: 79, y: 70 },
    mobilePosition: { x: 50, y: 90 },
    depth: 0.18,
    baseSize: 116,
    displayScale: 1.5,
    connections: ['akuroi'],
    motionSeed: 0.89,
    accent: '#dfe6ff',
    orbHue: 200,
    nameFontScale: 1.15,
  },
  {
    id: 'nozomi',
    name: 'Nozomi',
    role: 'Partner',
    avatar: '/avatars/Nozomi_Head.png',
    position: { x: 63, y: 66 },
    mobilePosition: { x: 50, y: 28 },
    depth: 0.24,
    baseSize: 118,
    displayScale: 1.12,
    connections: ['aqua'],
    motionSeed: 0.66,
    accent: '#00DFBF',
    orbHue: 235,
    nameFontScale: 1.15,
    hidden: true,
  },
  {
    id: 'zah',
    name: 'Zah',
    role: 'Partner',
    avatar: '/avatars/Zah_Head.png',
    position: { x: 84, y: 90 },
    mobilePosition: { x: 50, y: 51 },
    depth: 0.3,
    baseSize: 116,
    displayScale: 1.18,
    connections: ['aqua'],
    motionSeed: 0.57,
    accent: '#8fb8ff',
    orbHue: 195,
    nameFontScale: 1.15,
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
