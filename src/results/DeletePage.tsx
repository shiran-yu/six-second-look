import { useEffect, useRef, useState } from "react";
import { Button, Notice, SlowNote } from "../ui/index.ts";
import { longDate } from "./words.ts";

export interface DeletePageProps {
  expiresAt: number;
  deleting: boolean;
  problem: string | null;
  onDelete: () => void;
}

export function DeletePage({ expiresAt, deleting, problem, onDelete }: DeletePageProps) {
  const [confirming, setConfirming] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const confirmStep = useRef<HTMLDivElement>(null);

  // The button that was pressed is gone, so focus moves to the question that replaced it.
  useEffect(() => {
    if (confirming) confirmStep.current?.focus();
  }, [confirming]);

  const keep = () => {
    setConfirming(false);
    heading.current?.focus();
  };

  return (
    <section className="stack">
      <h2 ref={heading} tabIndex={-1}>
        Deletion
      </h2>
      <p>The page image and every answer are deleted on {longDate.format(expiresAt)}.</p>
      {confirming ? (
        <div ref={confirmStep} className="results-confirm stack" tabIndex={-1}>
          <p>
            <strong>Delete the page and every answer now?</strong> The review link stops working
            and nothing can be brought back. If you tested a new version of this page, it loses its
            comparison.
          </p>
          <div className="cluster">
            <Button onClick={onDelete} busy={deleting}>
              Delete everything
            </Button>
            <Button variant="quiet" onClick={keep} disabled={deleting}>
              Keep it
            </Button>
          </div>
          {deleting && <SlowNote />}
        </div>
      ) : (
        <Button variant="quiet" onClick={() => setConfirming(true)}>
          Delete now
        </Button>
      )}
      {problem !== null && <Notice tone="problem">{problem}</Notice>}
    </section>
  );
}
