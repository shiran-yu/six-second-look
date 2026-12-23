import { useEffect, useRef, useState } from "react";
import { useAction } from "convex/react";
import { api } from "../../convex/_generated/api";
import { problemSentence } from "../results/problem.ts";
import { Button } from "../ui/index.ts";
import { inTime } from "./inTime.ts";
import { listen } from "./liveWords.ts";
import type { Listening } from "./liveWords.ts";

const LONGEST_RECORDING_MS = 20_000;
const DATA_USE = "https://www.assemblyai.com/docs/data-retention-and-model-training";
const TYPE_INSTEAD = "We could not hear that. Type it instead.";
export const NO_MICROPHONE = "The microphone is not available. Type your answer instead.";

/** What a person has to know before they say yes to being heard. */
export function VoiceTerms() {
  return (
    <p>
      Your voice goes straight to AssemblyAI's servers in the EU, which write down your words as you
      speak. The recording never reaches us. AssemblyAI says it does{" "}
      <a href={DATA_USE} target="_blank" rel="noreferrer">
        not train its models
      </a>{" "}
      on what those servers receive, but gives no date for deleting it. Typing works just as well.
    </p>
  );
}

export interface VoiceNoteProps {
  ticket: string;
  /** What is in the text field. Spoken words go after it. */
  typed: string;
  /** The new content of the field, each time words arrive or change. */
  onWords: (words: string) => void;
  /** True while words can still arrive. The field is free until the microphone is open. */
  onBusy: (busy: boolean) => void;
  /** The person agreed before the look, so the microphone opens at once. */
  startsAtOnce: boolean;
  /** The server has counted a spoken answer for this look, so it would refuse another. */
  hasSpoken: boolean;
}

type Stage =
  | { name: "idle" }
  | { name: "asking" } // the notice is shown, and nothing is heard before a yes
  | { name: "opening" } // the browser asks for the microphone
  | { name: "listening" }
  | { name: "finishing" } // the last words are on their way
  | { name: "done" }
  | { name: "failed"; problem: string; again: boolean }; // again: the one spoken answer is not used up

/** One spoken answer per look. The words land in the text field, where they can be corrected. */
export function VoiceNote({ ticket, typed, onWords, onBusy, startsAtOnce, hasSpoken }: VoiceNoteProps) {
  const [stage, setStage] = useState<Stage>(startsAtOnce ? { name: "opening" } : { name: "idle" });
  const hasStarted = useRef(false);
  const listening = useRef<Listening | null>(null);
  const hasLeft = useRef(false);
  const field = useRef(typed); // what is in the field now, also for a recording that began earlier
  field.current = typed;
  const block = useRef<HTMLDivElement>(null);
  const start = useAction(api.assemblyai.start);

  const isBusy = stage.name === "listening" || stage.name === "finishing";
  useEffect(() => onBusy(isBusy), [isBusy, onBusy]);

  useEffect(() => {
    if (stage.name !== "listening") return;
    const timer = setTimeout(finish, LONGEST_RECORDING_MS);
    return () => clearTimeout(timer);
  }, [stage.name]);

  // The button that was pressed is gone, so focus moves to what replaced it.
  useEffect(() => {
    if (stage.name === "idle") return;
    // Somebody who typed while the browser was asking goes on typing.
    if (stage.name === "failed" && document.activeElement?.tagName === "TEXTAREA") return;
    block.current?.focus();
  }, [stage.name]);

  // Leaving the question switches the microphone off.
  useEffect(() => {
    hasLeft.current = false;
    if (startsAtOnce && !hasStarted.current) void record();
    return () => {
      hasLeft.current = true;
      listening.current?.drop();
    };
  }, []);

  const finish = () => {
    listening.current?.stop();
    setStage({ name: "finishing" });
  };

  const record = async () => {
    hasStarted.current = true;
    setStage({ name: "opening" });
    let microphone: MediaStream;
    try {
      microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setStage({ name: "failed", problem: NO_MICROPHONE, again: true });
      return;
    }
    let before: string | null = null;
    let heard = "";
    try {
      if (hasLeft.current) throw new Error("The question is gone");
      // Only the notice leads here, so the reviewer has agreed.
      const session = await listen({
        microphone,
        getToken: async () => (await inTime(start({ ticket, agreed: true }))).token,
        onWords: (words) => {
          heard = words;
          before ??= field.current.trim();
          onWords(`${before} ${words}`.trim());
        },
        onEnd: (error) => {
          if (error !== undefined) {
            setStage({ name: "failed", problem: problemSentence(error, TYPE_INSTEAD), again: true });
          } else if (heard === "") setStage({ name: "failed", problem: TYPE_INSTEAD, again: false });
          else setStage({ name: "done" });
        },
      });
      listening.current = session;
      if (hasLeft.current) session.drop();
      else setStage({ name: "listening" });
    } catch (error) {
      for (const track of microphone.getTracks()) track.stop();
      setStage({ name: "failed", problem: problemSentence(error, TYPE_INSTEAD), again: true });
    }
  };

  const typeInstead = () => {
    block.current?.closest("form")?.querySelector("textarea")?.focus();
    setStage({ name: "idle" });
  };

  if (stage.name === "asking") {
    return (
      <div ref={block} className="notice look-focus stack stack--tight" tabIndex={-1}>
        <p className="notice__title">Before you speak</p>
        <VoiceTerms />
        <div className="cluster">
          <Button variant="quiet" onClick={() => void record()}>
            Agree and speak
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
      {!hasSpoken && (stage.name === "idle" || (stage.name === "failed" && stage.again)) && (
        <Button variant="quiet" size="large" onClick={() => setStage({ name: "asking" })}>
          Say it out loud
        </Button>
      )}
      {stage.name === "listening" && (
        <Button variant="quiet" onClick={finish}>
          Stop
        </Button>
      )}
      <p role="status" className="muted">
        {stage.name === "opening" && "Your browser may ask for the microphone."}
        {stage.name === "listening" && "Speak now, 20 seconds at most. Your words appear above."}
        {stage.name === "finishing" && "Writing down the last words"}
        {stage.name === "done" && "Check the words and correct them if you need to."}
        {stage.name === "failed" && stage.problem}
      </p>
    </div>
  );
}
