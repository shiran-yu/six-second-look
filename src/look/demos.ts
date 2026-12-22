import { ConvexError } from "convex/values";

const lastDemoName = "six-second-look:last-demo";

/** The demo after the one this browser saw last, so nobody gets the same page twice in a row. */
export function chooseDemo(demos: readonly { slug: string }[]): string {
  let lastSlug: string | null = null;
  try {
    lastSlug = window.localStorage.getItem(lastDemoName);
  } catch {
    // Storage is blocked: every look starts with the first demo.
  }
  const lastIndex = demos.findIndex((demo) => demo.slug === lastSlug);
  const next = demos[(lastIndex + 1) % demos.length];
  if (next === undefined) throw new ConvexError("There is no demo resume to show right now.");
  try {
    window.localStorage.setItem(lastDemoName, next.slug);
  } catch {
    // Storage is blocked: the next look starts with the first demo again.
  }
  return next.slug;
}
