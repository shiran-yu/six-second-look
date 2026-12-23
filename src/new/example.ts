// A made-up resume and a posting that goes with it, for visitors without a resume at hand.
// The person, the employers and the job are invented. scripts/build-example-resume.ts draws the PDF.

import { PageProblem } from "./problem.ts";

export const EXAMPLE_POSTING = `Management Accountant
Company: Harrowell Homeware

We make kitchenware and sell it in our own shops and online. You would join a finance team of six and report to the finance director.

What you will do
- Run the month-end close and the balance sheet reconciliations
- Lead budgeting and variance analysis with the heads of department
- Keep the cash flow forecasting up to date

What we ask for
- ACCA or CIMA qualified
- Advanced Excel and good Power BI
- Experience with NetSuite`;

export async function fetchExampleResume(): Promise<File> {
  try {
    const response = await fetch("/made-up-resume.pdf");
    if (!response.ok) throw new Error(`The made-up resume answered ${response.status}`);
    return new File([await response.blob()], "made-up-resume.pdf", { type: "application/pdf" });
  } catch {
    throw new PageProblem("The made-up resume did not load. Check your connection and try again.");
  }
}
