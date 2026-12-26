const keysForThisTab = new Map<string, string>();

export function randomKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function storedKey(name: string): string {
  const known = keysForThisTab.get(name);
  if (known !== undefined) return known;

  let key: string | null = null;
  try {
    key = window.localStorage.getItem(name);
  } catch {
    // Storage is blocked: the key lives for this tab only.
  }
  if (key === null || key === "") {
    key = randomKey();
    try {
      window.localStorage.setItem(name, key);
    } catch {
      // Storage is blocked: the key lives for this tab only.
    }
  }
  keysForThisTab.set(name, key);
  return key;
}

/** A random key for this browser, used only to limit misuse. */
export function guestKey(): string {
  return storedKey("six-second-look:guest");
}

/** Identifies this browser as a reviewer, so one person answers a page once. */
export function reviewerKey(): string {
  return storedKey("six-second-look:reviewer");
}

/** Absolute URL of an HTTP route such as "/api/glimpse?ticket=abc". */
export function siteUrl(path: string): string {
  if (!import.meta.env.DEV) return new URL(path, window.location.origin).href;

  // The dev server is not the Convex site, so HTTP routes live on another origin.
  const convexUrl = import.meta.env.VITE_CONVEX_URL;
  if (convexUrl === undefined) throw new Error("VITE_CONVEX_URL is not set");
  // A local deployment serves HTTP routes on another port, which only the second variable names.
  const httpUrl =
    import.meta.env.VITE_CONVEX_SITE_URL ?? convexUrl.replace(".convex.cloud", ".convex.site");
  return new URL(path, httpUrl).href;
}
