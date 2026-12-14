// Every build has its own script name, so a different name on the server means a newer version.
export const scriptIn = (html: string) => /assets\/index[^"']*\.js/.exec(html)?.[0];

export async function newerVersion(): Promise<boolean> {
  try {
    const mine = scriptIn(document.documentElement.outerHTML);
    const res = await fetch(import.meta.env.BASE_URL, { cache: 'no-store' });
    const live = res.ok ? scriptIn(await res.text()) : undefined;
    return !!mine && !!live && mine !== live;
  } catch {
    return false; // offline
  }
}
