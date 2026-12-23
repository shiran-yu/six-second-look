import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { chooseDemo } from "../look/demos.ts";
import { LONGEST_WAIT_MS, glimpseAddress } from "../look/fetchPage.ts";
import { forgetTicket, ticketName } from "../look/memory.ts";
import { Button, Link, Page, Skeleton, SlowNote } from "../ui/index.ts";
import { doneSteps, nextStep, secondsLeft } from "./serverSteps.ts";
import type { LookState } from "./serverSteps.ts";
import "./both-sides.css";

/** Not read aloud: it changes every second, and the sentence before it says what happens. */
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
      {" "}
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
      <p role="status">{reply}</p>
    </div>
  );
}

/** Asks for nothing that names a term. The results come in only after the answer. */
function OwnerSide({ slug, ticket }: { slug: string; ticket: string | null }) {
  // Kept, so that the subscription can end with the answer.
  const [answered, setAnswered] = useState<LookState | null>(null);
  const live = useQuery(
    api.looks.state,
    ticket === null || answered !== null ? "skip" : { ticket },
  );
  if (answered === null && live?.state === "answered") setAnswered(live);
  const look = answered ?? live ?? null;
  const next = nextStep(look);

  return (
    <>
      <ol className="stack stack--tight" aria-live="polite">
        {doneSteps(look).map((step) => (
          <li key={step}>{step}</li>
        ))}
        {next !== null && (
          <li key="next" className="muted">
            {next}
            {look?.state === "open" && look.closesAt !== null && (
              <TimeLeft closesAt={look.closesAt} />
            )}
          </li>
        )}
      </ol>
      {ticket !== null && (look?.state === "closed" || look?.state === "answered") && (
        <AskAgain ticket={ticket} />
      )}
      {look?.state === "answered" && (
        <iframe
          className="both-frame"
          title="The owner's results"
          src={`/results/demo/${encodeURIComponent(slug)}`}
        />
      )}
    </>
  );
}

function Sides({ slug }: { slug: string }) {
  const [ticket, setTicket] = useState<string | null>(null);
  const reader = useRef<HTMLIFrameElement>(null);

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
        <h2>The reader</h2>
        <iframe
          ref={reader}
          className="both-frame"
          title="The reader"
          src={`/look/${encodeURIComponent(slug)}`}
        />
      </section>
      <section className="stack">
        <h2>The owner</h2>
        <OwnerSide key={ticket} slug={slug} ticket={ticket} />
      </section>
    </div>
  );
}

export default function BothSides() {
  const [example, setExample] = useState<{ slug: string; canFollow: boolean } | null>(null);
  const demos = useQuery(api.resumes.demos, example === null ? {} : "skip");
  const hasChosen = useRef(false);

  // An effect, because choosing is remembered. The old ticket goes before the reader's page loads.
  useEffect(() => {
    if (hasChosen.current || demos === undefined || demos.length === 0) return;
    hasChosen.current = true;
    const slug = chooseDemo(demos);
    setExample({ slug, canFollow: forgetTicket(slug) });
  }, [demos]);

  return (
    <Page title="Both sides at once" width="wide">
      <div className="stack">
        <h1>Both sides at once</h1>
        <p>
          You are the reader. Beside you, or below, is what the server does with your look, and then
          the owner's results.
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
