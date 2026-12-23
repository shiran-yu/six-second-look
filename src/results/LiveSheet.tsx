import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import { Sheet } from "../ui/index.ts";
import { StuckLabels } from "./StuckLabels.tsx";
import "./live-sheet.css";

export type LitPage = NonNullable<FunctionReturnType<typeof api.live.forOwner>>;

const LABEL_SIZE = 0.05; // a share of the sheet's width

/** An empty sheet on which each term appears near its place as a reader names it. */
export function LiveSheet({ page }: { page: LitPage }) {
  const names = page.terms.map(({ label }) => label).join(", ");
  let words = names === "" ? "Nothing from the page yet." : `Named so far: ${names}.`;
  if (page.isLocked) words = names === "" ? "They named none of the terms in full." : `Named from memory: ${names}.`;

  return (
    <figure className="live-sheet stack stack--tight">
      <Sheet pageWidth={page.pageWidth} pageHeight={page.pageHeight}>
        <StuckLabels
          terms={page.terms.map(({ termId, label, box }) => ({ id: termId, label, box, strength: 1 }))}
          pageWidth={page.pageWidth}
          pageHeight={page.pageHeight}
          size={LABEL_SIZE}
        />
      </Sheet>
      <figcaption role="status">{words}</figcaption>
    </figure>
  );
}
