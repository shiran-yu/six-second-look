import { Mark, Sheet } from "../ui/index.ts";
import type { FractionalBox } from "../ui/index.ts";
import { LABEL_SIZE, labelPlaces } from "./labelPlaces.ts";
import type { Results } from "./types.ts";
import { comparisonGroups, longDate, nothingToCompare, sheetsWords, stuckTerms } from "./words.ts";
import type { ComparisonGroup } from "./words.ts";

/** The counts of this version beside those of the one before. Nothing on a first version. */
export function Comparison({ results }: { results: Results }) {
  const { comparison } = results;
  if (comparison === null) return null;

  return (
    <section className="stack">
      <h3>Compared with the version before</h3>
      {comparison === "deleted" ? (
        <p>The version before has been deleted, so there is nothing to compare with.</p>
      ) : (
        <>
          <SideBySide results={results} comparison={comparison} />
          <p className="muted">
            The version before is deleted on {longDate.format(comparison.expiresAt)}, and this
            comparison goes with it.
          </p>
        </>
      )}
    </section>
  );
}

interface SideBySideProps {
  results: Results;
  comparison: Exclude<Results["comparison"], "deleted" | null>;
}

function SideBySide({ results, comparison }: SideBySideProps) {
  const { before, isSameJob, terms } = comparison;
  const now = { ...results.summary, answered: results.realCount };
  const waiting = nothingToCompare(before, now);
  if (waiting !== null) return <p>{waiting}</p>;

  const [wholePage, ...termGroups] = comparisonGroups(before, now, terms);
  const stuckBefore = stuckTerms(terms.flatMap((pair) => pair.before ?? []));
  const stuckNow = stuckTerms(terms.flatMap((pair) => pair.now ?? []));
  const hasSheets = stuckBefore !== null && stuckNow !== null;

  return (
    <>
      {!isSameJob && (
        <p>
          The two versions were tested for different jobs, so "Picked the right job" and "Would call"
          are not the same questions.
        </p>
      )}
      <p className="muted">
        The two versions are meant for different people, so a small difference can be chance.
      </p>
      {hasSheets && (
        <figure className="stack stack--tight">
          <div
            className="results-sheets"
            role="img"
            aria-label={sheetsWords(stuckBefore.length, stuckNow.length)}
          >
            <StuckSheet name="Before" page={before} terms={stuckBefore} />
            <StuckSheet name="Now" page={{ ...results, realCount: now.realCount }} terms={stuckNow} />
          </div>
          <figcaption className="muted results-note">
            Only the tested terms that someone remembered, each near its place on the page. The
            stronger the yellow, the larger the share of people who remembered it.
          </figcaption>
        </figure>
      )}
      {wholePage !== undefined && <CountsTable groups={[wholePage]} />}
      {/* Without the sheets the terms would be nowhere in sight, so the list starts open. */}
      <details className="results-by-term" open={!hasSheets}>
        <summary>Every tested term, before and now</summary>
        <p className="muted">Remembered terms with the biggest gain come first.</p>
        <CountsTable groups={termGroups} />
      </details>
    </>
  );
}

interface StuckSheetProps {
  name: string;
  page: { pageWidth: number; pageHeight: number; realCount: number };
  terms: readonly { label: string; remembered: number; box: FractionalBox }[];
}

/** An empty sheet with the remembered terms written where they stand on the page. */
function StuckSheet({ name, page, terms }: StuckSheetProps) {
  return (
    <div className="stack stack--tight">
      <p>
        <strong>{name}</strong>
        {terms.length === 0 && ": no tested term was remembered"}
      </p>
      <Sheet pageWidth={page.pageWidth} pageHeight={page.pageHeight}>
        {labelPlaces(terms, page.pageWidth / page.pageHeight).map(({ label, remembered, x, y }) => (
          <span
            key={label}
            className="results-sheets__label"
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, fontSize: `${LABEL_SIZE * 100}cqw` }}
          >
            <Mark tone="remembered" strength={remembered / page.realCount}>
              {label}
            </Mark>
          </span>
        ))}
      </Sheet>
    </div>
  );
}

function CountsTable({ groups }: { groups: readonly ComparisonGroup[] }) {
  return (
    <div className="table-scroll">
      <table className="table results-comparison">
        <thead>
          <tr>
            <td />
            <th scope="col">Before</th>
            <th scope="col">Now</th>
          </tr>
        </thead>
        {groups.map(({ heading, rows }) => (
          <tbody key={heading}>
            <tr>
              <th scope="rowgroup" colSpan={3}>
                {heading}
              </th>
            </tr>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td className="figure">{row.before}</td>
                <td className="figure">{row.now}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
