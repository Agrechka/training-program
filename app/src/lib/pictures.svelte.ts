import { me, supabase } from './data.svelte.ts';
import { defaultLook, readLook, type Look } from './avatar.ts';

export const PHOTOS = 'profile-photos';

/** mantra: what they wrote under their picture; null shows the character's line. */
/** chosen: they picked a character or a photo themselves (not the random one they started with). */
export interface Picture { look: Look; photo: string | null; mantra: string | null; chosen?: boolean }

/** Pictures by person, filled in as screens ask for them. */
export const pictures = $state<Record<string, Picture>>({});

export const pictureOf = (id: string): Picture => pictures[id] ?? { look: defaultLook(id), photo: null, mantra: null };

/** Loads the pictures of these people: one query, and one for the photos. A photo shows only to who can see the profile. */
export async function loadPictures(ids: string[]) {
  const want = [...new Set(ids)].filter((id) => !pictures[id]);
  if (!want.length) return;
  const { data } = await supabase.rpc('pictures', { ids: want });
  const rows = (data ?? []) as { id: string; avatar: unknown; photo_path: string | null; mantra: string | null }[];
  const paths = rows.flatMap((r) => r.photo_path ?? []);
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from(PHOTOS).createSignedUrls(paths, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  for (const r of rows) {
    pictures[r.id] = { look: readLook(r.avatar) ?? defaultLook(r.id), photo: (r.photo_path && urls.get(r.photo_path)) || null, mantra: r.mantra, chosen: !!r.avatar || !!r.photo_path };
  }
}

/** Spaces trimmed, empty means none. */
export const cleanMantra = (m: string) => m.replace(/\s+/g, ' ').trim().slice(0, 100) || null;

/** A character in place of any photo, and the mantra. */
export async function saveLook(look: Look, mantra: string) {
  const id = await me();
  const m = cleanMantra(mantra);
  const { error } = await supabase.from('profiles').update({ avatar: look, photo_path: null, mantra: m }).eq('id', id);
  if (error) throw error;
  await removePhotos(id);
  pictures[id] = { look, photo: null, mantra: m, chosen: true };
}

/** Only the mantra: for someone keeping their photo. */
export async function saveMantra(mantra: string) {
  const id = await me();
  const m = cleanMantra(mantra);
  const { error } = await supabase.from('profiles').update({ mantra: m }).eq('id', id);
  if (error) throw error;
  if (pictures[id]) pictures[id].mantra = m;
}

/** A square JPEG of 320 px, cut from the middle. Re-encoding also drops location data. */
async function square(file: Blob): Promise<Blob> {
  let bmp: ImageBitmap;
  try {
    bmp = await Promise.race([createImageBitmap(file), new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]);
  } catch {
    throw new Error('This image can’t be read. Try a JPEG or PNG.');
  }
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(320, side);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error('This image can’t be read. Try a JPEG or PNG.'))), 'image/jpeg', 0.85));
}

/** A new name each time, so phones don't keep showing the old photo. */
export async function savePhoto(file: Blob) {
  const id = await me();
  const image = await square(file);
  const path = `${id}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(PHOTOS).upload(path, image, { contentType: 'image/jpeg' });
  if (error) throw error;
  const { error: e } = await supabase.from('profiles').update({ photo_path: path }).eq('id', id);
  if (e) {
    await supabase.storage.from(PHOTOS).remove([path]);
    throw e;
  }
  await removePhotos(id, path);
  pictures[id] = { look: pictures[id]?.look ?? defaultLook(id), photo: URL.createObjectURL(image), mantra: pictures[id]?.mantra ?? null, chosen: true };
}

/** Best effort: a leftover file is harmless, and "Delete my account" removes it anyway. */
async function removePhotos(id: string, keep?: string) {
  const { data } = await supabase.storage.from(PHOTOS).list(id, { limit: 20 });
  const old = (data ?? []).map((f) => `${id}/${f.name}`).filter((p) => p !== keep);
  if (old.length) await supabase.storage.from(PHOTOS).remove(old);
}

/** My own, fresh from the database. */
export async function myPicture(): Promise<Picture> {
  const id = await me();
  delete pictures[id];
  await loadPictures([id]);
  return pictureOf(id);
}
