// Which part of the page a reviewer had on screen. No React, no Convex.

/** From top to bottom, as fractions of the page's height. */
export interface Stretch {
  top: number;
  bottom: number;
}

/** The part of the page inside the window, or null when none of it is. All in the same pixels. */
export function visibleStretch(
  page: { top: number; height: number },
  screen: { top: number; height: number },
): Stretch | null {
  if (page.height <= 0) return null;
  const top = Math.max(0, (screen.top - page.top) / page.height);
  const bottom = Math.min(1, (screen.top + screen.height - page.top) / page.height);
  return top < bottom ? { top, bottom } : null;
}

/** One stretch that covers both. */
export function joinStretches(one: Stretch | null, other: Stretch | null): Stretch | null {
  if (one === null || other === null) return one ?? other;
  return { top: Math.min(one.top, other.top), bottom: Math.max(one.bottom, other.bottom) };
}
