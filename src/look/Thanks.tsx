import { useEffect, useRef } from "react";
import { Button } from "../ui/index.ts";
import { isNotReached } from "./types.ts";
import type { Reveal } from "./types.ts";
import { extrasWords, notReachedWords, rememberedWords } from "./words.ts";

/** After a look at a real person's page: numbers only, the page does not come back. */
export function Thanks({ reveal }: { reveal: Reveal }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  const extras = reveal.terms.filter((term) => term.kind === "extra");
  const notReached = notReachedWords(reveal.terms.filter(isNotReached).length);

  return (
    <div className="stack stack--loose">
      <section className="stack">
        <p className="eyebrow">Your answers are in</p>
        <h1 ref={heading} className="look-verdict look-focus" tabIndex={-1}>
          Thank you. That helps them.
        </h1>
        <p className="lede">{rememberedWords(reveal)}</p>
        {notReached !== null && <p>{notReached}</p>}
        {extras.length > 0 && <p>{extrasWords(extras.map((term) => term.label))}</p>}
        <p className="muted">The name and other words you wrote are not scored.</p>
        <p>
          {reveal.roleCorrect
            ? `You picked the job they are going for, ${reveal.roleAnswer}.`
            : `They are going for ${reveal.roleAnswer}. You picked another job, which is useful for them to know.`}
        </p>
        <p className="muted">
          The owner sees your answers without a name, including anything you wrote or said and
          how far you scrolled. The page itself does not open again for you.
        </p>
      </section>
      <section className="stack">
        <h2>What would someone remember of yours?</h2>
        <Button to="/new">Test your own resume</Button>
      </section>
    </div>
  );
}
