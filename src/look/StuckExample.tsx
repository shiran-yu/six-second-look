import { StuckLabels } from "../results/StuckLabels.tsx";
import type { StuckLabel } from "../results/StuckLabels.tsx";
import { Link, Sheet } from "../ui/index.ts";

const A4 = { pageWidth: 595, pageHeight: 842 };

// Made up, and from another trade than the examples, so it gives nothing of them away.
const TERMS: readonly StuckLabel[] = [
  { id: "close", label: "month-end close", box: { x: 0.14, y: 0.24, width: 0.2, height: 0.02 }, strength: 1 },
  { id: "payroll", label: "payroll", box: { x: 0.2, y: 0.47, width: 0.1, height: 0.02 }, strength: 1 },
  { id: "acca", label: "ACCA", box: { x: 0.12, y: 0.68, width: 0.1, height: 0.02 }, strength: 1 },
];

/** What the visitor will get: a page that is blank except for what stuck. */
export function StuckExample() {
  return (
    <figure className="look-example stack">
      <Sheet {...A4}>
        <StuckLabels {...A4} terms={TERMS} size={0.072} />
      </Sheet>
      <figcaption>
        What you get back: the page, blank except for what stuck. This one is an example.
      </figcaption>
      <p>
        <Link to="/both">Watch what the owner sees</Link>
      </p>
    </figure>
  );
}
