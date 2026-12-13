/**
 * Stable key for an exercise name: the same name gives the same key for everyone, which is how
 * one exercise is recognised across people. Names with non-Latin letters get a hash suffix,
 * otherwise they would all reduce to the same empty key.
 */
export function slug(name: string): string {
  const plain = name.trim().toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');
  const ascii = plain.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (ascii && !/[^\x00-\x7f]/.test(plain.replace(/[^\p{L}]/gu, ''))) return ascii;
  let h = 0x811c9dc5;
  for (const c of plain) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return `${ascii || 'exercise'}-${h.toString(36)}`;
}
