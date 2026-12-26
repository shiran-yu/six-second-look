import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../convex/_generated/api";
import { problemSentence } from "../results/problem.ts";
import { BlankPaper } from "../results/BlankPaper.tsx";
import { SavePicture } from "../results/SavePicture.tsx";
import { ShareLink } from "../results/ShareLink.tsx";
import { printedLabels } from "../results/StuckLabels.tsx";
import { Switch } from "../results/Switch.tsx";
import { OpenRoom } from "../room/OpenRoom.tsx";
import { QrCode } from "../room/QrCode.tsx";
import { answeredFirst, isEveryoneDone, people, roomCounts, roomHeadline } from "../room/words.ts";
import { siteUrl } from "../session.ts";
import { Button, HighlightLayer, Mark, Page, Sheet, Skeleton, SlowNote, useLocation } from "../ui/index.ts";
import "../room/room.css";

const MOST_LABELS = 18; // more would make the letters too small to read across a room

type RoomView = NonNullable<FunctionReturnType<typeof api.rooms.forHost>>;

/** Without a key in the address: what a room is, and one for each example. */
function NoRoom({ wasClosed }: { wasClosed: boolean }) {
  const demos = useQuery(api.resumes.demos, {});
  return (
    <div className="stack">
      <h1>{wasClosed ? "This room is closed." : "Look together"}</h1>
      <p>
        Everyone opens the room on their own phone or laptop and sees the same resume at the same
        moment, for six seconds. This screen, best a big one, then fills in with what the room
        remembers.
      </p>
      <p>To try it alone, join with your phone or in a second tab. A room closes after three hours.</p>
      {demos === undefined && <Skeleton lines={3} />}
      <div className="cluster">
        {demos?.map(({ slug, title }, index) => (
          <OpenRoom key={slug} page={{ slug }} variant={index === 0 ? "primary" : "quiet"}>
            Open a room: {title}
          </OpenRoom>
        ))}
      </div>
      <p className="muted">These resumes are made up. To use your own, start from its results page.</p>
    </div>
  );
}

function addressOf(code: string): string {
  return new URL(`/r/${code}`, window.location.origin).href;
}

/** For a host without a second screen, or with people who are somewhere else. */
function OtherWaysIn({ code }: { code: string }) {
  return (
    <div className="stack stack--tight room-ways">
      <ShareLink link={addressOf(code)} text="Join my room and look at a resume for six seconds." />
      <p>
        <a href={addressOf(code)} target="_blank" rel="noreferrer">
          Join on this device
        </a>
        , in a new tab. Then press Start here and go back to that tab.
      </p>
    </div>
  );
}

/** The paper before the start: how to get in. */
function Invitation({ code }: { code: string }) {
  const address = addressOf(code);
  return (
    <Sheet pageWidth={210} pageHeight={297} fit="viewport">
      <div className="room-invitation">
        <QrCode address={address} />
        <p>Scan this, or open</p>
        <p className="figure room-address">
          {window.location.host}
          <span className="room-code">
            /r/<b>{code}</b>
          </span>
        </p>
      </div>
    </Sheet>
  );
}

interface PaperProps {
  room: RoomView;
  /** The words are written on it. Until then only their places are marked. */
  hasWords: boolean;
}

/** The paper after the start. The page itself is not loaded before the words may be shown. */
function RoomPaper({ room, hasWords }: PaperProps) {
  const [showsWhole, setShowsWhole] = useState(false);
  const total = answeredFirst(room.stages);
  const named = room.terms.flatMap(({ termId, label, box, named }) =>
    box === null || named === 0
      ? []
      : [{ id: termId, label, box, strength: named / total, note: `${named} of ${total}` }],
  );
  // A blank page would leave out a term without a place, so then the page shows as it is.
  const canBeBlank = !room.terms.some(({ kind, box, named }) => kind !== "decoy" && named > 0 && box === null);
  const imageUrl = room.imageUrl ?? siteUrl(`/api/page?demo=${encodeURIComponent(room.slug ?? "")}`);
  const others = printedLabels(room.printed).slice(0, Math.max(0, MOST_LABELS - named.length));
  const written = [...named, ...others];
  const marks = [
    ...named.map(({ id, box, strength }) => ({ id, box, strength })),
    // Not before the words may be shown, or the places would prompt whoever is still writing.
    ...(hasWords ? room.printed : []).flatMap(({ key, boxes }) =>
      boxes.map((box, index) => ({ id: `${key}/${index}`, box, strength: 1, isUntested: true })),
    ),
  ];

  return (
    <div className="stack stack--tight">
      <Sheet
        pageWidth={room.pageWidth}
        pageHeight={room.pageHeight}
        imageUrl={hasWords ? imageUrl : undefined}
        imageAlt="The page everyone looked at"
        fit="viewport"
      >
        <HighlightLayer
          boxes={marks}
          description={
            hasWords
              ? `Yellow marks on the terms that somebody has named${room.printed.length > 0 ? ", pale ones on other words from the page" : ""}. The lists on this page name each one.`
              : marks.length === 0
                ? "An empty page."
                : `Yellow marks where ${marks.length} terms stand that somebody has named.`
          }
        />
        {hasWords && canBeBlank && (
          <BlankPaper
            terms={written}
            pageWidth={room.pageWidth}
            pageHeight={room.pageHeight}
            isOff={showsWhole}
          />
        )}
      </Sheet>
      {hasWords && canBeBlank && (
        <div className="cluster sheet-controls">
          <Switch label="Show the whole page" checked={showsWhole} onChange={setShowsWhole} />
          {written.length > 0 && (
            <SavePicture
              picture={{
                heading: `${people(total)} saw a resume for six seconds. This is what stuck.`,
                foot: room.kind === "demo" ? "From memory. The resume is made up." : "Named from memory.",
                terms: written,
                pageWidth: room.pageWidth,
                pageHeight: room.pageHeight,
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function Outcome({ room }: { room: RoomView }) {
  const total = answeredFirst(room.stages);
  const onPage = room.terms.filter(({ kind }) => kind !== "decoy");
  const ranked = [...onPage].sort((one, other) => other.named - one.named);
  const groups = [
    { heading: "The job asks for these", terms: ranked.filter((term) => term.asked) },
    { heading: "Also on the page", terms: ranked.filter((term) => !term.asked) },
  ].filter(({ terms }) => terms.length > 0);
  const invented = room.terms.filter(({ kind }) => kind === "decoy");

  return (
    <>
      {ranked.every((term) => term.named === 0) ? (
        <p className="lede">Nobody named any of the terms we test in full.</p>
      ) : (
        <h2>Named from memory</h2>
      )}
      <div className="tally on-paper stack">
        {groups.map(({ heading, terms }) => (
          <div key={heading}>
            <h3 className="tally__group">{heading}</h3>
            <ul className="tally__rows" role="list">
              {terms.map(({ termId, label, named }) => (
                <li key={termId} className="tally__row">
                  {named > 0 ? (
                    <Mark tone="remembered" strength={named / total}>
                      {label}
                    </Mark>
                  ) : (
                    <span>{label}</span>
                  )}
                  <span className="tally__fate">
                    {named} of {total}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {room.printed.length > 0 && (
        <div className="stack stack--tight">
          <h2>Other words from the page</h2>
          <div className="cluster">
            {room.printed.map(({ key, label }) => (
              <Mark key={key} tone="untested">
                {label}
              </Mark>
            ))}
          </div>
        </div>
      )}
      {invented.length > 0 && (
        <div className="stack stack--tight">
          <h2>Named, and never on the page</h2>
          <p>{invented.map(({ label }) => label).join(", ")}</p>
        </div>
      )}
    </>
  );
}

function OpenedRoom({ room, hostKey }: { room: RoomView; hostKey: string }) {
  const start = useMutation(api.rooms.start);
  const end = useMutation(api.rooms.end);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Words on the big screen would prompt whoever is still answering. Once shown, they stay.
  const [hasWords, setHasWords] = useState(false);
  const isOver = isEveryoneDone(room.stages);
  useEffect(() => {
    if (isOver) setHasWords(true);
  }, [isOver]);

  const press = async (change: typeof start) => {
    setIsBusy(true);
    setProblem(null);
    try {
      await change({ hostKey });
    } catch (error) {
      setProblem(problemSentence(error, "That did not arrive. Try again."));
    }
    setIsBusy(false);
  };

  return (
    <div className="split room">
      <section className="stack">
        {room.isStarted ? (
          <>
            <h1 className="room-headline" aria-live="polite">
              {hasWords ? "This is what stuck." : roomHeadline(room.stages)}
            </h1>
            <p>{roomCounts(room.stages)}</p>
            {hasWords ? (
              <Outcome room={room} />
            ) : (
              <>
                <p>
                  {room.terms.some(({ box }) => box !== null) &&
                    "Each answer that comes in marks the places of the terms it names. "}
                  The words follow when everyone is done, or has been away for three minutes, so that nobody
                  is prompted.
                  {answeredFirst(room.stages) > 0 && " If somebody has left, show them now."}
                </p>
                {answeredFirst(room.stages) > 0 && (
                  <Button variant="quiet" onClick={() => setHasWords(true)}>
                    Show the words now
                  </Button>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <h1 className="room-headline">Everyone looks at once.</h1>
            <p className="lede" role="status">
              {room.stages.length === 0 ? "Nobody is in yet." : `${people(room.stages.length)} in the room.`}
            </p>
            <p>
              {room.kind === "demo" ? "A made-up resume" : "The resume"} appears on everyone's own screen
              for six seconds. Then the page here fills in with what the room remembers.
            </p>
          </>
        )}
        {problem !== null && <p role="alert">{problem}</p>}
        {hasWords && <p className="muted">To try another resume, close this room and open the next one.</p>}
        <div className="cluster">
          {!room.isStarted && (
            <Button
              size="large"
              disabled={room.stages.length === 0}
              busy={isBusy}
              onClick={() => void press(start)}
            >
              Start for everyone
            </Button>
          )}
          <Button variant="quiet" onClick={() => void press(end)}>
            Close the room
          </Button>
        </div>
        {!room.isStarted && <OtherWaysIn code={room.code} />}
      </section>
      {room.isStarted ? <RoomPaper room={room} hasWords={hasWords} /> : <Invitation code={room.code} />}
    </div>
  );
}

/** The big screen. The host's key rides in the hash. */
export default function Room() {
  const hostKey = useLocation().hash.slice(1);
  const room = useQuery(api.rooms.forHost, hostKey === "" ? "skip" : { hostKey });

  return (
    <Page title="Look together" width="wide">
      {hostKey === "" || room === null ? (
        <NoRoom wasClosed={hostKey !== ""} />
      ) : room === undefined ? (
        <>
          <Skeleton shape="sheet" />
          <SlowNote>This is taking longer than usual. Check your connection.</SlowNote>
        </>
      ) : (
        <OpenedRoom key={hostKey} room={room} hostKey={hostKey} />
      )}
    </Page>
  );
}
