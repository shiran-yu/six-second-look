import { useState } from "react";
import { Button } from "../ui/index.ts";
import { OpenRoom } from "../room/OpenRoom.tsx";

const SHARE_TEXT = "Could you look at my resume for six seconds and tell me what you remember?";

export interface ReviewLinkProps {
  slug: string;
  /** Nobody has answered yet, so this is the one thing to do. */
  isFirstStep: boolean;
  ownerKey: string;
}

export function ReviewLink({ slug, isFirstStep, ownerKey }: ReviewLinkProps) {
  const [outcome, setOutcome] = useState<string | null>(null);
  const link = new URL(`/look/${encodeURIComponent(slug)}`, window.location.origin).href;
  const canShare = typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setOutcome("Copied.");
    } catch {
      setOutcome("Copying did not work. Select the link and copy it by hand.");
    }
  };

  const share = async () => {
    try {
      await navigator.share({ text: SHARE_TEXT, url: link });
      setOutcome(null);
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setOutcome("Sharing did not work. Copy the link instead.");
    }
  };

  return (
    <section className="stack">
      <h2>{isFirstStep ? "Send this link to three people" : "Review link"}</h2>
      <p>
        {isFirstStep
          ? "Each of them sees your page for six seconds, then answers a few questions. Their answers appear below as they finish."
          : "Each new person sees your page for six seconds. More answers make the numbers steadier."}{" "}
        Ask them to open it on a computer, because on a phone the print is tiny.
      </p>
      <p className="results-link figure">{link}</p>
      <div className="cluster">
        <Button variant={isFirstStep ? "primary" : "quiet"} onClick={() => void copy()}>
          Copy link
        </Button>
        {canShare && (
          <Button variant="quiet" onClick={() => void share()}>
            Share
          </Button>
        )}
        <span role="status">{outcome}</span>
      </div>
      <OpenRoom page={{ ownerKey }}>Show it to a whole room</OpenRoom>
      <p className="muted">
        Open the room before you connect the big screen, because this page shows your resume.
      </p>
    </section>
  );
}
