import { useState } from "react";
import { Button } from "../ui/index.ts";
import { drawPicture } from "./picture.ts";
import type { StuckPicture } from "./picture.ts";

const NAME = "what-stuck.png";

// On a phone a file is hard to find again, so there the picture goes to an app.
function canShare(file: File): boolean {
  return window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] }) === true;
}

/** The blank page as a picture to keep or send. */
export function SavePicture({ picture }: { picture: StuckPicture }) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const press = async () => {
    setIsDrawing(true);
    setProblem(null);
    try {
      const file = new File([await drawPicture(picture)], NAME, { type: "image/png" });
      if (canShare(file)) await navigator.share({ files: [file] });
      else {
        const address = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = address;
        link.download = NAME;
        link.click();
        setTimeout(() => URL.revokeObjectURL(address), 10_000);
      }
    } catch (error) {
      const wasClosed = error instanceof DOMException && error.name === "AbortError";
      if (!wasClosed) setProblem("The picture could not be made. Take a screenshot instead.");
    }
    setIsDrawing(false);
  };

  return (
    <>
      <Button variant="quiet" busy={isDrawing} onClick={() => void press()}>
        Save as a picture
      </Button>
      {problem !== null && <p role="alert">{problem}</p>}
    </>
  );
}
