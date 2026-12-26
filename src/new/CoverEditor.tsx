import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { Button, Sheet } from "../ui/index.ts";
import { boxBetween, slideOntoPage } from "./boxes.ts";
import type { Box, Point } from "./boxes.ts";
import { paintCoveredPage } from "./canvas.ts";

export interface Cover {
  id: string;
  box: Box;
}

export interface CoverEditorProps {
  picture: HTMLCanvasElement;
  covers: Cover[];
  onChange: (covers: Cover[]) => void;
}

interface Gesture {
  action: "draw" | "move" | "resize";
  coverId: string;
  from: Point;
  original: Box;
  box: Box;
}

// All in pixels of the page picture.
const SMALLEST_SIDE = 8;
const KEY_STEP = 5;
const NEW_COVER = { width: 220, height: 30 };
const NEW_COVER_STEP = 24;
const NEW_COVER_SLOTS = 5;

let coversMade = 0;

export function newCover(box: Box): Cover {
  coversMade++;
  return { id: `cover-${coversMade}`, box };
}

function resizedTo(box: Box, width: number, height: number, page: HTMLCanvasElement): Box {
  return {
    ...box,
    width: Math.min(page.width - box.x, Math.max(SMALLEST_SIDE, width)),
    height: Math.min(page.height - box.y, Math.max(SMALLEST_SIDE, height)),
  };
}

export function CoverEditor({ picture, covers, onChange }: CoverEditorProps) {
  const helpId = useId();
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const addButton = useRef<HTMLDivElement>(null);
  const coverElements = useRef(new Map<string, HTMLDivElement>());
  const focusNext = useRef<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gesture, setGesture] = useState<Gesture | null>(null);

  const shown = covers.map((cover) =>
    gesture?.coverId === cover.id ? { ...cover, box: gesture.box } : cover,
  );
  if (gesture?.action === "draw") shown.push({ id: gesture.coverId, box: gesture.box });

  // What is seen here is painted by the same function as the picture that is sent.
  useLayoutEffect(() => {
    if (canvas.current === null) return;
    paintCoveredPage(
      canvas.current,
      picture,
      shown.map((cover) => cover.box),
    );
  });

  useEffect(() => {
    if (focusNext.current === null) return;
    coverElements.current.get(focusNext.current)?.focus();
    focusNext.current = null;
  }, [covers]);

  const pointOf = (event: PointerEvent): Point => {
    const frame = surface.current?.getBoundingClientRect();
    if (frame === undefined) return { x: 0, y: 0 };
    const x = ((event.clientX - frame.left) / frame.width) * picture.width;
    const y = ((event.clientY - frame.top) / frame.height) * picture.height;
    return {
      x: Math.min(picture.width, Math.max(0, x)),
      y: Math.min(picture.height, Math.max(0, y)),
    };
  };

  const boxAt = (point: Point, { action, from, original }: Gesture): Box => {
    if (action === "draw") return boxBetween(from, point);
    const right = point.x - from.x;
    const down = point.y - from.y;
    if (action === "move") {
      return slideOntoPage({ ...original, x: original.x + right, y: original.y + down }, picture);
    }
    return resizedTo(original, original.width + right, original.height + down, picture);
  };

  const begin = (event: PointerEvent, action: "move" | "resize", cover: Cover) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    surface.current?.setPointerCapture(event.pointerId);
    coverElements.current.get(cover.id)?.focus({ preventScroll: true });
    setGesture({
      action,
      coverId: cover.id,
      from: pointOf(event),
      original: cover.box,
      box: cover.box,
    });
  };

  const beginDrawing = (event: PointerEvent) => {
    // A finger on the page scrolls it. Touch users add a box with the button.
    if (event.button !== 0 || event.pointerType === "touch") return;
    surface.current?.setPointerCapture(event.pointerId);
    const from = pointOf(event);
    const { id, box } = newCover(boxBetween(from, from));
    setSelectedId(null);
    setGesture({ action: "draw", coverId: id, from, original: box, box });
  };

  const drag = (event: PointerEvent) => {
    if (gesture !== null) setGesture({ ...gesture, box: boxAt(pointOf(event), gesture) });
  };

  const finish = (event: PointerEvent) => {
    if (gesture === null) return;
    const box = boxAt(pointOf(event), gesture);
    setGesture(null);
    if (gesture.action === "draw") {
      // A click without a drag draws nothing.
      if (box.width < SMALLEST_SIDE || box.height < SMALLEST_SIDE) return;
      focusNext.current = gesture.coverId;
      onChange([...covers, { id: gesture.coverId, box }]);
      return;
    }
    const { original } = gesture;
    const changed =
      box.x !== original.x ||
      box.y !== original.y ||
      box.width !== original.width ||
      box.height !== original.height;
    if (changed) replace(gesture.coverId, box);
  };

  const replace = (id: string, box: Box) => {
    onChange(covers.map((cover) => (cover.id === id ? { id, box } : cover)));
  };

  const add = () => {
    const x = (picture.width - NEW_COVER.width) / 2;
    const y = picture.height * 0.08 + (covers.length % NEW_COVER_SLOTS) * NEW_COVER_STEP;
    const cover = newCover(slideOntoPage({ x, y, ...NEW_COVER }, picture));
    focusNext.current = cover.id;
    onChange([...covers, cover]);
  };

  const remove = (id: string) => {
    const index = covers.findIndex((cover) => cover.id === id);
    const left = covers.filter((cover) => cover.id !== id);
    const neighbour = left[Math.min(index, left.length - 1)];
    if (neighbour === undefined) {
      setSelectedId(null);
      addButton.current?.querySelector("button")?.focus();
    } else {
      focusNext.current = neighbour.id;
    }
    onChange(left);
  };

  const pressKey = (event: KeyboardEvent, { id, box }: Cover) => {
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      remove(id);
      return;
    }
    const right = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const down = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (right === 0 && down === 0) return;
    event.preventDefault();
    const acrossBy = right * KEY_STEP;
    const downBy = down * KEY_STEP;
    replace(
      id,
      event.shiftKey
        ? resizedTo(box, box.width + acrossBy, box.height + downBy, picture)
        : slideOntoPage({ ...box, x: box.x + acrossBy, y: box.y + downBy }, picture),
    );
  };

  return (
    <div className="split">
      <div className="stack">
        <p id={helpId}>
          Drag a box to move it, or pull its corner to resize it. With a mouse, drag on the page to
          draw a new one. With a keyboard, the arrow keys move a box, Shift with the arrow keys
          resizes it, and Delete removes it.
        </p>
        <div className="cluster">
          <div ref={addButton}>
            <Button variant="quiet" onClick={add}>
              Add a box
            </Button>
          </div>
          <Button
            variant="quiet"
            disabled={selectedId === null}
            onClick={() => selectedId !== null && remove(selectedId)}
          >
            Delete this box
          </Button>
        </div>
        <p className="muted" role="status">
          {covers.length === 1 ? "1 box on the page" : `${covers.length} boxes on the page`}
        </p>
      </div>
      <Sheet pageWidth={picture.width} pageHeight={picture.height}>
        <div
          ref={surface}
          className="cover-surface"
          onPointerDown={beginDrawing}
          onPointerMove={drag}
          onPointerUp={finish}
          onPointerCancel={() => setGesture(null)}
        >
          <canvas
            ref={canvas}
            className="cover-surface__page"
            role="img"
            aria-label="Page one of your resume, with the covered parts in black"
          />
          {shown.map((cover, index) => (
            <div
              key={cover.id}
              ref={(element) => {
                if (element === null) return;
                coverElements.current.set(cover.id, element);
                return () => {
                  coverElements.current.delete(cover.id);
                };
              }}
              className={cover.id === selectedId ? "cover cover--selected" : "cover"}
              role="group"
              tabIndex={0}
              aria-label={`Box ${index + 1} of ${shown.length}`}
              aria-describedby={helpId}
              style={{
                left: `${(cover.box.x / picture.width) * 100}%`,
                top: `${(cover.box.y / picture.height) * 100}%`,
                width: `${(cover.box.width / picture.width) * 100}%`,
                height: `${(cover.box.height / picture.height) * 100}%`,
              }}
              onFocus={() => setSelectedId(cover.id)}
              onKeyDown={(event) => pressKey(event, cover)}
              onPointerDown={(event) => begin(event, "move", cover)}
            >
              <span
                className="cover__corner"
                onPointerDown={(event) => begin(event, "resize", cover)}
              />
            </div>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
