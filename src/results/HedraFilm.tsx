import { useEffect, useState } from "react";
import { useAction, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Button, Notice } from "../ui/index.ts";
import { problemSentence } from "./problem.ts";

/** The summary as a film rendered by Hedra. Shows nothing unless Hedra can render or has rendered. */
export function HedraFilm({ ownerKey }: { ownerKey: string }) {
  const askAvailable = useAction(api.verdicts.available);
  const startRender = useAction(api.verdicts.render);
  const film = useQuery(api.verdicts.get, { ownerKey });
  const [canRender, setCanRender] = useState(false);
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    askAvailable({ ownerKey }).then(
      ({ state }) => {
        if (current) setCanRender(state === "ready");
      },
      () => {
        // No answer means no button.
      },
    );
    return () => {
      current = false;
    };
  }, [askAvailable, ownerKey]);

  if (film === undefined) return null;

  const rendering = film !== null && (film.status === "speaking" || film.status === "filming");
  const failed = film !== null && film.status === "failed";
  // A page gets one film, so a failed one is not offered again.
  const canStart = canRender && film === null;

  const render = async () => {
    setStarting(true);
    setProblem(null);
    try {
      await startRender({ ownerKey });
    } catch (error) {
      setProblem(problemSentence(error, "The film could not be started. Try again in a minute."));
    } finally {
      setStarting(false);
    }
  };

  return (
    <>
      {film !== null && film.status === "ready" && film.videoUrl !== null && (
        <figure className="results-film stack stack--tight">
          <video controls playsInline preload="metadata" src={film.videoUrl} />
          <figcaption className="muted">Rendered by Hedra from the numbers on this page.</figcaption>
        </figure>
      )}
      {rendering && <p role="status">Hedra is rendering the film. It appears here when done.</p>}
      {failed && <Notice tone="problem">Hedra could not make the film.</Notice>}
      {canStart && (
        <div className="cluster">
          <Button variant="quiet" onClick={() => void render()} busy={starting}>
            Film it with Hedra
          </Button>
          <span className="muted">Hedra renders a short film from these numbers.</span>
        </div>
      )}
      {problem !== null && <Notice tone="problem">{problem}</Notice>}
    </>
  );
}
