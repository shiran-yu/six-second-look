import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { ALREADY_LOOKED, SAW_EARLIER_VERSION } from "../../shared/refusals.ts";
import { ANSWER_WINDOW_MS } from "../pages/serverSteps.ts";
import { problemSentence } from "../results/problem.ts";
import { reviewerKey } from "../session.ts";
import { Button, Page, Skeleton, SlowNote } from "../ui/index.ts";
import { DemoReveal } from "./DemoReveal.tsx";
import { fetchPage } from "./fetchPage.ts";
import type { FetchedPage } from "./fetchPage.ts";
import { Glimpse } from "./Glimpse.tsx";
import { inTime } from "./inTime.ts";
import type { LookMemory } from "./memory.ts";
import type { Stretch } from "./onScreen.ts";
import { Questions } from "./Questions.tsx";
import { Thanks } from "./Thanks.tsx";
import type { Reveal } from "./types.ts";
import { useTimeAfter } from "./useTimeAfter.ts";
import "./look.css";

// "Now", because the server gives a real person's page again for about a minute only.
const NO_PAGE = "The page did not arrive, so nothing was counted. Try again now.";
const TOO_OLD = "You saw this page more than 15 minutes ago, so the look starts over.";

type Phase =
  | { name: "opening"; problem: string | null }
  | { name: "looking"; page: FetchedPage | null } // null while the page is on its way
  | { name: "over" }; // the clock ran out, and the server's state decides what shows

export interface LookFlowProps {
  title?: string;
  /** What the product does, beside its name on the start. */
  tagline?: string;
  /** A real person's page can be seen once. A demo can be looked at again. */
  kind: Reveal["kind"];
  /** Names the page to look at. Called on the press, never before. */
  chooseSlug: () => Promise<string>;
  memory: LookMemory;
  /** The start. `speaks` means that the reader has agreed to say the first answer. */
  opening: (start: (speaks: boolean) => void, problem: string | null, canSpeak: boolean | undefined) => ReactNode;
  /** Offers one more look after a demo. */
  offersAnother?: boolean;
  /** The room this look is taken in. Everybody types there, because a room is loud. */
  roomCode?: string;
}

export function LookFlow({
  title,
  tagline,
  kind,
  chooseSlug,
  memory,
  opening,
  offersAnother = false,
  roomCode,
}: LookFlowProps) {
  const [ticket, setTicket] = useState<string | null>(() => memory.read());
  const [phase, setPhase] = useState<Phase>(() =>
    ticket === null ? { name: "opening", problem: null } : { name: "over" },
  );
  const [leftTab, setLeftTab] = useState(false);
  const [speaksFirst, setSpeaksFirst] = useState(false);
  // The part of the page that was on screen. A reload forgets it, and the answer goes without it.
  const [onScreen, setOnScreen] = useState<Stretch | null>(null);
  const begin = useMutation(api.looks.begin);

  const forTicket = ticket === null ? "skip" : { ticket };
  const look = useQuery(api.looks.state, forTicket);
  const speech = useQuery(api.assemblyai.enabled, roomCode === undefined ? {} : "skip");
  const speechEnabled = speech === true;
  const now = useTimeAfter(look ?? null); // the questions close by themselves
  // Asked for only when there is something to get, because every subscription costs calls.
  const questions = useQuery(
    api.looks.questions,
    look?.state === "closed" && look.remembered !== null ? forTicket : "skip",
  );
  const reveal = useQuery(api.looks.reveal, look?.state === "answered" ? forTicket : "skip");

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

  // The button that was pressed is gone, so focus moves to the page that takes its place.
  useEffect(() => {
    if (phase.name === "looking") document.querySelector("main")?.focus({ preventScroll: true });
  }, [phase.name]);

  const start = async (speaks: boolean) => {
    const thisRequest = new AbortController();
    request.current = thisRequest;
    setLeftTab(false);
    setSpeaksFirst(speaks);
    setOnScreen(null);
    setPhase({ name: "looking", page: null });
    window.scrollTo(0, 0);
    try {
      const begun = await inTime(
        chooseSlug().then((slug) => begin({ slug, reviewerKey: reviewerKey(), roomCode })),
      );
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

  /** The start again, so that nobody's six seconds begin before they are ready. */
  const startOver = () => {
    window.scrollTo(0, 0);
    window.history.replaceState(null, ""); // a reload stays at the start
    document.querySelector("main")?.focus({ preventScroll: true }); // the pressed button goes
    setPhase({ name: "opening", problem: null });
  };

  const failImage = () => {
    dropImage();
    setPhase({ name: "opening", problem: NO_PAGE });
  };

  const endLook = (seen: Stretch | null) => {
    dropImage();
    setOnScreen(seen);
    setPhase({ name: "over" });
  };

  const noteTabHidden = useCallback(() => setLeftTab(true), []);

  if (phase.name === "looking") {
    return (
      <Page title={title} width="wide" minimal>
        <Glimpse
          page={phase.page}
          fitsWindow={kind === "demo"}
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
    now > look.closesAt + ANSWER_WINDOW_MS;
  // The ticket is remembered only once the page was on screen, so this person has seen it.
  if (phase.name === "over" && kind === "user" && (isTooOld || look === null)) {
    return (
      <Page title={title}>
        <div className="stack">
          <h1 className="title">This look is over.</h1>
          <p>
            You have seen this page, and each person gets one look. The questions close 15 minutes
            after it.
          </p>
          <Button to="/">Try a made-up resume</Button>
        </div>
      </Page>
    );
  }

  if (
    phase.name === "opening" &&
    (phase.problem === ALREADY_LOOKED || phase.problem === SAW_EARLIER_VERSION)
  ) {
    return (
      <Page title={title}>
        <div className="stack">
          <h1 className="title">This look is for someone else.</h1>
          <p role="alert">{phase.problem}</p>
          <Button to="/">Try a made-up resume</Button>
        </div>
      </Page>
    );
  }

  // A remembered look that the server no longer has, or never opened, starts over.
  const startsOver = isTooOld || look === null || look?.state === "ready";
  if (phase.name === "opening" || startsOver) {
    const problem = phase.name === "opening" ? phase.problem : isTooOld ? TOO_OLD : null;
    return (
      <Page title={title} tagline={tagline} width={tagline === undefined ? "text" : "wide"}>
        {opening((speaks) => void start(speaks), problem, roomCode === undefined ? speech : false)}
      </Page>
    );
  }

  if (look?.state === "closed" && ticket !== null) {
    return (
      <Page title={title} width="wide" minimal>
        <Questions
          key={ticket}
          ticket={ticket}
          firstAnswer={look.remembered}
          questions={questions ?? null}
          leftTab={leftTab}
          onScreen={onScreen}
          ownerReads={kind === "user"}
          speechEnabled={speechEnabled}
          hasSpoken={look.hasSpoken}
          speaksFirst={speaksFirst}
        />
      </Page>
    );
  }

  if (look?.state === "answered") {
    const isDemo = kind === "demo";
    return (
      <Page title={title} width={isDemo ? "wide" : "text"}>
        {reveal == null && <Skeleton />}
        {reveal != null && isDemo && ticket !== null && (
          <DemoReveal
            key={ticket}
            reveal={reveal}
            ticket={ticket}
            onAnother={offersAnother ? startOver : undefined}
          />
        )}
        {reveal != null && !isDemo && <Thanks reveal={reveal} />}
      </Page>
    );
  }

  return (
    <Page title={title} width="wide" minimal>
      <div className="look-closing stack stack--tight">
        <p className="title" role="status">
          Closing the file
        </p>
        {look?.state === "open" ? (
          <p className="muted">The questions open in a few seconds.</p>
        ) : (
          <SlowNote>The server has not answered yet. Check your connection.</SlowNote>
        )}
      </div>
    </Page>
  );
}
