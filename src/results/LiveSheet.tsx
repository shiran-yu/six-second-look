import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import { Sheet } from "../ui/index.ts";
import { BlankPaper } from "./BlankPaper.tsx";
import { StuckLabels, printedLabels } from "./StuckLabels.tsx";
import "./live-sheet.css";

export type LitPage = NonNullable<FunctionReturnType<typeof api.live.forExample>>;

const LABEL_SIZE = 0.066; // a share of the sheet's width

export interface LiveSheetProps {
  page: Pick<LitPage, "terms" | "printed" | "pageWidth" | "pageHeight"> & { isLocked?: boolean };
  /** Only for the owner: the page goes blank here too, and keeps a trace of its print. */
  imageUrl?: string | null;
  /** Takes the place of the line above the sheet. */
  caption?: string;
}

/** An empty sheet on which each term appears near its place as a reader names it. */
export function LiveSheet({ page, imageUrl = null, caption }: LiveSheetProps) {
  const names = [...page.terms, ...page.printed].map(({ label }) => label).join(", ");
  const placed = page.terms.flatMap(({ termId, label, box }) =>
    box === null ? [] : [{ id: termId, label, box, strength: 1 }],
  );
  const labels = {
    terms: [...placed, ...printedLabels(page.printed)],
    pageWidth: page.pageWidth,
    pageHeight: page.pageHeight,
    size: LABEL_SIZE,
  };
  let words = names === "" ? "Nothing from the page yet." : `Named so far: ${names}.`;
  if (page.isLocked) words = names === "" ? "They named none of the terms in full." : `Named from memory: ${names}.`;

  return (
    <figure className="live-sheet stack stack--tight">
      <figcaption role="status">{caption ?? words}</figcaption>
      {/* On a photo or a scan no term has a known place, and an empty sheet would say "nothing". */}
      {(labels.terms.length > 0 || names === "" || imageUrl !== null) && (
        <Sheet pageWidth={page.pageWidth} pageHeight={page.pageHeight} imageUrl={imageUrl ?? undefined}>
          {imageUrl === null ? <StuckLabels {...labels} /> : <BlankPaper {...labels} isOff={false} />}
        </Sheet>
      )}
    </figure>
  );
}
