import { OpenRoom } from "../room/OpenRoom.tsx";
import { ShareLink } from "./ShareLink.tsx";

const SHARE_TEXT = "Could you look at my resume for six seconds and tell me what you remember? It is easiest to read on a computer.";

export interface ReviewLinkProps {
  slug: string;
  /** Nobody has answered yet, so this is the one thing to do. */
  isFirstStep: boolean;
  ownerKey: string;
}

export function ReviewLink({ slug, isFirstStep, ownerKey }: ReviewLinkProps) {
  const link = new URL(`/look/${encodeURIComponent(slug)}`, window.location.origin).href;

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
      <ShareLink link={link} text={SHARE_TEXT} isMain={isFirstStep} />
      <OpenRoom page={{ ownerKey }}>Show it to a whole room</OpenRoom>
      <p className="muted">
        Open the room before you connect the big screen, because this page shows your resume.
      </p>
    </section>
  );
}
