// The made-up resume before and after two of its sentences were changed, with made-up answers.
// The terms and their places are what the app finds on public/made-up-resume.pdf and -2.pdf.

import { pairTerms } from "../../shared/compare.ts";
import type { TermKind } from "../../shared/score.ts";
import type { FractionalBox } from "../ui/index.ts";

const PEOPLE = 4;
const A4 = { pageWidth: 595, pageHeight: 842 };

type Tested = { label: string; kind: TermKind; remembered: number; box: FractionalBox | null };

const at = (x: number, y: number, width: number): FractionalBox => ({ x, y, width, height: 0.015 });
const term = (label: string, remembered: number, box: FractionalBox): Tested => ({
  label,
  kind: "target",
  remembered,
  box: remembered > 0 ? box : null,
});
const absent = (label: string, remembered = 0): Tested => ({ label, kind: "decoy", remembered, box: null });

const BEFORE = [
  term("month-end close", 2, at(0.179, 0.284, 0.143)),
  term("ACCA", 1, at(0.084, 0.628, 0.054)),
  term("balance sheet reconciliations", 0, at(0.176, 0.304, 0.248)),
  term("cash flow forecasting", 1, at(0.177, 0.324, 0.18)),
  term("Excel", 2, at(0.383, 0.324, 0.047)),
  term("Accounts Assistant", 0, at(0.084, 0.505, 0.188)),
  term("Lowmere Garden Centres", 1, at(0.084, 0.413, 0.222)),
  absent("NetSuite"),
  absent("Power BI", 1),
];

const NOW = [
  term("NetSuite", 2, at(0.513, 0.284, 0.074)),
  term("Power BI", 3, at(0.652, 0.161, 0.078)),
  term("ACCA", 1, at(0.084, 0.628, 0.054)),
  term("month-end close", 2, at(0.179, 0.284, 0.143)),
  term("balance sheet reconciliations", 1, at(0.176, 0.304, 0.248)),
  term("cash flow forecasting", 0, at(0.177, 0.324, 0.18)),
  term("Excel", 1, at(0.383, 0.324, 0.047)),
];

export const changedExample = {
  now: { ...A4, realCount: PEOPLE, summary: { realCount: PEOPLE, roleCorrectCount: 3, callYesCount: 2 } },
  comparison: {
    before: { ...A4, answered: PEOPLE, realCount: PEOPLE, roleCorrectCount: 2, callYesCount: 1 },
    isSameJob: true,
    terms: pairTerms(BEFORE, NOW),
  },
  images: { before: "/example-before.webp", now: "/example-now.webp" },
};
