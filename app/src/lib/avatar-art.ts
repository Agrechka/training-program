// @ts-nocheck: drawing code, SVG strings only. Typed entry points are in avatar.ts.
// Our own drawings: 15 characters, each as a woman and a man, in three skin tones.
export const SKIN = ['#f6d9c6', '#c98f66', '#86532f'];
export const SKIN_NAMES = ['Pale', 'Tan', 'Black'];
export const HAIRC = { black: '#2b2220', brown: '#4a2c18', auburn: '#a5512d', blonde: '#dfb55a', gray: '#b9b4ae', pink: '#e37fb0', green: '#4f9a5b' };
export const WOMAN_HAIR = { long: 'Long', bob: 'Bob', ponytail: 'Ponytail', braids: 'Braids' };
export const BEARDS = { none: 'None', mustache: 'Mustache', full: 'Full', huge: 'Huge' };

export const THEMES = {
  van:    { name: 'The Van Bum', line: 'Lives in the van, showers at the gym, permanently on a road trip.', bg: '#cfe1c4',
            w: { hair: 'long', hairc: 'blonde', hat: 'beanie', beard: 'none', glasses: 'none' }, m: { hair: 'messy', hairc: 'brown', hat: 'beanie', beard: 'full', glasses: 'none' } },
  weekend:{ name: 'The Weekend Warrior', line: 'Spends Monday to Friday checking the weather for Saturday.', bg: '#fbe6ad',
            w: { hair: 'bob', hairc: 'brown', hat: 'none', beard: 'none', glasses: 'none' }, m: { hair: 'short', hairc: 'black', hat: 'none', beard: 'none', glasses: 'none' } },
  comp:   { name: 'The Gym Rat', line: 'Warms up with a parkour run. Thinks real rock is \u2018too slabby\u2019.', bg: '#bfe2f6',
            w: { hair: 'ponytail', hairc: 'black', hat: 'headband', beard: 'none', glasses: 'none' }, m: { hair: 'short', hairc: 'blonde', hat: 'none', beard: 'none', glasses: 'none' } },
  bleau:  { name: 'The Bleau Purist', line: 'Doormat only, no crashpad. Resin, not chalk. Style counts more than the send.', bg: '#d4e8f2',
            w: { hair: 'long', hairc: 'auburn', hat: 'beret', beard: 'none', glasses: 'none' }, m: { hair: 'short', hairc: 'black', hat: 'beret', beard: 'mustache', glasses: 'none' } },
  pro:    { name: 'The Wannabe Pro', line: 'Sponsored by nobody (yet). Films every warm-up.', bg: '#ddd5f6',
            w: { hair: 'ponytail', hairc: 'pink', hat: 'sponsor', beard: 'none', glasses: 'none' }, m: { hair: 'short', hairc: 'brown', hat: 'sponsor', beard: 'none', glasses: 'none' } },
  elite:  { name: 'The Pro Climber', line: 'Red Bull cap on, holds leaf-blown. Still blames the conditions.', bg: '#bfdcf5',
            w: { hair: 'ponytail', hairc: 'black', hat: 'procap', beard: 'none', glasses: 'none' }, m: { hair: 'short', hairc: 'brown', hat: 'procap', beard: 'none', glasses: 'none' } },
  nerd:   { name: 'The Serial Trainer', line: 'Three years training for one boulder. Hasn’t tried it yet.', bg: '#d8e3ea',
            w: { hair: 'long', hairc: 'black', hat: 'none', beard: 'none', glasses: 'none' }, m: { hair: 'short', hairc: 'auburn', hat: 'none', beard: 'full', glasses: 'none' } },
  trad:   { name: 'The Mountaineer', line: 'Thinks bouldering is adorable. Does it with a helmet on.', bg: '#d4e4f1',
            w: { hair: 'long', hairc: 'brown', hat: 'helmet', beard: 'none', glasses: 'glacier' }, m: { hair: 'short', hairc: 'gray', hat: 'helmet', beard: 'huge', glasses: 'glacier' } },
  dog:    { name: 'The Crag Dog Parent', line: 'Counts the dog\u2019s scramble as a send. Logs it too.', bg: '#bfe0a6',
            w: { hair: 'ponytail', hairc: 'brown', hat: 'none', beard: 'none', glasses: 'none' }, m: { hair: 'short', hairc: 'blonde', hat: 'none', beard: 'full', glasses: 'none' } },
  parent: { name: 'The Parent Coach', line: 'Their kid will be world champion. Hangboard installed above the crib.', bg: '#e6dcf2',
            w: { hair: 'ponytail', hairc: 'brown', hat: 'none', beard: 'none', glasses: 'sun' }, m: { hair: 'short', hairc: 'gray', hat: 'cap', beard: 'mustache', glasses: 'none' } },
  partner:{ name: 'The Girlfriend / Boyfriend', names: { w: 'The Girlfriend', m: 'The Boyfriend' }, line: 'Moral support only. Blamed for not filming the send.', bg: '#d4efe0',
            w: { hair: 'bob', hairc: 'black', hat: 'none', beard: 'none', glasses: 'none' }, m: { hair: 'short', hairc: 'brown', hat: 'none', beard: 'full', glasses: 'none' } },
  eco:    { name: 'The Ecolo', line: 'Uses leaves as toilet paper, for the planet.', bg: '#eef0d2',
            w: { hair: 'braids', hairc: 'auburn', hat: 'bandana', beard: 'none', glasses: 'none' }, m: { hair: 'curly', hairc: 'brown', hat: 'bandana', beard: 'full', glasses: 'none' } },
  injured:{ name: 'The Injured One', line: 'Has more tape than skin. Says it\u2019s nothing.', bg: '#cdd9f3',
            w: { hair: 'ponytail', hairc: 'blonde', hat: 'none', beard: 'none', glasses: 'none' }, m: { hair: 'short', hairc: 'black', hat: 'none', beard: 'mustache', glasses: 'none' } },
  grade:  { name: 'The Grade Chaser', line: 'No video, no attempt. Sends it, says it\u2019s soft.', bg: '#c8b7f0',
            w: { hair: 'long', hairc: 'black', hat: 'none', beard: 'none', glasses: 'none' }, m: { hair: 'short', hairc: 'brown', hat: 'none', beard: 'none', glasses: 'none' } },
  gumby:  { name: 'The Gumby', line: '€1,500 of Patagonia and La Sportiva. Falls off the warm-up.', bg: '#cdeef0',
            w: { hair: 'braids', hairc: 'blonde', hat: 'none', beard: 'none', glasses: 'none' }, m: { hair: 'curly', hairc: 'brown', hat: 'none', beard: 'none', glasses: 'none' } },
};

// ---------------------------------------------------------------- drawing
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (c) => Math.max(0, Math.min(255, Math.round(c * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
let uid = 0;

function hairBack(s, c) {
  switch (s) {
    case 'long': return `<path d="M39 50 C37 28 83 28 81 50 L85 92 Q60 101 35 92 Z" fill="${c}"/>`;
    case 'messy': return `<path d="M39 50 C37 28 83 28 81 50 L84 82 L79 77 L77 86 L71 80 L67 88 L60 82 L53 88 L49 80 L43 86 L41 77 L36 82 Z" fill="${c}"/>`;
    case 'ponytail': return `<path d="M74 40 C96 42 98 74 86 84 C88 68 84 54 72 48 Z" fill="${c}"/>`;
    case 'bun': return `<circle cx="60" cy="28" r="9" fill="${c}"/>`;
    case 'bob': return `<path d="M38 48 C36 25 84 25 82 48 L83.5 69 Q82 73.5 76 72 L44 72 Q38 73.5 36.5 69 Z" fill="${c}"/>`;
    case 'braids': return `<path d="M39 50 C37 28 83 28 81 50 L82 64 L38 64 Z" fill="${c}"/>`;
    default: return '';
  }
}
function hairFront(s, c) {
  const cap = `<path d="M41 53 C38 33 50 29 60 29 C72 29 82 34 79 53 C77 45 73 41 66 40 C60 44 50 41 44 45 C42 47 41.5 50 41 53 Z" fill="${c}"/>`;
  switch (s) {
    case 'short': return cap;
    case 'long': case 'ponytail': case 'bun': case 'messy': case 'braids':
      return `<path d="M41 55 C37 32 52 28 61 29 C72 29 83 34 79 55 C78 45 72 39 63 38 C58 42 49 43 44 47 Z" fill="${c}"/>`;
    case 'bob': return `<path d="M40.5 54 C37 32 50 28 60 28 C70 28 83 32 79.5 54 C79 48 77.5 46 76 45.5 Q68 43.5 60 44.5 Q52 43.5 44 45.5 C42.5 46 41 48 40.5 54 Z" fill="${c}"/>`;
    case 'curly': return [[44,42,7],[50,35,7],[58,32,7],[66,33,7],[74,38,7],[78,46,5],[42,49,5]].map(([x,y,r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
    default: return `<ellipse cx="66" cy="40" rx="5" ry="2.5" fill="#fff" opacity=".35" transform="rotate(-20 66 40)"/>`;
  }
}
function braids(c) {
  const one = (x, k) => [62, 68.5, 75, 81.5, 88].map((y, i) =>
      `<ellipse cx="${x + (i % 2 ? k : 0)}" cy="${y}" rx="3.6" ry="4" fill="${c}" stroke="${shade(c, .72)}" stroke-width=".8"/>`).join('') +
    `<rect x="${x - 2.6}" y="92" width="5.2" height="2.6" rx="1.2" fill="#e5484d"/><path d="M${x - 2.4} 94.5 L${x} 100 L${x + 2.4} 94.5 Z" fill="${c}"/>`;
  return `<path d="M39 52 L44 52 L44 60 L39 60 Z" fill="${c}"/><path d="M81 52 L76 52 L76 60 L81 60 Z" fill="${c}"/>` + one(41.5, -0.6) + one(78.5, 0.6);
}
function beard(s, c) {
  const full = `M42 55 C42.5 68.5 50.5 75.5 60 75.5 C69.5 75.5 77.5 68.5 78 55 C76 62 71 67 60 67 C49 67 44 62 42 55 Z`;
  switch (s) {
    case 'full': return `<path d="${full}" fill="${c}"/>`;
    case 'huge': return `<path d="M41 54 C38 84 50 96 60 97 C70 96 82 84 79 54 C76 62 71 67 60 67 C49 67 44 62 41 54 Z" fill="${c}"/>`;
    default: return '';
  }
}
function mustache(s, c) {
  if (s === 'mustache') return `<path d="M50 63 Q55 57 60 61 Q65 57 70 63 Q64 64.5 60 63.2 Q56 64.5 50 63 Z" fill="${c}"/>`;
  if (s === 'full' || s === 'huge') return `<path d="M52 62.5 Q56 59 60 61.5 Q64 59 68 62.5 Q64 63.5 60 62.8 Q56 63.5 52 62.5 Z" fill="${shade(c, .8)}"/>`;
  return '';
}
// Hair that shows under a cap: sideburns and tufts over the ears.
function capHair(c) {
  return `<path d="M41 46 L48.5 46 C47 49 46.5 52 45.5 58 C43.5 57 41.8 54 41.2 51 Z" fill="${c}"/>
    <path d="M79 46 L71.5 46 C73 49 73.5 52 74.5 58 C76.5 57 78.2 54 78.8 51 Z" fill="${c}"/>`;
}
function capShape(crown, visor, seam) {
  return `<path d="M40.5 46 C39 21 81 21 79.5 46 Z" fill="${crown}"/>
    <path d="M60 26.5 L60 44" stroke="${seam}" stroke-width="1.1" fill="none" opacity=".6"/>
    <circle cx="60" cy="26.5" r="2.2" fill="${seam}"/>
    <path d="M39 45.5 Q60 41 81 45.5 Q82.5 48 80 49 Q70 47 60 51.5 Q50 47 40 49 Q37.5 48 39 45.5 Z" fill="${visor}"/>`;
}
function hat(h, c, theme, female) {
  const d = shade(c, .78);
  switch (h) {
    case 'beanie': return `<path d="M40 45 C39 21 81 21 80 45 Z" fill="${c}"/><rect x="38" y="38" width="44" height="9" rx="4.5" fill="${d}"/><circle cx="60" cy="20" r="5.5" fill="${d}"/>`;
    case 'cap': return capShape(c, d, d);
    case 'sponsor': return `<rect x="54" y="14" width="12" height="10" rx="2" fill="#333"/><circle cx="60" cy="19" r="3" fill="#7fb2ff"/>` + capShape('#fff', '#222', '#bbb') +
        `<rect x="46" y="35" width="9" height="5" rx="1.5" fill="#e63946"/><rect x="57" y="32" width="8" height="5" rx="1.5" fill="#2a9df4"/><circle cx="70" cy="38" r="3" fill="#ffb703"/>`;
    case 'procap': return capShape('#1b2a4a', '#14203a', '#0e1830') +
        `<circle cx="60" cy="37" r="5" fill="#ffcc00"/><path d="M48 37 L54 37 M66 37 L72 37" stroke="#d0283a" stroke-width="3" stroke-linecap="round"/>`;
    case 'beret': return `<ellipse cx="57" cy="34" rx="23" ry="8.5" transform="rotate(-12 57 34)" fill="#2b2b33"/><circle cx="55" cy="25" r="2.2" fill="#2b2b33"/>`;
    case 'bandana': return (female
        ? `<path d="M40.5 43 C42 34 78 34 79.5 43 L79.5 48.5 L40.5 48.5 Z" fill="${c}"/><circle cx="50" cy="40" r="1.2" fill="#fff"/><circle cx="60" cy="38" r="1.2" fill="#fff"/><circle cx="70" cy="40" r="1.2" fill="#fff"/><circle cx="55" cy="45" r="1.2" fill="#fff"/><circle cx="65" cy="45" r="1.2" fill="#fff"/>`
        : `<path d="M41 45 C41 29 79 29 79 45 L79 49 L41 49 Z" fill="${c}"/><circle cx="50" cy="38" r="1.3" fill="#fff"/><circle cx="62" cy="35" r="1.3" fill="#fff"/><circle cx="71" cy="41" r="1.3" fill="#fff"/>`) + `<path d="M78 46 L88 42 L86 50 Z M78 47 L87 54 L80 55 Z" fill="${d}"/>`;
    case 'helmet': return `<path d="M37 51 C36 20 84 20 83 51 L80 53 L40 53 Z" fill="${c}"/><path d="M48 30 L48 44 M60 27 L60 43 M72 30 L72 44" stroke="${d}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M41.5 52.5 C42.5 63 49 72.5 60 73.8 C71 72.5 77.5 63 78.5 52.5" stroke="#333" stroke-width="1.6" fill="none"/><rect x="65" y="70.3" width="4" height="3" rx=".8" fill="#555" transform="rotate(-28 67 71.8)"/>`;
    case 'headband': return `<rect x="40" y="41" width="40" height="7" rx="3.5" fill="${c}"/>`;
    default: return '';
  }
}
function glasses(g) {
  if (g === 'round') return `<g fill="rgba(255,255,255,.15)" stroke="#262626" stroke-width="1.6"><circle cx="52.5" cy="53" r="5.5"/><circle cx="67.5" cy="53" r="5.5"/><path d="M58 53 Q60 51 62 53" fill="none"/></g>`;
  if (g === 'glacier') return `<g fill="#1d2430" stroke="#6b4a2e" stroke-width="1.6"><circle cx="52.5" cy="53" r="5.5"/><circle cx="67.5" cy="53" r="5.5"/></g><path d="M46 50 L42 49 L42 57 L46 56 M74 50 L78 49 L78 57 L74 56" fill="#6b4a2e"/><path d="M58 53 Q60 51 62 53" stroke="#6b4a2e" stroke-width="1.6" fill="none"/><circle cx="50.5" cy="51" r="1.2" fill="#fff" opacity=".6"/><circle cx="65.5" cy="51" r="1.2" fill="#fff" opacity=".6"/>`;
  if (g === 'sun') return `<g fill="#1f2230"><rect x="45" y="48.5" width="13" height="9" rx="4"/><rect x="62" y="48.5" width="13" height="9" rx="4"/><rect x="57" y="51" width="6" height="1.8"/></g><path d="M47 50.5 L51 50.5" stroke="#fff" stroke-width="1.2" opacity=".6"/>`;
  return '';
}

// Clothes and props: what says who they are.
function outfit(t, female, skin, id, v) {
  const torso = female ? 'M25 121 C27 98 40 86 60 86 C80 86 93 98 95 121 Z' : 'M20 121 C22 96 36 84 60 84 C84 84 98 96 100 121 Z';
  const top = (c) => `<path d="${torso}" fill="${c}"/>`;
  // Lines drawn on clothes stay inside the body's outline.
  const inside = (svg) => `<clipPath id="k${id}"><path d="${torso}"/></clipPath><g clip-path="url(#k${id})">${svg}</g>`;
  const vneck = (c) => `<path d="M52 85 L60 94 L68 85" fill="${c}"/>`;
  switch (t) {
    case 'van': return { back: `<g transform="translate(2 62)"><rect x="0" y="6" width="38" height="20" rx="5" fill="#f1f1ee"/><rect x="0" y="6" width="38" height="7" rx="3" fill="#e3a447"/><rect x="25" y="13" width="10" height="7" rx="1.5" fill="#9ccbe8"/><circle cx="9" cy="27" r="4" fill="#333"/><circle cx="30" cy="27" r="4" fill="#333"/></g>`,
      body: top('#7a5a3d') + inside(`<path d="M10 100 Q60 92 110 100 M10 110 Q60 102 110 110" stroke="#5f442c" stroke-width="1.6" fill="none"/>`) + `<path d="M60 87 L60 121" stroke="#5f442c" stroke-width="1.5"/><rect x="68" y="98" width="13" height="6" rx="1" fill="#c9ccd2" transform="rotate(-14 74 101)"/>`, front: '' };
    case 'weekend': {
      const neck = `<path d="M51.5 79.5 Q60 83.5 68.5 79.5 L71 88 Q60 93 49 88 Z" fill="#2b2f37"/><path d="M52 81.5 Q60 85.5 68 81.5" stroke="#3a3f48" stroke-width="1" fill="none"/>`;
      const sat = `<g transform="translate(79 22)"><rect width="22" height="22" rx="5" fill="#fff" stroke="#ddd"/><rect width="22" height="8" rx="4" fill="#e5484d"/><rect y="4" width="22" height="4" fill="#e5484d"/><text x="11" y="18.5" text-anchor="middle" font-size="8" font-weight="700" font-family="sans-serif" fill="#222">SAT</text></g>`;
      const opt = { body: top('#202329') + neck, front: sat + `<path d="M39.5 53 C36 19 84 19 80.5 53" stroke="#333" stroke-width="2.2" fill="none"/><rect x="36.5" y="48.5" width="7" height="11" rx="3" fill="#333"/><rect x="76.5" y="48.5" width="7" height="11" rx="3" fill="#333"/><path d="M40 58 Q41 68 52 67" stroke="#333" stroke-width="1.6" fill="none"/><ellipse cx="53.5" cy="66.8" rx="2.4" ry="1.7" fill="#333"/>` + `<g transform="translate(64 92) rotate(-8)"><rect width="30" height="21" rx="2.5" fill="#c9ced6"/><rect x="1.5" y="1.5" width="27" height="18" rx="1.8" fill="#dfe3e8"/><circle cx="15" cy="10.5" r="2.4" fill="#b3b9c2"/></g><circle cx="68" cy="113" r="5" fill="${skin}"/>` };
      return { back: '', ...opt };
    }

    case 'comp': return { back: '', body: top(skin) + `<path d="M41 121 L43 89 Q60 101 77 89 L79 121 Z" fill="#ff7a3d"/><path d="M43 89 Q60 101 77 89" stroke="#e0612a" stroke-width="1.6" fill="none"/>`,
      front: `<path d="M39.5 53 C36 19 84 19 80.5 53" stroke="#222" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M40.5 50 C38 25 82 25 79.5 50" stroke="#e5484d" stroke-width="1" fill="none" opacity=".8"/>
        <rect x="35.5" y="47.5" width="8.5" height="14" rx="4" fill="#222"/><rect x="76" y="47.5" width="8.5" height="14" rx="4" fill="#222"/><rect x="37" y="50" width="3" height="9" rx="1.5" fill="#e5484d"/><rect x="80" y="50" width="3" height="9" rx="1.5" fill="#e5484d"/>` };
    case 'bleau': return {
      back: `<path d="M-6 120 C-8 60 4 30 26 28 C44 27 50 50 50 80 L50 120 Z" fill="#bfb8aa"/><path d="M-6 120 C-6 84 0 62 10 52 C4 72 4 100 8 120 Z" fill="#a8a092"/>
        <path d="M24 38 Q31 35 38 40 M28 104 Q36 100 44 106" stroke="#a8a092" stroke-width="2" fill="none" stroke-linecap="round"/>
        <g transform="translate(18 66) rotate(-90) scale(.85)"><path d="M-7 -2.2 L3 -2.2 L3 -6.5 L10.5 0 L3 6.5 L3 2.2 L-7 2.2 Z" fill="#1f6fe0"/></g>`,
      body: top(skin) + `<path d="${female ? 'M41 121 L43 93 Q46 87 49.5 86 Q54 97 60 97 Q66 97 70.5 86 Q74 87 77 93 L79 121 Z' : 'M38 121 L40 92 Q43 86 48 85 Q53 97 60 97 Q67 97 72 85 Q77 86 80 92 L82 121 Z'}" fill="#ff2fa0"/>
        <path d="M${female ? 49.5 : 48} 86 Q54 97 60 97 Q66 97 ${female ? 70.5 : 72} 86" stroke="#d81b82" stroke-width="1.6" fill="none"/>`,
      front: `<g transform="translate(73 120) rotate(-62)"><rect x="0" y="-5" width="52" height="10" rx="5" fill="#c98a3e"/><path d="M10 -3 L14 3 M20 -3 L24 3 M30 -3 L34 3 M40 -3 L44 3" stroke="#f5dca5" stroke-width="1.6" stroke-linecap="round"/></g>
        <circle cx="84" cy="100" r="5.5" fill="${skin}"/>` };
    case 'pro': return { back: '', body: top('#2b2b30') + `<text x="60" y="106" text-anchor="middle" font-size="6.6" font-weight="800" font-family="sans-serif" fill="#fff" letter-spacing=".3">SPONSOR</text><text x="60" y="114" text-anchor="middle" font-size="6.6" font-weight="800" font-family="sans-serif" fill="#ffcf33">ME</text>`, front: '' };
    case 'elite': return { back: `<path d="M64 -4 L124 -4 L124 72 C112 66 100 70 92 60 C86 50 92 30 80 22 C72 16 66 8 64 -4 Z" fill="#8e97a4"/><path d="M96 20 L104 28 M100 44 L108 40" stroke="#76808d" stroke-width="2"/>`,
      body: top('#1b2a4a') + `<rect x="30" y="100" width="11" height="6" rx="1.5" fill="#e5484d"/><circle cx="36" cy="113" r="3.5" fill="#ffcc00"/><rect x="76" y="97" width="12" height="6" rx="1.5" fill="#c0c6cf"/><rect x="80" y="108" width="10" height="5" rx="1.5" fill="#35b36b"/>
        ${inside(`<path d="M52 78 L57.5 103 L62.5 103 L56.5 78 Z M68 78 L62.5 103 L57.5 103 L63.5 78 Z" fill="#e5484d"/><path d="M54.2 78 L59.4 101 M65.8 78 L60.6 101" stroke="#fff" stroke-width="1" opacity=".7"/>`)}
        <circle cx="60" cy="108" r="7" fill="#e0a800"/><circle cx="60" cy="108" r="5.4" fill="#ffcc33"/><path d="M60 104.4 L61.1 106.7 L63.6 107 L61.8 108.7 L62.2 111.2 L60 110 L57.8 111.2 L58.2 108.7 L56.4 107 L58.9 106.7 Z" fill="#e0a800"/>`,
      front: `<circle cx="88" cy="100" r="5.5" fill="${skin}"/><g transform="translate(82 74)"><rect width="12" height="24" rx="2.5" fill="#2b4c8c"/><rect y="0" width="12" height="3" rx="1.2" fill="#c0c6cf"/><rect y="21" width="12" height="3" rx="1.2" fill="#c0c6cf"/><rect x="0" y="9" width="12" height="7" fill="#c0c6cf"/><circle cx="6" cy="12.5" r="2.6" fill="#ffcc00"/><path d="M1 12.5 L3.2 12.5 M8.8 12.5 L11 12.5" stroke="#d0283a" stroke-width="1.6"/></g>` };
    case 'nerd': return { back: `<rect x="16" y="10" width="88" height="15" rx="5" fill="#c99358"/><ellipse cx="32" cy="18" rx="7" ry="3" fill="#7a5530"/><ellipse cx="60" cy="18" rx="9" ry="3" fill="#7a5530"/><ellipse cx="88" cy="18" rx="7" ry="3" fill="#7a5530"/>`,
      body: top('#4f6d8f') + `<text x="56" y="108" text-anchor="middle" font-size="7.5" font-weight="800" font-family="sans-serif" fill="#fff">SENDS: 0</text>`,
      front: `<g transform="translate(82 74) rotate(8)">
          <rect width="25" height="32" rx="2.5" fill="#a8743f"/><rect x="2.5" y="4" width="20" height="26" rx="1" fill="#fff"/><rect x="8" y="-1.5" width="9" height="4.5" rx="1.2" fill="#9aa3ad"/>
          <path d="M5 14 L5 6.5 M5 14 L20 14" stroke="#9aa3ad" stroke-width=".8"/><path d="M6 12.5 L9.5 10.5 L13 11.5 L19 7" stroke="#e5484d" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="6.5" y="18" width="2" height="5" fill="#2f6fe0"/><rect x="10" y="16.5" width="2" height="6.5" fill="#2f6fe0"/><rect x="13.5" y="19" width="2" height="4" fill="#2f6fe0"/><rect x="17" y="15.5" width="2" height="7.5" fill="#2f6fe0"/>
          <path d="M5 25.5 L20 25.5 M5 28 L15 28" stroke="#c9ced6" stroke-width="1"/>
        </g><circle cx="86" cy="104" r="5.5" fill="${skin}"/>` };
    case 'trad': return { back: `<path d="M-4 84 L22 46 L36 62 L56 30 L80 64 L94 50 L124 86 L124 120 L-4 120 Z" fill="#9fb4c8"/><path d="M22 46 L15 56 L22 53 L28 56 Z M56 30 L47 44 L56 40 L64 45 Z M94 50 L88 58 L94 56 L100 59 Z" fill="#fff"/>`,
      body: top('#e2482f') + inside(`<path d="M10 100 Q60 92 110 100 M10 110 Q60 102 110 110" stroke="#b8341f" stroke-width="1.6" fill="none"/>`) + `<path d="M60 86 L60 121" stroke="#b8341f" stroke-width="1.6"/><path d="M50 76.5 Q60 80.5 70 76.5 L73 89 Q60 95 47 89 Z" fill="#c43b25"/><path d="M48.6 83 Q60 88 71.4 83" stroke="#a52f1c" stroke-width="1.2" fill="none"/><path d="M60 80.5 L60 94" stroke="#a52f1c" stroke-width="1.4"/>`,
      front: `<g transform="translate(89 61) rotate(-12)" stroke="#2a323c" stroke-width=".8" stroke-linejoin="round">
          <rect x="-1.8" y="0" width="3.6" height="48" rx="1" fill="#1f2a36"/><rect x="-2" y="30" width="4" height="14" rx="1" fill="#f2c230"/>
          <path d="M-1.8 48 L0 54 L1.8 48 Z" fill="#e6eaef"/>
          <g transform="scale(-1 1)"><path d="M-1 -2 Q-11 -2.5 -19 6 Q-11 1.5 -1 2.5 Z" fill="#e6eaef"/>
          <path d="M1 -2.2 L8 -2.6 L8.4 2.2 L1 2.2 Z" fill="#e6eaef"/></g><rect x="-2.7" y="-3.3" width="5.4" height="6.6" rx="1.2" fill="#c3cad2"/>
        </g><circle cx="96.5" cy="97" r="5" fill="${skin}"/>` };
    case 'dog': return { back: '', body: top('#34507a') + `<path d="M51.5 80.5 Q60 84.5 68.5 80.5 L71 88 Q60 93 49 88 Z" fill="#2a4266"/><path d="M60 86 L60 121" stroke="#2a4266" stroke-width="1.5"/>`,
      front: `<g transform="translate(-5 50) scale(1.3)">
          <path d="M6 6 Q0 24 9 27 Q12 13 14 8 Z" fill="#6d4426"/><path d="M34 6 Q40 24 31 27 Q28 13 26 8 Z" fill="#6d4426"/>
          <ellipse cx="20" cy="20" rx="15" ry="14" fill="#c08350"/><ellipse cx="20" cy="27" rx="8" ry="6.5" fill="#efdcbc"/>
          <circle cx="14" cy="17" r="2.1" fill="#222"/><circle cx="26" cy="17" r="2.1" fill="#222"/><circle cx="14.7" cy="16.3" r=".7" fill="#fff"/><circle cx="26.7" cy="16.3" r=".7" fill="#fff"/>
          <ellipse cx="20" cy="23.5" rx="3.2" ry="2.3" fill="#222"/><path d="M20 26 L20 29 M16.5 30 Q20 32.5 23.5 30" stroke="#222" stroke-width="1.1" fill="none"/><path d="M18 31 Q20 38 22 31" fill="#e56b7a"/>
          <path d="M7 33 Q20 41 33 33 L30 40 Q20 46 10 40 Z" fill="#e5484d"/><circle cx="14" cy="38" r=".9" fill="#fff"/><circle cx="20" cy="40" r=".9" fill="#fff"/><circle cx="26" cy="38" r=".9" fill="#fff"/>
        </g>` };
    case 'parent': return { back: '', body: top('#6c5fa8') + `<text x="60" y="104" text-anchor="middle" font-size="6.2" font-weight="800" font-family="sans-serif" fill="#fff">#1 CLIMBING</text><text x="60" y="112" text-anchor="middle" font-size="6.8" font-weight="800" font-family="sans-serif" fill="#ffd166">${female ? 'MOM' : 'DAD'}</text>
        <path d="M50 86 L58 97 M70 86 L62 97" stroke="#e5484d" stroke-width="1.4"/><rect x="57" y="96" width="7" height="4" rx="2" fill="#c0c4cc"/>`,
      front: `<g transform="translate(78 72) rotate(-18)"><path d="M0 6 L14 0 L14 18 L0 12 Z" fill="#e5484d"/><rect x="-5" y="5" width="6" height="8" rx="1.5" fill="#333"/><path d="M17 3 Q21 9 17 15 M21 0 Q27 9 21 18" stroke="#333" stroke-width="1.3" fill="none"/></g>
        <g transform="translate(4 84)"><path d="M2 40 C3 30 9 25 18 25 C27 25 33 30 34 40 Z" fill="#2a9df4"/><circle cx="18" cy="17" r="10" fill="${skin}"/><path d="M7 15 C7 3 29 3 29 15 Z" fill="#ffb703"/><circle cx="14.5" cy="18" r="1.3" fill="#222"/><circle cx="21.5" cy="18" r="1.3" fill="#222"/><path d="M15 22 Q18 20 21 22" stroke="#222" stroke-width="1.1" fill="none"/><path d="M13 13 L12 9 M18 12 L18 8 M23 13 L24 9" stroke="#fff" stroke-width=".8" opacity=".5"/></g>` };
    case 'partner': return { back: '', body: top('#b7a3e3') + `<path d="M50.5 78 Q60 82 69.5 78 L72 90 Q60 94.5 48 90 Z" fill="#a690dc"/><path d="M51.5 79.5 Q60 83.5 68.5 79.5" stroke="#8e76cc" stroke-width="1.2" fill="none"/><path d="M60 83 L60 121" stroke="#8e76cc" stroke-width="1.5"/><rect x="58.6" y="86" width="2.8" height="4.5" rx="1" fill="#e8e2f5"/>`,
      front: `<g transform="translate(79 84)"><path d="M1 4 L13 4 L11.5 22 L2.5 22 Z" fill="#fff"/><rect x="0" y="1" width="14" height="4" rx="1.5" fill="#6b4a3a"/><rect x="1.8" y="10" width="10.4" height="6" fill="#c98a5a"/></g>
        <path d="M83 81 Q81 77 84 74 M88 81 Q86 77 89 74" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".9"/><circle cx="84" cy="104" r="5.5" fill="${skin}"/>
        <g transform="translate(88 32) rotate(12)"><path d="M0 10 C-10 3 -12 -4 -7 -8 C-3.5 -10.5 0 -8 0 -5 C0 -8 3.5 -10.5 7 -8 C12 -4 10 3 0 10 Z" fill="#ef4f6d"/><ellipse cx="-5" cy="-4.5" rx="2.2" ry="1.4" fill="#fff" opacity=".45" transform="rotate(-35 -5 -4.5)"/></g>` };
    case 'eco': return { back: '', body: top('#8a9a5b') + inside([96, 104, 112].map((y) => `<path d="M0 ${y} Q15 ${y - 3} 30 ${y} T60 ${y} T90 ${y} T120 ${y}" stroke="#a3b26f" stroke-width="1.4" fill="none"/>`).join('')) + `
        <path d="M51 79 Q60 82.5 69 79 L71.5 89.5 Q60 94 48.5 89.5 Z" fill="#7a8a4d"/>${[52.5, 56, 60, 64, 67.5].map((x) => `<path d="M${x} ${x === 60 ? 82 : 81.3} L${x + (x - 60) * .18} ${x === 60 ? 92 : 91}" stroke="#68773f" stroke-width="1" />`).join('')}`,
      front: `<rect x="94" y="66" width="2.6" height="44" rx="1" fill="#9a6b3f"/><g transform="translate(82 50) rotate(6)"><rect width="27" height="19" rx="2" fill="#f4ecd6" stroke="#c9b892"/><text x="13.5" y="8.6" text-anchor="middle" font-size="5.6" font-weight="800" font-family="sans-serif" fill="#3f7a2e">NO</text><text x="13.5" y="15.4" text-anchor="middle" font-size="4.8" font-weight="800" font-family="sans-serif" fill="#3f7a2e">PLANET B</text></g>
        <circle cx="95.3" cy="98" r="5.5" fill="${skin}"/>
        <g transform="translate(14 92) rotate(-25)"><path d="M0 0 C6 -10 18 -10 22 0 C18 10 6 10 0 0 Z" fill="#5f9e3a"/><path d="M0 0 L22 0" stroke="#3f7a2e" stroke-width="1.2"/></g>` };
    case 'injured': {
      const T = '#fff', L = '#cfcac0';
      const hand = (cx, flip) => `<g transform="translate(${cx} 80) scale(${flip ? -1.35 : 1.35} 1.35)" stroke="${L}" stroke-width=".6">
          ${[[-4.8, -9], [-1.6, -11.5], [1.6, -11], [4.8, -8]].map(([x, y]) => `<rect x="${x - 1.6}" y="${y}" width="3.2" height="${-y + 4}" rx="1.6" fill="${skin}" stroke="${shade(skin, .75)}"/><rect x="${x - 1.7}" y="${y + 2.6}" width="3.4" height="${-y + 1.4}" rx=".5" fill="${T}"/><path d="M${x - 1.7} ${y + 5.2} L${x + 1.7} ${y + 5.2} M${x - 1.7} ${y + 7.8} L${x + 1.7} ${y + 7.8}"/>`).join('')}
          <g transform="rotate(-40 -6 8)"><rect x="-7.7" y="0" width="3.4" height="9" rx="1.7" fill="${skin}" stroke="${shade(skin, .75)}"/><rect x="-7.8" y="2.4" width="3.6" height="6.6" rx=".5" fill="${T}"/></g>
          <rect x="-6.5" y="0" width="13" height="12" rx="4.5" fill="${T}"/><path d="M-6 3 L6 9 M-6 9 L6 3"/>
          <rect x="-5.5" y="11" width="11" height="7" rx="1" fill="${T}"/><path d="M-5.5 13.3 L5.5 13.3 M-5.5 15.6 L5.5 15.6"/>
        </g>`;
      return { back: '', body: top('#6f7f95') + `<path d="M51.5 80.5 Q60 84.5 68.5 80.5 L71 88 Q60 93 49 88 Z" fill="#5c6a7e"/><path d="M52 82 Q60 86 68 82" stroke="#4d5a6c" stroke-width="1" fill="none"/>`,
        front: `<path d="M77 121 L82.5 104 L96 106 L93 121 Z M43 121 L37.5 104 L24 106 L27 121 Z" fill="#6f7f95"/>` + hand(89, false) + hand(31, true) +
          [[-35], [35]].map(([r]) => `<g transform="translate(66 43.5) rotate(${r})"><rect x="-6" y="-2.1" width="12" height="4.2" rx="2" fill="#fff" stroke="${L}" stroke-width=".6"/><rect x="-1.8" y="-2.1" width="3.6" height="4.2" fill="#efe9dc"/></g>`).join('') };
    }
    case 'grade': return { back: '', body: top('#3d3f4a') + `<path d="M51.5 80.5 Q60 84.5 68.5 80.5 L71 88 Q60 93 49 88 Z" fill="#2f313a"/><path d="M54 92 L53 106 M66 92 L67 106" stroke="#e8e8ee" stroke-width="1.5" stroke-linecap="round"/>`,
      front: `<g transform="translate(66 80) rotate(-8)"><rect width="32" height="20" rx="3.5" fill="#24252b"/><rect x="2.5" y="2.5" width="27" height="15" rx="1.5" fill="#cfd8e3"/><path d="M5 15 L11 9 L15 12 L21 6 L27 15 Z" fill="#9aa7b6"/><circle cx="16" cy="10" r="4.6" fill="#e5484d"/><path d="M14.6 7.6 L18.6 10 L14.6 12.4 Z" fill="#fff"/></g>
        <circle cx="93" cy="101" r="5.5" fill="${skin}"/><circle cx="70" cy="103" r="5" fill="${skin}"/>
        <g transform="translate(79 20)"><rect width="26" height="15" rx="7.5" fill="#fff" stroke="#ddd"/><text x="13" y="10.8" text-anchor="middle" font-size="8.5" font-weight="800" font-family="sans-serif" fill="#e5484d">8A</text></g>` };
    case 'gumby': return { back: '', body: top('#18a39a') + `<path d="M60 86 L60 121" stroke="#0f7a73" stroke-width="2"/><path d="M48 85 Q60 93 72 85 L70 82 Q60 88 50 82 Z" fill="#0f7a73"/>
        <path d="M30 104 Q60 100 90 104" stroke="#14928a" stroke-width="1.6" fill="none"/><rect x="66" y="94" width="10" height="7" rx="1.5" fill="#f4c430"/>
        <path d="M44 92 L36 104" stroke="#bbb" stroke-width="1"/><g transform="translate(29 103) rotate(18)"><path d="M0 2 L4 0 L16 0 L16 10 L4 10 L0 8 Z" fill="#fff" stroke="#ccc"/><circle cx="3.5" cy="5" r="1" fill="#ccc"/><text x="10" y="7.5" text-anchor="middle" font-size="5.5" font-weight="800" font-family="sans-serif" fill="#e5484d">$$$</text></g>`,
      front: '' };
  }
}

export function avatar(a) {
  const id = ++uid;
  const T = THEMES[a.theme];
  const skin = SKIN[a.skin];
  const hc = HAIRC[a.hairc];
  const female = a.who === 'w';
  const o = outfit(a.theme, female, skin, id, a.variant);
  const hatColor = { eco: '#5f8f3a', parent: '#e5484d', trad: '#3b7dd8', van: '#d9534f', comp: '#ffffff', dog: '#3b6fb6', trad: '#3b7dd8', weekend: '#5a7bd8', pro: '#fff', nerd: '#4f6d8f', gumby: '#ff9f43' }[a.theme] ?? '#d9534f';
  const ink = '#2a2020';
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${T.name}">
  <clipPath id="r${id}"><circle cx="60" cy="60" r="60"/></clipPath>
  <g clip-path="url(#r${id})">
    <rect width="120" height="120" fill="${T.bg}"/>
    ${o.back}
    ${hairBack(a.hair === 'bun' && !['none', 'headband', 'bandana', undefined].includes(a.hat) ? 'none' : a.hair, hc)}
    <rect x="53" y="64" width="14" height="26" rx="6" fill="${shade(skin, .9)}"/>
    ${o.body}
    ${a.hair === 'braids' ? braids(hc) : ''}
    <circle cx="42.5" cy="55" r="4.5" fill="${shade(skin, .93)}"/><circle cx="77.5" cy="55" r="4.5" fill="${shade(skin, .93)}"/>
    <ellipse cx="60" cy="54" rx="17.5" ry="19.5" fill="${skin}"/>
    <circle cx="49" cy="60" r="3.2" fill="#ff8a80" opacity=".28"/><circle cx="71" cy="60" r="3.2" fill="#ff8a80" opacity=".28"/>
    ${beard(a.beard, hc)}
    <circle cx="53" cy="53" r="2.1" fill="${ink}"/><circle cx="67" cy="53" r="2.1" fill="${ink}"/>
    ${female ? `<path d="M50.5 51.5 L49.3 50.4 M69.5 51.5 L70.7 50.4" stroke="${ink}" stroke-width="1"/>` : ''}
    <path d="M49.5 48.2 Q53 46.6 56 48 M64 48 Q67 46.6 70.5 48.2" stroke="${a.hair === 'bald' ? shade(skin, .6) : shade(hc, .9)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M60 55 Q58.6 58.4 60.6 58.8" stroke="${shade(skin, .72)}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    ${mustache(a.beard, hc)}
    ${a.theme === 'elite' ? `<path d="M54 62.5 Q60 64 66 62.5 Q65.5 70 60 70 Q54.5 70 54 62.5 Z" fill="#6b2129"/><path d="M54.3 62.7 Q60 64.2 65.7 62.7 L65.4 64.9 Q60 66.2 54.6 64.9 Z" fill="#fff"/><path d="M57 68.6 Q60 66.8 63 68.6 Q60 70.2 57 68.6 Z" fill="#e06c75"/>` : `<path d="M55 64 Q60 ${a.theme === 'comp' ? 65.5 : 68} 65 64" stroke="${female ? '#b4505a' : ink}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`}
    ${['cap', 'sponsor', 'procap'].includes(a.hat) ? (a.hair === 'bald' ? '' : capHair(hc)) : a.hat === 'helmet' || a.hat === 'beanie' || a.hat === 'beret' ? (a.hair === 'bald' ? '' : hairFront(a.hair === 'short' || a.hair === 'curly' ? 'short' : a.hair, hc)) : hairFront(a.hair, hc)}
    ${hat(a.hat, hatColor, a.theme, female)}
    ${glasses(a.glasses)}
    ${o.front}
  </g></svg>`;
}

