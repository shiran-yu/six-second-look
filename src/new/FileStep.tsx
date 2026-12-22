import { useState } from "react";
import type { ChangeEvent, DragEvent } from "react";

export interface FileStepProps {
  hasPage: boolean;
  /** Null before a file is chosen, and for the made-up resume. */
  fileName: string | null;
  onFile: (file: File) => void;
}

export function FileStep({ hasPage, fileName, onFile }: FileStepProps) {
  const [dragging, setDragging] = useState(false);

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file !== undefined) onFile(file);
    // The same file can be chosen again after a problem with it is fixed.
    event.target.value = "";
  };

  const dragOver = (event: DragEvent) => {
    event.preventDefault();
    setDragging(true);
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file !== undefined) onFile(file);
  };

  return (
    <label
      className={`file-drop${dragging ? " file-drop--over" : ""}${hasPage ? " file-drop--done" : ""}`}
      onDragOver={dragOver}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      <input
        className="visually-hidden"
        type="file"
        accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
        onChange={choose}
      />
      {hasPage && fileName !== null && <span className="file-drop__name">Using {fileName}</span>}
      <span className="file-drop__action">
        {hasPage ? "Choose another file" : "Choose your resume, or drop it here"}
      </span>
      {!hasPage && <span className="muted">PDF or picture, up to 10 MB. Only page one is used.</span>}
    </label>
  );
}
