import { Fragment, useState } from "react";
import { Button } from "../ui/index.ts";
import { Replay, canReplay } from "./Replay.tsx";
import type { ReplayProps } from "./Replay.tsx";
import type { AnswerRow } from "./types.ts";

const callWords = { yes: "Yes", maybe: "Maybe", no: "No" } as const;
const timeOfDay = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const dayOfYear = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

// Kept short so that five columns fit a phone: the time today, the day before that.
function whenWords(at: number): string {
  const moment = new Date(at);
  const isToday = moment.toDateString() === new Date().toDateString();
  return isToday ? timeOfDay.format(moment) : dayOfYear.format(moment);
}

export interface AnswersTableProps extends Pick<ReplayProps, "page" | "imageUrl"> {
  /** Newest first. */
  answers: AnswerRow[];
  highlightAnswerId: string | undefined;
  showSamples: boolean;
  playedId: string | null;
  onPlay: (answerId: string) => void;
}

export function AnswersTable({
  answers,
  highlightAnswerId,
  showSamples,
  playedId,
  onPlay,
  page,
  imageUrl,
}: AnswersTableProps) {
  // Rows that were not here when the page opened arrive with a short flash.
  const [answerIdsAtOpen] = useState(
    () => new Set<string>(answers.map((answer) => answer.answerId)),
  );
  const rows = answers.filter((answer) => showSamples || !answer.isSample);

  if (rows.length === 0) {
    return <p className="results-waiting">Waiting for the first answer. It appears here by itself.</p>;
  }

  return (
    <div className="stack stack--tight">
      <div className="table-scroll">
        <table className="table results-answers">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Job</th>
              <th scope="col">Hits</th>
              <th scope="col">Wrong picks</th>
              <th scope="col">Call</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((answer) => {
              const isOwn = answer.answerId === highlightAnswerId;
              const rowClasses = [
                answer.isSample ? "is-sample" : "",
                isOwn ? "is-own" : "",
                answerIdsAtOpen.has(answer.answerId) ? "" : "is-new",
              ].filter((name) => name !== "");
              return (
                <Fragment key={answer.answerId}>
                  <tr className={rowClasses.join(" ")}>
                    <td>
                      {answer.isSample ? (
                        "sample"
                      ) : isOwn ? (
                        "You"
                      ) : (
                        <time dateTime={new Date(answer.at).toISOString()}>
                          {whenWords(answer.at)}
                        </time>
                      )}
                    </td>
                    <td>{answer.roleCorrect ? "Right" : "Wrong"}</td>
                    <td className="figure">{answer.hits}</td>
                    <td className="figure">{answer.falseAlarms}</td>
                    <td>{callWords[answer.call]}</td>
                  </tr>
                  {answer.words !== null && (
                    <tr className="results-words">
                      <td colSpan={5}>
                        <q>{answer.words}</q>
                        {canReplay(answer.arrivals) && playedId !== answer.answerId && (
                          <Button variant="quiet" onClick={() => onPlay(answer.answerId)}>
                            Play it back
                          </Button>
                        )}
                        {playedId === answer.answerId && (
                          <Replay page={page} arrivals={answer.arrivals} imageUrl={imageUrl} />
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted results-note">
        Hits are tested terms that were remembered. Wrong picks are terms that were tapped or named
        but were never on the page.
        {rows.some((answer) => answer.words !== null) &&
          " A quote is what the person typed or said before seeing any terms."}
      </p>
    </div>
  );
}
