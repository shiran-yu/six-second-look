import { useEffect, useRef } from "react";
import { Button } from "../ui/index.ts";
import type { Reveal } from "./types.ts";
import { rememberedWords } from "./words.ts";

/** After a look at a real person's page: numbers only, the page does not come back. */
export function Thanks({ reveal }: { reveal: Reveal }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="stack stack--loose">
      <section className="stack">
        <p className="eyebrow">Your answers are in</p>
        <h1 ref={heading} className="look-verdict look-focus" tabIndex={-1}>
          Thank you. That helps them.
        </h1>
        <p className="lede">{rememberedWords(reveal)}</p>
        <p className="muted">Other things you wrote are not scored.</p>
        <p>
          {reveal.roleCorrect
            ? `You picked the job they are going for, ${reveal.roleAnswer}.`
            : `They are going for ${reveal.roleAnswer}. You picked another job, which is useful for them to know.`}
        </p>
        <p className="muted">
          The owner sees your answers without a name, including anything you wrote or said. The page
          itself stays closed.
        </p>
      </section>
      <section className="stack">
        <h2>What would someone remember of yours?</h2>
        <Button to="/new">Test your own resume</Button>
      </section>
    </div>
  );
}
