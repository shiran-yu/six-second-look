import { ConvexError } from "convex/values";

/** The server's own sentence when it sent one, otherwise the fallback. */
export function problemSentence(error: unknown, fallback: string): string {
  return error instanceof ConvexError && typeof error.data === "string" ? error.data : fallback;
}
