import { ConvexError } from "convex/values";

/** What a quick look can miss, in words of our own. The page is made up. */
export const missedFacts: Readonly<Record<string, string>> = {
  "demo-3": "She runs the whole restaurant, with a team of 26. That stands two thirds down the page.",
};

// Whoever wrote one of these has not missed the fact.
const tellingOfFact: Readonly<Record<string, RegExp>> = {
  "demo-3": /\b(26|general manager|whole restaurant)\b/i,
};

/** The fact of this page, unless the reader wrote it. */
export function missedFactOf(slug: string, written: readonly string[]): string | undefined {
  const isKnown = written.some((label) => tellingOfFact[slug]?.test(label));
  return isKnown ? undefined : missedFacts[slug];
}

const lastDemoName = "six-second-look:last-demo";

// The page that hides its best fact, two thirds down, says most quickly what a look can miss.
const FIRST_DEMO = "demo-3";

/** The demo after the one this browser saw last, so nobody gets the same page twice in a row. */
export function chooseDemo(demos: readonly { slug: string }[]): string {
  let lastSlug: string | null = null;
  try {
    lastSlug = window.localStorage.getItem(lastDemoName);
  } catch {
    // Storage is blocked: every look starts with the first demo.
  }
  const lastIndex = demos.findIndex((demo) => demo.slug === lastSlug);
  const firstIndex = Math.max(0, demos.findIndex((demo) => demo.slug === FIRST_DEMO));
  const next = demos[lastIndex === -1 ? firstIndex : (lastIndex + 1) % demos.length];
  if (next === undefined) throw new ConvexError("There is no demo resume to show right now.");
  try {
    window.localStorage.setItem(lastDemoName, next.slug);
  } catch {
    // Storage is blocked: the next look starts with the first demo again.
  }
  return next.slug;
}
