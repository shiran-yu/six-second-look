import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { chooseDemo } from "../look/demos.ts";
import { LONGEST_WAIT_MS, glimpseAddress } from "../look/fetchPage.ts";
import { forgetTicket, linkMemory, ticketName } from "../look/memory.ts";
import { LiveSheet } from "../results/LiveSheet.tsx";
import { Button, Link, Page, Sheet, Skeleton, SlowNote } from "../ui/index.ts";
import { ANSWER_WINDOW_MS, STEPS, doneSteps, endOfLook, secondsLeft } from "./serverSteps.ts";
import type { LookState } from "./serverSteps.ts";
import "./both-sides.css";

/** Not read aloud: it changes every second, and the step before it says what happens. */
function TimeLeft({ closesAt }: { closesAt: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  const seconds = secondsLeft(closesAt, now);
  if (seconds === null) return null;
  return (
    <span className="figure" aria-hidden="true">
      {seconds} s left
    </span>
  );
}

/** Sends the request for the page once more, with the ticket that was used. */
function AskAgain({ ticket }: { ticket: string }) {
  const [isAsking, setIsAsking] = useState(false);
  const [reply, setReply] = useState("");

  const ask = async () => {
    setIsAsking(true);
    setReply("");
    try {
      const response = await fetch(glimpseAddress(ticket), {
        cache: "no-store",
        signal: AbortSignal.timeout(LONGEST_WAIT_MS),
      });
      setReply(`The server answered ${response.status}: "${await response.text()}"`);
    } catch {
      setReply("No answer came. Check your connection and try again.");
    }
    setIsAsking(false);
  };

  return (
    <div className="stack stack--tight">
      <Button variant="quiet" busy={isAsking} onClick={() => void ask()}>
        Ask for the page again
      </Button>
      <p role="status" className="both-reply">
        {reply}
      </p>
    </div>
  );
}

function StepSign({ isDone, isNow }: { isDone: boolean; isNow: boolean }) {
  return (
    <svg className={isDone ? "both-sign is-done" : isNow ? "both-sign is-now" : "both-sign"} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" />
      {isDone && <path d="M7 12.5l3.5 3.5L17 9" />}
    </svg>
  );
}

/** The time now, looked at again when nobody can answer this look any more. */
function useTimeAfter(look: LookState | null): number {
  const [now, setNow] = useState(() => Date.now());
  const endsAt = look?.state === "closed" && look.closesAt !== null ? look.closesAt + ANSWER_WINDOW_MS : null;

  useEffect(() => {
    if (endsAt === null) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, endsAt - Date.now()) + 1000);
    return () => clearTimeout(timer);
  }, [endsAt]);

  return now;
}

/** Names a term only when the reader has named it. */
function OwnerSide({ slug, ticket }: { slug: string; ticket: string | null }) {
  // Kept, so that the subscription can end with the answer.
  const [answered, setAnswered] = useState<LookState | null>(null);
  const live = useQuery(
    api.looks.state,
    ticket === null || answered !== null ? "skip" : { ticket },
  );
  if (answered === null && live?.state === "answered") setAnswered(live);
  // A reload after the answer starts afresh.
  useEffect(() => {
    if (answered !== null) window.history.replaceState(null, "");
  }, [answered]);
  const look = answered ?? live ?? null;
  const isAnswering = look?.state === "closed";
  const lit = useQuery(api.live.forExample, ticket !== null && isAnswering ? { ticket } : "skip");
  // The server clears the terms with the answer. What lit up stays in view here.
  const [lastLit, setLastLit] = useState(lit ?? null);
  if (lit != null && lit !== lastLit) setLastLit(lit);
  const isDone = look?.state === "answered";
  const ending = endOfLook(answered ?? live, ticket !== null, useTimeAfter(look));
  const done = doneSteps(look).length;

  return (
    <>
      <div className="both-owner">
        {lastLit !== null ? (
          <LiveSheet page={lastLit} />
        ) : (
          <figure className="live-sheet stack stack--tight">
            <figcaption>Blank until you name something.</figcaption>
            <Sheet pageWidth={595} pageHeight={842} />
          </figure>
        )}
        <div className="stack">
          <ol className="both-steps" role="list">
            {STEPS.map((step, index) => {
              const isNow = index === done && ending === null;
              return (
                <li key={step} className={index < done || isNow ? "is-near" : undefined}>
                  <StepSign isDone={index < done} isNow={isNow} />
                  <span>
                    {index < done && <span className="visually-hidden">Done: </span>}
                    {isNow && <span className="visually-hidden">Now: </span>}
                    {step}
                    {index === 1 && look?.state === "open" && look.closesAt !== null && (
                      <TimeLeft closesAt={look.closesAt} />
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
          <p role="status" className="visually-hidden">
            {done > 0 && `Done: ${STEPS[done - 1]}`}
          </p>
          {ending !== null && <p>{ending}</p>}
        </div>
      </div>
      {/* After the first answer, so that the page it is written on stays in view until then. */}
      {ticket !== null && (isDone || (isAnswering && look.remembered !== null)) && (
        <AskAgain ticket={ticket} />
      )}
      {isDone && (
        <Button variant="quiet" to={`/results/demo/${encodeURIComponent(slug)}`}>
          See the results of this page
        </Button>
      )}
    </>
  );
}

function Sides({ slug }: { slug: string }) {
  // After a reload the reader's page goes on with the same look, and so does this side.
  const [ticket, setTicket] = useState<string | null>(() => linkMemory(slug).read());
  const reader = useRef<HTMLIFrameElement>(null);
  const look = useQuery(api.looks.state, ticket === null ? "skip" : { ticket });
  const isRemembering = look?.state === "closed" && look.remembered === null;

  // The reader's page stores its ticket when the resume has arrived, and this window hears of it.
  useEffect(() => {
    const name = ticketName(slug);
    const follow = (event: StorageEvent) => {
      if (event.key !== name || event.newValue === null) return;
      setTicket(event.newValue);
      // The reader's page counts all of its own window as seen, so all of it has to be in view.
      reader.current?.scrollIntoView({ block: "nearest" });
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, [slug]);

  return (
    <div className="split">
      <section className="stack">
        <h2>You, the reader</h2>
        <iframe
          ref={reader}
          className={isRemembering ? "both-frame both-frame--first" : "both-frame"}
          title="The reader"
          src={`/look/${encodeURIComponent(slug)}`}
        />
      </section>
      <section className="stack">
        <h2>The owner, live</h2>
        <OwnerSide key={ticket} slug={slug} ticket={ticket} />
      </section>
    </div>
  );
}

/** The example this history entry has begun with, so that a reload does not throw a look away. */
function exampleOfEntry(): string | null {
  const saved: unknown = window.history.state;
  if (typeof saved !== "object" || saved === null || !("example" in saved)) return null;
  return typeof saved.example === "string" ? saved.example : null;
}

export default function BothSides() {
  const [example, setExample] = useState<{ slug: string; canFollow: boolean } | null>(null);
  const demos = useQuery(api.resumes.demos, example === null ? {} : "skip");
  const hasChosen = useRef(false);

  // An effect, because choosing is remembered. The old ticket goes before the reader's page loads.
  useEffect(() => {
    if (hasChosen.current || demos === undefined || demos.length === 0) return;
    hasChosen.current = true;
    const started = exampleOfEntry();
    if (started !== null && demos.some((demo) => demo.slug === started)) {
      setExample({ slug: started, canFollow: true });
      return;
    }
    const slug = chooseDemo(demos);
    const canFollow = forgetTicket(slug);
    if (canFollow) window.history.replaceState({ example: slug }, "");
    setExample({ slug, canFollow });
  }, [demos]);

  return (
    <Page title="Both sides at once" width="wide">
      <div className="stack">
        <h1>Both sides at once</h1>
        <p>
          Take the look. What you name from memory lights up for the owner.
        </p>
        {example === null && demos?.length === 0 && <p>There is no example to show right now.</p>}
        {example === null && demos?.length !== 0 && (
          <>
            <Skeleton />
            <SlowNote>This is taking longer than usual. Check your connection.</SlowNote>
          </>
        )}
        {example?.canFollow === true && <Sides slug={example.slug} />}
        {example?.canFollow === false && (
          <p>
            Your browser blocks storage for this site, so this page cannot follow the look.{" "}
            <Link to={`/look/${encodeURIComponent(example.slug)}`}>Take the look on its own</Link>
          </p>
        )}
        <Button to="/new">Test your own resume</Button>
      </div>
    </Page>
  );
}
