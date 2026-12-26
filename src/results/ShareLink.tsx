import { useState } from "react";
import { Button } from "../ui/index.ts";

export interface ShareLinkProps {
  link: string;
  /** Goes with the link when it is shared. */
  text: string;
  isMain?: boolean;
}

/** Copies a link, or hands it to the share sheet of a phone. */
export function ShareLink({ link, text, isMain = false }: ShareLinkProps) {
  const [outcome, setOutcome] = useState<string | null>(null);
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
      await navigator.share({ text, url: link });
      setOutcome(null);
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setOutcome("Sharing did not work. Copy the link instead.");
    }
  };

  return (
    <div className="cluster">
      <Button variant={isMain ? "primary" : "quiet"} onClick={() => void copy()}>
        Copy link
      </Button>
      {canShare && (
        <Button variant="quiet" onClick={() => void share()}>
          Share
        </Button>
      )}
      <span role="status">{outcome}</span>
    </div>
  );
}
