import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { siteUrl } from "../session.ts";
import { Button } from "../ui/index.ts";

const LONGEST_RECORDING_MS = 20_000;
const LONGEST_WAIT_MS = 25_000;
// Named, because a browser left to itself may call a recording a video. Safari has only the last.
const AUDIO_TYPES = ["audio/webm", "audio/mp4"] as const;
const TERMS = "https://www.assemblyai.com/legal/terms-of-service";
const TYPE_INSTEAD = "That could not be written down. Type it instead.";

export interface VoiceNoteProps {
  ticket: string;
  onWords: (words: string) => void;
  /** True from the first press until the words arrive or the note has failed. */
  onBusy: (busy: boolean) => void;
}

type Stage =
  | { name: "idle" }
  | { name: "asking" } // the notice is shown, and nothing is recorded before a yes
  | { name: "opening" } // the browser asks for the microphone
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
  const block = useRef<HTMLDivElement>(null);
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

  // The button that was pressed is gone, so focus moves to what replaced it.
  useEffect(() => {
    const moves = ["asking", "opening", "recording", "writing"];
    if (moves.includes(stage.name)) block.current?.focus();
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
      // Only the notice leads to a recording, so the reviewer has agreed.
      const address = siteUrl(`/api/voice?ticket=${encodeURIComponent(ticket)}&agreed=yes`);
      const response = await fetch(address, {
        method: "POST",
        headers: { "Content-Type": recording.type },
        body: recording,
      });
      if (response.ok) return;
      const refusal = (await response.json()) as { error?: string };
      setStage({ name: "failed", problem: refusal.error ?? TYPE_INSTEAD });
    } catch {
      setStage({ name: "failed", problem: TYPE_INSTEAD });
    }
  };

  const record = async () => {
    setStage({ name: "opening" });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (hasLeft.current) {
        switchOff(stream);
        return;
      }
      const mimeType = AUDIO_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
      const started = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
      const pieces: Blob[] = [];
      started.ondataavailable = (event) => pieces.push(event.data);
      started.onstop = () => {
        switchOff(stream);
        void send(new Blob(pieces, { type: started.mimeType || AUDIO_TYPES[0] }));
      };
      started.start();
      recorder.current = started;
      setStage({ name: "recording" });
    } catch {
      setStage({ name: "failed", problem: "The microphone is not available. Type it instead." });
    }
  };

  const typeInstead = () => {
    block.current?.closest("form")?.querySelector("textarea")?.focus();
    setStage({ name: "idle" });
  };

  if (stage.name === "asking") {
    return (
      <div ref={block} className="notice look-focus stack stack--tight" tabIndex={-1}>
        <p className="notice__title">Before you record</p>
        <p>
          AssemblyAI turns your recording into text; then we delete our copy and ask them to delete
          the transcript. <a href={TERMS} target="_blank" rel="noreferrer">Their terms</a> let them
          use recordings to develop their products and train their AI models, and keep and use data
          with identities removed as they like. Typing works just as well.
        </p>
        <div className="cluster">
          <Button variant="quiet" onClick={() => void record()}>
            Agree and record
          </Button>
          <Button variant="quiet" onClick={typeInstead}>
            Type instead
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div ref={block} className="look-focus stack stack--tight" tabIndex={-1}>
      {stage.name === "idle" && (
        <Button variant="quiet" onClick={() => setStage({ name: "asking" })}>
          Say it instead
        </Button>
      )}
      {stage.name === "recording" && (
        <Button variant="quiet" onClick={() => recorder.current?.stop()}>
          Stop recording
        </Button>
      )}
      <p role="status" className="muted">
        {stage.name === "opening" && "Your browser may ask for the microphone."}
        {stage.name === "recording" && "Recording, 20 seconds at most."}
        {stage.name === "writing" && "Writing it down"}
        {stage.name === "done" && "Check the words and correct them if you need to."}
        {stage.name === "failed" && stage.problem}
      </p>
    </div>
  );
}
