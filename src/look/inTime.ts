import { LONGEST_WAIT_MS } from "./fetchPage.ts";

/** Gives up after a while. Offline, a Convex call waits for the connection without an end. */
export async function inTime<Value>(answer: Promise<Value>): Promise<Value> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("The server did not answer")), LONGEST_WAIT_MS);
  });
  try {
    return await Promise.race([answer, tooLate]);
  } finally {
    clearTimeout(timer);
  }
}
