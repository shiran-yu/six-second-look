import { useEffect, useRef, useState } from "react";
import { Sheet, SlowNote, StopwatchRing } from "../ui/index.ts";
import type { FetchedPage } from "./fetchPage.ts";
import { joinStretches, visibleStretch } from "./onScreen.ts";
import type { Stretch } from "./onScreen.ts";

const LOOK_MS = 6000;

export interface GlimpseProps {
  /** Null while the page is on its way. */
  page: FetchedPage | null;
  /** Draws the page smaller on a wide screen, so that most of it is in view without scrolling. */
  fitsWindow: boolean;
  /** Gets the part of the page that was on screen, or null when it is not known. */
  onDone: (onScreen: Stretch | null) => void;
  onImageError: () => void;
  onTabHidden: () => void;
}

/**
 * The timed look, at reading size: the person scrolls as in any opened file, and the clock stays.
 * The clock starts when the page is on screen, however long it took to arrive.
 */
export function Glimpse({ page, fitsWindow, onDone, onImageError, onTabHidden }: GlimpseProps) {
  const [deadline, setDeadline] = useState<number | null>(null);
  const pageArea = useRef<HTMLDivElement>(null);
  const onScreen = useRef<Stretch | null>(null);

  // Looked up on every frame, which covers scrolling, zooming and a turned phone. No frames run
  // while the tab is hidden. The clock covers a strip of the page, and that is ignored.
  useEffect(() => {
    if (deadline === null) return;
    let frame = 0;
    const note = () => {
      if (pageArea.current !== null) {
        const view = window.visualViewport;
        const screen = { top: view?.offsetTop ?? 0, height: view?.height ?? window.innerHeight };
        const visible = visibleStretch(pageArea.current.getBoundingClientRect(), screen);
        onScreen.current = joinStretches(onScreen.current, visible);
      }
      frame = requestAnimationFrame(note);
    };
    frame = requestAnimationFrame(note);
    return () => cancelAnimationFrame(frame);
  }, [deadline]);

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
    <div className={`look-glimpse${fitsWindow ? " look-glimpse--fitted" : ""}`}>
      <div className="look-glimpse__clock">
        <StopwatchRing
          deadline={deadline}
          durationMs={LOOK_MS}
          onDone={() => onDone(onScreen.current)}
          size="small"
        />
      </div>
      <div ref={pageArea} className="look-glimpse__page">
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
