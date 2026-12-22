import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { problemSentence } from "../results/problem.ts";
import { Button } from "../ui/index.ts";

const LONGEST_RECORDING_MS = 20_000;
const LONGEST_WAIT_MS = 25_000;
const TYPE_INSTEAD = "That could not be written down. Type it instead.";

export interface VoiceNoteProps {
  ticket: string;
  onWords: (words: string) => void;
  /** True from the first press until the words arrive or the note has failed. */
  onBusy: (busy: boolean) => void;
}

type Stage =
  | { name: "idle" }
  | { name: "recording" }
  | { name: "writing" }
  | { name: "done" }
  | { name: "failed"; problem: string };

function switchOff(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop();
}

/** One spoken answer per look. The words land in the text field, where they can be corrected. */
export function VoiceNote({ ticket, onWords, onBusy }: VoiceNoteProps) {
  const [stage, setStage] = useState<Stage>({ name: "idle" });
  const recorder = useRef<MediaRecorder | null>(null);
  const hasLeft = useRef(false);
  const makeUploadUrl = useMutation(api.speech.uploadUrl);
  const transcribe = useMutation(api.speech.transcribe);
  const note = useQuery(api.speech.get, stage.name === "writing" ? { ticket } : "skip");

  useEffect(() => {
    onBusy(stage.name === "recording" || stage.name === "writing");
  }, [stage.name, onBusy]);

  useEffect(() => {
    if (stage.name !== "writing") return;
    if (note?.status === "ready") {
      onWords(note.transcript ?? "");
      setStage({ name: "done" });
    } else if (note?.status === "failed") {
      setStage({ name: "failed", problem: note.error ?? TYPE_INSTEAD });
    }
  }, [stage.name, note, onWords]);

  useEffect(() => {
    if (stage.name !== "recording" && stage.name !== "writing") return;
    const timer = setTimeout(
      () => {
        if (stage.name === "recording") recorder.current?.stop();
        else setStage({ name: "failed", problem: TYPE_INSTEAD });
      },
      stage.name === "recording" ? LONGEST_RECORDING_MS : LONGEST_WAIT_MS,
    );
    return () => clearTimeout(timer);
  }, [stage.name]);

  // Leaving the question switches the microphone off and sends nothing.
  useEffect(() => {
    hasLeft.current = false;
    return () => {
      hasLeft.current = true;
      if (recorder.current === null) return;
      recorder.current.onstop = null;
      switchOff(recorder.current.stream);
    };
  }, []);

  const send = async (recording: Blob) => {
    setStage({ name: "writing" });
    try {
      const uploadUrl = await makeUploadUrl({ ticket });
      const response = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": recording.type },
        body: recording,
      });
      if (!response.ok) throw new Error(`The upload answered ${response.status}`);
      const { storageId } = (await response.json()) as { storageId: Id<"_storage"> };
      await transcribe({ ticket, storageId });
    } catch (error) {
      setStage({ name: "failed", problem: problemSentence(error, TYPE_INSTEAD) });
    }
  };

  const record = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (hasLeft.current) {
        switchOff(stream);
        return;
      }
      const started = new MediaRecorder(stream, { audioBitsPerSecond: 32_000 });
      const pieces: Blob[] = [];
      started.ondataavailable = (event) => pieces.push(event.data);
      started.onstop = () => {
        switchOff(stream);
        void send(new Blob(pieces, { type: started.mimeType }));
      };
      started.start();
      recorder.current = started;
      setStage({ name: "recording" });
    } catch {
      setStage({ name: "failed", problem: "The microphone is not available. Type it instead." });
    }
  };

  return (
    <div className="stack stack--tight">
      {(stage.name === "idle" || stage.name === "recording") && (
        <Button
          variant="quiet"
          onClick={() => (stage.name === "idle" ? void record() : recorder.current?.stop())}
        >
          {stage.name === "idle" ? "Say it instead" : "Stop recording"}
        </Button>
      )}
      <p role="status" className="muted">
        {stage.name === "idle" &&
          "AssemblyAI turns your voice into text. The recording is deleted afterwards."}
        {stage.name === "recording" && "Recording, 20 seconds at most."}
        {stage.name === "writing" && "Writing it down"}
        {stage.name === "done" && "Check the words and correct them if you need to."}
        {stage.name === "failed" && stage.problem}
      </p>
    </div>
  );
}
