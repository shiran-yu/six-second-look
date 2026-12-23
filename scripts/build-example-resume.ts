// Draws the made-up resume that visitors can try on /new, as a PDF with real text, and a second one
// to try "Test a new version" with: the same page after its owner added two tools the posting asks for.
// Run after changing it: node scripts/build-example-resume.ts
// The person, the employers, the school and the towns are invented. The matching posting is in
// src/new/example.ts, and tests/unit/new-example.test.ts checks the two together.

import { writeFileSync } from "node:fs";
import { column } from "./demo/layout.ts";
import type { Layout, Style } from "./demo/layout.ts";

type Wording = { profile: string; monthEnd: string }; // what differs between the two

const first: Wording = {
  profile:
    "Accountant with ten years in food and retail companies. I like a ledger that explains itself, and I am the one who asks why a number moved.",
  monthEnd: "Own the month-end close for four companies, now done in five days instead of nine.",
};
const second: Wording = {
  profile:
    "Accountant with ten years in food and retail companies. I build the Power BI reports that show the directors why a number moved.",
  monthEnd: "Own the month-end close for four companies in NetSuite, in five days instead of nine.",
};

function accountant({ profile, monthEnd }: Wording): Layout {
  const layout: Layout = {
    face: "sans",
    width: 595,
    height: 842,
    bodySize: 11.5,
    leading: 1.45,
    lines: [],
    blocks: [],
    dots: [],
  };
  const page = column(layout, 50, 495, 48);
  const body: Style = { size: 11.5 };
  const dates: Style = { size: 11 };
  const heading = (words: string): void => {
    page.space(12);
    page.text(words, { size: 11.5, bold: true });
    page.rule(0.4);
    page.space(6);
  };
  const job = (role: string, when: string, employer: string, points: readonly string[]): void => {
    page.row(role, { size: 12, bold: true }, when, dates);
    page.text(employer, body);
    page.space(2);
    page.bullets(points, body);
    page.space(8);
  };

  page.text("Maren Oakfield", { size: 24, bold: true });
  page.text(
    "Tarnley \u00b7 020 7946 0102 \u00b7 maren.oakfield@example.com \u00b7 www.example.com/maren",
    { size: 11 },
  );

  heading("Profile");
  page.text(profile, body);

  heading("Experience");
  job("Accountant", "2021 \u2013 now", "Bright Hollow Foods, Tarnley", [
    monthEnd,
    "Prepare balance sheet reconciliations and clear old items every quarter.",
    "Built the cash flow forecasting in Excel that the directors read each Monday.",
    "Moved the bookkeeping of two companies from spreadsheets to Xero.",
    "Prepare VAT returns and answer the questions of the external auditors.",
  ]);
  job("Assistant Accountant", "2018 \u2013 2021", "Lowmere Garden Centres, Wexcombe", [
    "Ran payroll for 60 people in Sage.",
    "Handled accounts payable for 140 suppliers and cut late payments by a third.",
    "Matched the daily takings of five shops to the bank.",
  ]);
  job("Accounts Assistant", "2016 \u2013 2018", "Fennimoor Joinery, Wexcombe", [
    "Raised sales invoices and followed up the ones that were overdue.",
    "Looked after petty cash and expense claims.",
  ]);
  page.space(-8);

  heading("Qualifications");
  page.row("ACCA", body, "2021", dates);
  page.row("BSc Accounting and Finance, University of Tarnley", body, "2016", dates);

  heading("Languages");
  page.text("English, Danish", body);

  heading("Outside work");
  page.text("Treasurer of a rowing club. Second to last in every race.", body);
  return layout;
}

// The fonts write the en dash and the middle dot as these bytes.
function pdfString(text: string): string {
  const written = text
    .replace(/[\\()]/g, "\\$&")
    .replaceAll("\u2013", "\\226")
    .replaceAll("\u00b7", "\\267");
  if (/[^ -~]/.test(written)) throw new Error(`A character has no byte here: "${text}"`);
  return `(${written})`;
}

function number(value: number): string {
  return String(Math.round(value * 100) / 100);
}

// A PDF counts up from the bottom of the page, the layout counts down from the top.
function drawing({ height, lines, blocks, dots }: Layout): string {
  return [
    ...blocks.map(
      (block) =>
        `${1 - block.tint} g ${number(block.x)} ${number(height - block.y - block.height)} ${number(block.width)} ${number(block.height)} re f`,
    ),
    "0 g 0 G 1 J",
    // A line without length and with round ends is a dot.
    ...dots.map(({ x, y, radius }) => {
      const at = `${number(x)} ${number(height - y)}`;
      return `${number(2 * radius)} w ${at} m ${at} l S`;
    }),
    "BT",
    ...lines.map(
      ({ text, x, y, style }) =>
        `/${style.bold === true ? "Bold" : "Plain"} ${style.size} Tf 1 0 0 1 ${number(x)} ${number(height - y)} Tm ${pdfString(text)} Tj`,
    ),
    "ET",
  ].join("\n");
}

function pdfOf(layout: Layout): string {
  const content = drawing(layout);
  const font = (name: string): string =>
    `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R /Lang (en-GB) >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${layout.width} ${layout.height}] /Contents 4 0 R /Resources << /Font << /Plain 5 0 R /Bold 6 0 R >> >> >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    font("Helvetica"),
    font("Helvetica-Bold"),
    "<< /Title (Maren Oakfield, a made-up resume) >>",
  ];

  let file = "%PDF-1.4\n";
  const starts: string[] = [];
  for (const [index, object] of objects.entries()) {
    starts.push(`${String(file.length).padStart(10, "0")} 00000 n \n`);
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const tableStart = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${starts.join("")}`;
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${tableStart}\n%%EOF\n`;
  return file;
}

for (const [name, wording] of [
  ["made-up-resume.pdf", first],
  ["made-up-resume-2.pdf", second],
] as const) {
  const file = pdfOf(accountant(wording));
  // Every character is one byte, so the lengths and places above are right.
  writeFileSync(new URL(`../public/${name}`, import.meta.url), file, "latin1");
  console.log(`public/${name}: ${file.length} bytes`);
}
