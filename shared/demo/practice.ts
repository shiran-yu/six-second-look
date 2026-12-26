// What the made-up practice readers of a room write: the first sample answers of the example.

import { demoPages } from "./pages.ts";

const READERS = 5;

// The samples of this one name a single tested term between them.
const ownWords: Record<string, readonly string[]> = {
  "demo-3": [
    "waitress in a tea room",
    "Was a waitress, then ran a hotel bar",
    "Runs a place with a team of 26",
    "Hard-working and friendly. Waitress?",
    "The Lantern Yard Hotel",
  ],
};

/** One text for each practice reader. None when the page is not an example of ours. */
export function practiceWords(slug: string): readonly string[] {
  const samples = demoPages.find((page) => page.slug === slug)?.samples ?? [];
  return ownWords[slug] ?? samples.flatMap(({ remembered }) => remembered ?? []).slice(0, READERS);
}
