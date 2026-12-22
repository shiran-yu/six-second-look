// Remembers the ticket of a look, so a reload goes on to the questions instead of a second look.

export interface LookMemory {
  read: () => string | null;
  write: (ticket: string) => void;
}

/** A demo is tied to the history entry: reload and Back return to it, the start link does not. */
export const historyMemory: LookMemory = {
  read: () => {
    const saved: unknown = window.history.state;
    if (typeof saved !== "object" || saved === null || !("ticket" in saved)) return null;
    return typeof saved.ticket === "string" ? saved.ticket : null;
  },
  write: (ticket) => window.history.replaceState({ ticket }, ""),
};

/** A friend's page is tied to its link: opening the link again returns to the same look. */
export function linkMemory(slug: string): LookMemory {
  const name = `six-second-look:ticket:${slug}`;
  return {
    read: () => {
      try {
        return window.localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    write: (ticket) => {
      try {
        window.localStorage.setItem(name, ticket);
      } catch {
        // Storage is blocked: a reload starts a new look.
      }
    },
  };
}

// The first answer closes once the later questions have been seen, and a reload must not reopen it.
function firstAnswerName(ticket: string): string {
  return `six-second-look:first-answer:${ticket}`;
}

/** The words the first answer closed with, or null while it is still open. */
export function readClosedWords(ticket: string): string | null {
  try {
    return window.localStorage.getItem(firstAnswerName(ticket));
  } catch {
    return null;
  }
}

export function closeWords(ticket: string, words: string): void {
  try {
    window.localStorage.setItem(firstAnswerName(ticket), words);
  } catch {
    // Storage is blocked: the answer stays closed until a reload.
  }
}

/** Called once the answers are in, so the words do not stay in the browser. */
export function forgetClosedWords(ticket: string): void {
  try {
    window.localStorage.removeItem(firstAnswerName(ticket));
  } catch {
    // Storage is blocked: nothing was kept.
  }
}
