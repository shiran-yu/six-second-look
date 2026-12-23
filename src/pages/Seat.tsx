import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { LookFlow } from "../look/LookFlow.tsx";
import { linkMemory } from "../look/memory.ts";
import { problemSentence } from "../results/problem.ts";
import { reviewerKey } from "../session.ts";
import { Button, Notice, Page, Skeleton, SlowNote, StopwatchRing, useRouteParam } from "../ui/index.ts";
import "../room/room.css";

const COUNT_FROM = 3;

interface WaitingProps {
  kind: "demo" | "user";
  hasStarted: boolean;
  problem: string | null;
  onStart: () => void;
}

/** The blank paper of somebody in a room. It gives way to the page by itself when the host starts. */
function Waiting({ kind, hasStarted, problem, onStart }: WaitingProps) {
  // Somebody who comes late, or whose page did not arrive, starts with a press.
  const [startsByItself] = useState(!hasStarted && problem === null);
  const [left, setLeft] = useState(COUNT_FROM);
  const begin = useRef(onStart);
  begin.current = onStart;
  const isCounting = startsByItself && hasStarted;

  useEffect(() => {
    if (!isCounting) return;
    if (left === 0) {
      begin.current();
      return;
    }
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [isCounting, left]);

  return (
    <div className="stack">
      {problem !== null && <Notice tone="problem">{problem}</Notice>}
      <div className="look-paper on-paper">
        <div className="look-cover">
          <StopwatchRing deadline={null} size="small" />
          <div className="stack stack--tight">
            <p className="eyebrow">{kind === "demo" ? "A made-up resume" : "Someone's resume"}</p>
            <h1 className="look-cover__line" aria-live="polite">
              {isCounting ? `Ready? ${Math.max(1, left)}` : hasStarted ? "The room has started." : "You are in."}
            </h1>
          </div>
          <div className="stack stack--tight">
            <p className="look-cover__note look-cover__turn">
              Turn your phone sideways first. The page is larger that way.
            </p>
            {startsByItself ? (
              <p>
                {isCounting
                  ? "Look here, not at the big screen."
                  : "Keep this page open. When the host starts, a resume appears here for six seconds."}
              </p>
            ) : (
              <Button size="large" onClick={onStart}>
                Show me the resume
              </Button>
            )}
            <p className="muted look-cover__note">
              Then five short questions follow. The big screen shows what the room remembered, and
              no names.
              {kind === "user" && " The owner of the resume can read your words."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** One phone in a room. */
export default function Seat() {
  const code = (useRouteParam("code") ?? "").toLowerCase();
  const [memory] = useState(() => linkMemory(`room-${code}`));
  const [key] = useState(reviewerKey);
  const found = useQuery(api.rooms.forReader, { code, reviewerKey: key });
  const join = useMutation(api.rooms.join);
  const [problem, setProblem] = useState<string | null>(null);

  // A room that closes does not take the questions away from somebody who is at them.
  const [room, setRoom] = useState(found ?? null);
  if (found != null && found !== room) setRoom(found);

  const mayJoin = found != null && !found.isSeated;
  useEffect(() => {
    if (!mayJoin) return;
    join({ code, reviewerKey: key }).catch((error: unknown) =>
      setProblem(problemSentence(error, "You are not in yet. Check your connection and reload.")),
    );
  }, [mayJoin, join, code, key]);

  if (room === null || (!room.isSeated && problem === null)) {
    return (
      <Page title="A room">
        {found === null ? (
          <div className="stack">
            <h1 className="title">This room is closed.</h1>
            <p>Check the address on the big screen, or ask the host for a new room.</p>
            <Button to="/">Try a made-up resume</Button>
          </div>
        ) : (
          <>
            <Skeleton />
            <SlowNote>This is taking longer than usual. Check your connection.</SlowNote>
          </>
        )}
      </Page>
    );
  }
  if (!room.isSeated) {
    return (
      <Page title="A room">
        <Notice tone="problem">{problem}</Notice>
      </Page>
    );
  }

  const { kind, slug } = room;
  return (
    <LookFlow
      title="A room"
      kind={kind}
      chooseSlug={async () => {
        if (slug === null) throw new Error("The host has not started");
        return slug;
      }}
      memory={memory}
      roomCode={code}
      opening={(start, lookProblem) => (
        <Waiting
          key={lookProblem}
          kind={kind}
          hasStarted={slug !== null}
          problem={lookProblem}
          onStart={() => start(false)}
        />
      )}
    />
  );
}
