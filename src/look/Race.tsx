import { useState } from "react";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "../../convex/_generated/api";
import { RACE_KEY_START } from "../../shared/robot.ts";
import { randomKey } from "../session.ts";
import { Button } from "../ui/index.ts";
import { RUNNERS, race, raceWords } from "./race.ts";
import type { RaceAnswer } from "./race.ts";
import "./race.css";

/** Tries to get one page twice, on an example and with a ticket of its own. */
export function Race({ slug }: { slug: string }) {
  const begin = useMutation(api.looks.begin);
  const [answers, setAnswers] = useState<readonly RaceAnswer[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const start = async () => {
    setIsRunning(true);
    setProblem(null);
    setAnswers([]);
    try {
      // A key of its own, so that the visitor's own look stays as it is.
      const { ticket } = await begin({ slug, reviewerKey: `${RACE_KEY_START}${randomKey()}` });
      await race(ticket, (answer) => setAnswers((before) => [...before, answer]));
    } catch (error) {
      setProblem(error instanceof ConvexError ? String(error.data) : "No answer came. Check your connection and try again.");
    }
    setIsRunning(false);
  };

  const isOver = !isRunning && answers.length > 0;
  return (
    <div className="stack race">
      <p>
        A new ticket for a made-up resume, and {RUNNERS} requests with it at the same moment. The
        server hands the page to one of them.
      </p>
      <Button variant="quiet" busy={isRunning} onClick={() => void start()}>
        Try to get it twice
      </Button>
      {(isRunning || answers.length > 0) && (
        <ol className="race__answers" role="list" aria-hidden="true">
          {Array.from({ length: RUNNERS }, (_, index) => {
            const answer = answers[index];
            const tone = answer === undefined ? "is-waiting" : answer === 200 ? "is-page" : "";
            return (
              <li key={index} className={tone}>
                {answer === undefined ? "" : (answer ?? "none")}
              </li>
            );
          })}
        </ol>
      )}
      <p role="status" className="race__words">
        {problem ?? (isOver ? raceWords(answers) : "")}
      </p>
    </div>
  );
}
