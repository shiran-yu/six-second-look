import { SideBySide } from "../results/Comparison.tsx";
import { changedExample } from "../results/changedExample.ts";
import { Button, Page } from "../ui/index.ts";
import "../results/results.css";

/** What an owner sees after testing a changed page, shown on made-up answers. */
export default function BeforeAndAfter() {
  return (
    <Page title="Before and after">
      <div className="stack stack--loose">
        <div className="stack">
          <h1>Before and after</h1>
          <p className="lede">
            The job asked for Power BI and NetSuite. Maren uses both and had not said so. Two sentences
            were changed, and new people took the look.
          </p>
          <p>
            <strong>This is an example.</strong> The resume and all eight answers are made up, to show
            what you get when you test a changed page.
          </p>
        </div>
        <section className="results-example stack">
          <SideBySide results={changedExample.now} {...changedExample} />
        </section>
        <div className="cluster">
          <Button to="/new">Test your own resume</Button>
          <Button variant="quiet" to="/">
            Take the look yourself
          </Button>
        </div>
      </div>
    </Page>
  );
}
