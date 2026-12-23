import { siteUrl } from "../session.ts";

export const LONGEST_WAIT_MS = 30_000;

export interface FetchedPage {
  /** Object URL. Whoever holds it must revoke it. */
  imageUrl: string;
  width: number;
  height: number;
}

export function glimpseAddress(ticket: string): string {
  return siteUrl(`/api/glimpse?ticket=${encodeURIComponent(ticket)}`);
}

// AbortSignal.any would be shorter, but Safari has it only from 17.4.
async function fetchImage(ticket: string, stop: AbortSignal): Promise<Blob> {
  const request = new AbortController();
  const abort = () => request.abort();
  const timer = setTimeout(abort, LONGEST_WAIT_MS);
  stop.addEventListener("abort", abort);
  try {
    const response = await fetch(glimpseAddress(ticket), {
      cache: "no-store",
      signal: request.signal,
    });
    if (!response.ok) throw new Error(`The page image answered ${response.status}`);
    return await response.blob();
  } finally {
    clearTimeout(timer);
    stop.removeEventListener("abort", abort);
  }
}

/** Fetches the page image, which the server hands out once per ticket, and decodes it. */
export async function fetchPage(ticket: string, stop: AbortSignal): Promise<FetchedPage> {
  const imageUrl = URL.createObjectURL(await fetchImage(ticket, stop));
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
