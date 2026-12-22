import { siteUrl } from "../session.ts";

const LONGEST_WAIT_MS = 30_000;

export interface FetchedPage {
  /** Object URL. Whoever holds it must revoke it. */
  imageUrl: string;
  width: number;
  height: number;
}

/** Fetches the page image, which the server hands out once per ticket, and decodes it. */
export async function fetchPage(ticket: string, stop: AbortSignal): Promise<FetchedPage> {
  const response = await fetch(siteUrl(`/api/glimpse?ticket=${encodeURIComponent(ticket)}`), {
    cache: "no-store",
    signal: AbortSignal.any([stop, AbortSignal.timeout(LONGEST_WAIT_MS)]),
  });
  if (!response.ok) throw new Error(`The page image answered ${response.status}`);

  const imageUrl = URL.createObjectURL(await response.blob());
  try {
    const image = new Image();
    image.src = imageUrl;
    await image.decode();
    return { imageUrl, width: image.naturalWidth, height: image.naturalHeight };
  } catch (error) {
    URL.revokeObjectURL(imageUrl);
    throw error;
  }
}
