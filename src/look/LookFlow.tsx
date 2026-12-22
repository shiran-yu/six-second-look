import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { problemSentence } from "../results/problem.ts";
import { reviewerKey } from "../session.ts";
import { Page, Skeleton } from "../ui/index.ts";
import { DemoReveal } from "./DemoReveal.tsx";
import { fetchPage } from "./fetchPage.ts";
import type { FetchedPage } from "./fetchPage.ts";
import { Glimpse } from "./Glimpse.tsx";
import type { LookMemory } from "./memory.ts";
import { Questions } from "./Questions.tsx";
import { SlowNote } from "./SlowNote.tsx";
import { Thanks } from "./Thanks.tsx";
import "./look.css";

// The server refuses answers this long after the look, so a reload must offer a new one.
const ANSWER_WINDOW_MS = 15 * 60_000;
const NO_PAGE = "The page did not arrive, so nothing was counted. Try again.";
const TOO_OLD = "You saw this page more than 15 minutes ago, so the look starts over.";

type Phase =
  | { name: "opening"; problem: string | null }
  | { name: "looking"; page: FetchedPage | null } // null while the page is on its way
  | { name: "over" }; // the clock ran out, and the server's state decides what shows

export interface LookFlowProps {
  title?: string;
  /** Names the page to look at. Called on the press, never before. */
  chooseSlug: () => Promise<string>;
  memory: LookMemory;
  opening: (start: () => void, problem: string | null) => ReactNode;
  /** Offers one more look after a demo. */
  offersAnother?: boolean;
}

export function LookFlow({
  title,
  chooseSlug,
  memory,
  opening,
  offersAnother = false,
}: LookFlowProps) {
  const [ticket, setTicket] = useState<string | null>(() => memory.read());
  const [phase, setPhase] = useState<Phase>(() =>
    ticket === null ? { name: "opening", problem: null } : { name: "over" },
  );
  const [leftTab, setLeftTab] = useState(false);
  const begin = useMutation(api.looks.begin);

  const forTicket = ticket === null ? "skip" : { ticket };
  const look = useQuery(api.looks.state, forTicket);
  const questions = useQuery(api.looks.questions, forTicket);
  const reveal = useQuery(api.looks.reveal, forTicket);

  const request = useRef<AbortController | null>(null);
  const imageUrl = useRef<string | null>(null);

  const dropImage = useCallback(() => {
    if (imageUrl.current !== null) URL.revokeObjectURL(imageUrl.current);
    imageUrl.current = null;
  }, []);

  useEffect(
    () => () => {
      request.current?.abort();
      dropImage();
    },
    [dropImage],
  );

  const start = async () => {
    const thisRequest = new AbortController();
    request.current = thisRequest;
    setLeftTab(false);
    setPhase({ name: "looking", page: null });
    window.scrollTo(0, 0);
    try {
      const slug = await chooseSlug();
      const begun = await begin({ slug, reviewerKey: reviewerKey() });
      if (thisRequest.signal.aborted) return;
      const page = await fetchPage(begun.ticket, thisRequest.signal);
      if (thisRequest.signal.aborted) {
        URL.revokeObjectURL(page.imageUrl);
        return;
      }
      imageUrl.current = page.imageUrl;
      // Remembered only now: a page that never arrived must not lead to questions after a reload.
      memory.write(begun.ticket);
      setTicket(begun.ticket);
      setPhase({ name: "looking", page });
    } catch (error) {
      if (thisRequest.signal.aborted) return;
      setPhase({ name: "opening", problem: problemSentence(error, NO_PAGE) });
    }
  };

  const failImage = () => {
    dropImage();
    setPhase({ name: "opening", problem: NO_PAGE });
  };

  const endLook = () => {
    dropImage();
    setPhase({ name: "over" });
  };

  const noteTabHidden = useCallback(() => setLeftTab(true), []);

  if (phase.name === "looking") {
    return (
      <Page title={title} width="wide" minimal>
        <Glimpse
          page={phase.page}
          onDone={endLook}
          onImageError={failImage}
          onTabHidden={noteTabHidden}
        />
      </Page>
    );
  }

  const isTooOld =
    look?.state === "closed" &&
    look.closesAt !== null &&
    Date.now() > look.closesAt + ANSWER_WINDOW_MS;
  // A remembered look that the server no longer has, or never opened, starts over.
  const startsOver = isTooOld || look === null || look?.state === "ready";
  if (phase.name === "opening" || startsOver) {
    const problem = phase.name === "opening" ? phase.problem : isTooOld ? TOO_OLD : null;
    return <Page title={title}>{opening(() => void start(), problem)}</Page>;
  }

  if (look?.state === "closed" && questions != null && ticket !== null) {
    return (
      <Page title={title} minimal>
        <Questions key={ticket} ticket={ticket} questions={questions} leftTab={leftTab} />
      </Page>
    );
  }

  if (look?.state === "answered") {
    const isDemo = reveal?.kind === "demo";
    return (
      <Page title={title} width={isDemo ? "wide" : "text"}>
        {reveal == null && <Skeleton />}
        {reveal != null && isDemo && (
          <DemoReveal
            key={ticket}
            reveal={reveal}
            onAnother={offersAnother ? () => void start() : undefined}
          />
        )}
        {reveal != null && !isDemo && <Thanks reveal={reveal} />}
      </Page>
    );
  }

  return (
    <Page title={title} minimal>
      <div className="look-closing stack stack--tight">
        <p className="title" role="status">
          Closing the file
        </p>
        <SlowNote>The server has not answered yet. Check your connection.</SlowNote>
      </div>
    </Page>
  );
}
