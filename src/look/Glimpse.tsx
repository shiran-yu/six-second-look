import { useEffect, useState } from "react";
import { Sheet, StopwatchRing } from "../ui/index.ts";
import type { FetchedPage } from "./fetchPage.ts";
import { SlowNote } from "./SlowNote.tsx";

const LOOK_MS = 6000;

export interface GlimpseProps {
  /** Null while the page is on its way. */
  page: FetchedPage | null;
  onDone: () => void;
  onImageError: () => void;
  onTabHidden: () => void;
}

/**
 * The timed look, at reading size: the person scrolls as in any opened file, and the clock stays.
 * The clock starts when the page is on screen, however long it took to arrive.
 */
export function Glimpse({ page, onDone, onImageError, onTabHidden }: GlimpseProps) {
  const [deadline, setDeadline] = useState<number | null>(null);

  useEffect(() => {
    if (deadline === null) return;
    const noteWhenHidden = () => {
      if (document.hidden) onTabHidden();
    };
    noteWhenHidden();
    document.addEventListener("visibilitychange", noteWhenHidden);
    return () => document.removeEventListener("visibilitychange", noteWhenHidden);
  }, [deadline, onTabHidden]);

  return (
    <div className="look-glimpse">
      <div className="look-glimpse__clock">
        <StopwatchRing deadline={deadline} durationMs={LOOK_MS} onDone={onDone} size="small" />
      </div>
      <div className="look-glimpse__page">
        <Sheet
          pageWidth={page?.width ?? 210}
          pageHeight={page?.height ?? 297}
          imageUrl={page?.imageUrl}
          imageAlt="A resume, shown as a picture for six seconds"
          onImageLoad={() => setDeadline(performance.now() + LOOK_MS)}
          onImageError={onImageError}
        >
          {page === null && (
            <div className="look-glimpse__wait stack stack--tight">
              <p role="status">Getting the page</p>
              <SlowNote>
                Your connection is slow. The clock starts only when the page is on screen.
              </SlowNote>
            </div>
          )}
        </Sheet>
      </div>
    </div>
  );
}
