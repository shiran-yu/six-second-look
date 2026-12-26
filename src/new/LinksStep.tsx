import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/index.ts";

const SHARE_TEXT = "Could you look at my resume for six seconds and tell me what you remember? It is easiest to read on a computer.";

export interface LinksStepProps {
  slug: string;
  ownerKey: string;
  isNewVersion: boolean;
  /** The made-up resume, which its owner has not learned by heart. */
  isExample: boolean;
  onResultsLinkCopied: () => void;
}

async function copied(link: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(link);
    return true;
  } catch {
    return false;
  }
}

const COPY_FAILED = "Copying did not work. Select the link and copy it by hand.";

export function LinksStep({ slug, ownerKey, isNewVersion, isExample, onResultsLinkCopied }: LinksStepProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [reviewOutcome, setReviewOutcome] = useState<string | null>(null);
  const [resultsOutcome, setResultsOutcome] = useState<string | null>(null);
  const resultsPath = `/results#${ownerKey}`;
  const reviewLink = new URL(`/look/${encodeURIComponent(slug)}`, window.location.origin).href;
  const resultsLink = new URL(resultsPath, window.location.origin).href;

  // The form this replaces is gone, so focus and the view move to the top of the links.
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  const copyReviewLink = async () => {
    setReviewOutcome((await copied(reviewLink)) ? "Copied." : COPY_FAILED);
  };

  const copyResultsLink = async () => {
    const done = await copied(resultsLink);
    setResultsOutcome(done ? "Copied." : COPY_FAILED);
    if (done) onResultsLinkCopied();
  };

  const share = async () => {
    try {
      await navigator.share({ text: SHARE_TEXT, url: reviewLink });
      setReviewOutcome(null);
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setReviewOutcome("Sharing did not work. Copy the link instead.");
    }
  };

  return (
    <div className="stack stack--loose">
      <h1 ref={heading} tabIndex={-1}>
        Your page is ready
      </h1>
      <section className="stack">
        <h2>Send this link to three {isNewVersion && "new "}people</h2>
        <p>
          Each of them sees your page for six seconds, then answers a few questions. Ask them to open it
          on a computer, because on a phone the print is tiny.
          {isNewVersion &&
            " A browser that opened an earlier version is turned away, because its reader would remember too much. That includes this one, if you tried an earlier link here."}
        </p>
        {isNewVersion && (
          <p>
            Stop sending the earlier link. It still works, and an answer there counts for the version
            before.
          </p>
        )}
        <p className="new-link figure">{reviewLink}</p>
        <div className="cluster">
          <Button onClick={() => void copyReviewLink()}>Copy link</Button>
          {typeof navigator.share === "function" && (
            <Button variant="quiet" onClick={() => void share()}>
              Share
            </Button>
          )}
          <span role="status">{reviewOutcome}</span>
        </div>
      </section>
      <section className="stack">
        <h2>Keep this link for yourself</h2>
        <p>
          <strong>It is the only key to your results.</strong> There is no account and we cannot
          send it again. Anyone who has it can read your results and delete the page.
        </p>
        <p className="new-link figure">{resultsLink}</p>
        <div className="cluster">
          <Button variant="quiet" onClick={() => void copyResultsLink()}>
            Copy results link
          </Button>
          <Button variant="quiet" to={resultsPath}>
            Open results
          </Button>
          <span role="status">{resultsOutcome}</span>
        </div>
      </section>
      {isExample && (
        <section className="stack">
          <h2>Or be the first reader yourself</h2>
          <p>
            This resume is made up, so nobody else is needed. Open the results, then take the look in a
            second window, beside them if there is room. Your words arrive in the results, and you
            can play them back there.
          </p>
          <p>
            <a href={reviewLink} target="_blank" rel="noreferrer">
              Take the look in a new window
            </a>
          </p>
        </section>
      )}
    </div>
  );
}
