import { avatar as draw, BEARDS, HAIRC, SKIN, SKIN_NAMES, THEMES, WOMAN_HAIR } from './avatar-art.ts';

export { BEARDS, HAIRC, SKIN, SKIN_NAMES, WOMAN_HAIR };

/** The hair colours people pick from. Pink stays for the Wannabe Pro, who comes with it. */
export const HAIR_CHOICES = ['black', 'brown', 'auburn', 'blonde', 'gray'] as const satisfies readonly (keyof typeof HAIRC)[];

/** What someone chose. Hats, glasses and clothes come with the character. */
export interface Look { theme: string; who: 'w' | 'm'; skin: number; hairc: string; hair: string; beard: string }

type Character = { name: string; names?: { w: string; m: string }; line: string; w: Look; m: Look };
const ALL = THEMES as unknown as Record<string, Character>;

/** The 15 characters, in the order of the picker. */
export const CHARACTERS = Object.keys(ALL);
export const nameOf = (theme: string, who: 'w' | 'm') => ALL[theme]?.names?.[who] ?? ALL[theme]?.name ?? '';
export const lineOf = (theme: string) => ALL[theme]?.line ?? '';

export function preset(theme: string, who: 'w' | 'm', skin = 0): Look {
  const p = ALL[theme][who];
  return { theme, who, skin, hairc: p.hairc, hair: p.hair, beard: p.beard };
}

/** Before someone chooses: a character picked from their id, so it's always the same one. */
export function defaultLook(id: string): Look {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return preset(CHARACTERS[h % CHARACTERS.length], h % 2 ? 'w' : 'm', (h >>> 4) % SKIN.length);
}

/** A stored look, or null if it isn't one we can draw (an older or newer app, or a typo). */
export function readLook(raw: unknown): Look | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.theme !== 'string' || !ALL[r.theme] || (r.who !== 'w' && r.who !== 'm')) return null;
  const base = preset(r.theme, r.who, 0);
  const pick = <T extends object>(v: unknown, of: T, d: string) => (typeof v === 'string' && v in of ? v : d);
  return {
    ...base,
    skin: typeof r.skin === 'number' && SKIN[r.skin] ? r.skin : 0,
    hairc: pick(r.hairc, HAIRC, base.hairc),
    // Women choose a hairstyle; men have the character's own.
    hair: r.who === 'w' ? pick(r.hair, WOMAN_HAIR, base.hair) : base.hair,
    beard: r.who === 'm' ? pick(r.beard, BEARDS, base.beard) : 'none',
  };
}

/** The picture as SVG markup. */
export function svg(look: Look): string {
  const p = ALL[look.theme][look.who] as unknown as Record<string, string>;
  return draw({ ...p, ...look });
}
