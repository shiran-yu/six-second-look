import type { Results } from "./types.ts";
import { comparisonGroups, longDate, nothingToCompare } from "./words.ts";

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
        Remembered terms with the biggest gain come first.
      </p>
      <div className="table-scroll">
        <table className="table results-comparison">
          <thead>
            <tr>
              <td />
              <th scope="col">Before</th>
              <th scope="col">Now</th>
            </tr>
          </thead>
          {comparisonGroups(before, now, terms).map(({ heading, rows }) => (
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
    </>
  );
}
