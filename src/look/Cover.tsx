import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { isFramed } from "../router.tsx";
import { Button, Notice, StopwatchRing } from "../ui/index.ts";
import { NO_MICROPHONE, VoiceTerms } from "./VoiceNote.tsx";

export interface CoverProps {
  eyebrow?: string;
  /** One line under the button. */
  note: string;
  problem: string | null;
  /** `speaks` means that the reader has agreed to say the first answer. */
  onStart: (speaks: boolean) => void;
  /** Undefined until the server has said it. Its line is kept free meanwhile. */
  canSpeak: boolean | undefined;
  /** True on a real person's page, whose owner reads the answer. */
  ownerReads?: boolean;
  /** What lies on the desk beside the paper, or under it on a narrow screen. */
  beside?: ReactNode;
  /** What lies on the desk below the paper. */
  children?: ReactNode;
}

/** The blank paper before the look. The resume appears on the same spot. */
export function Cover({ eyebrow, note, problem, onStart, canSpeak, ownerReads = false, beside, children }: CoverProps) {
  const [voice, setVoice] = useState<"idle" | "asking" | "opening" | "refused">("idle");
  const voiceHeading = useRef<HTMLHeadingElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const hasAsked = useRef(false);
  const request = useRef(0); // goes up when the reader turns back, so a late yes starts nothing

  // The button that was pressed is gone, so focus moves to what took its place.
  useEffect(() => {
    if (voice === "asking") {
      hasAsked.current = true;
      voiceHeading.current?.focus();
    } else if (hasAsked.current && voice !== "opening") {
      choices.current?.querySelector("button")?.focus();
    }
  }, [voice]);

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  const isAsking = voice === "asking" || voice === "opening";

  // The browser asks for the microphone now, so that nothing stands between the look and the answer.
  const allowAndStart = async () => {
    const thisRequest = ++request.current;
    setVoice("opening");
    try {
      const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of microphone.getTracks()) track.stop(); // off during the look
    } catch {
      if (thisRequest === request.current) setVoice("refused");
      return;
    }
    if (thisRequest === request.current) onStart(true);
  };

  const typeInstead = () => {
    request.current++;
    setVoice("idle");
  };

  return (
    <div className="stack">
      {problem !== null && <Notice tone="problem">{problem}</Notice>}
      <div className="look-desk">
        <div className="look-desk__main">
          <div className="look-paper on-paper">
            <div className="look-cover">
              <StopwatchRing deadline={null} size="small" />
              {isAsking ? (
                <div className="stack stack--tight">
                  <h1 ref={voiceHeading} className="title look-focus" tabIndex={-1}>
                    Say what you saw
                  </h1>
                  <VoiceTerms />
                  <p>
                    The microphone stays off while you look. It opens when the page is gone, for 20
                    seconds at most.
                  </p>
                  {ownerReads && (
                    <p>
                      The owner of this resume reads your words, and sees terms from the page appear as
                      you say them.
                    </p>
                  )}
                </div>
              ) : (
                <div className="stack stack--tight">
                  {eyebrow !== undefined && <p className="eyebrow">{eyebrow}</p>}
                  <h1 className="look-cover__line">
                    You are the recruiter. <span>You have six seconds.</span>
                  </h1>
                </div>
              )}
              <div ref={choices} className="stack stack--tight">
                {!isFramed && (
                  <p className="look-cover__note look-cover__turn">
                    Turn your phone sideways first. The page is larger that way, and you scroll
                    to read on. Unlock rotation if it does not turn.
                  </p>
                )}
                <p className="visually-hidden">
                  The resume is a picture, so a screen reader cannot read it, and the questions cannot be
                  answered without seeing it.
                </p>
                {isAsking ? (
                  <div className="cluster">
                    <Button size="large" busy={voice === "opening"} onClick={() => void allowAndStart()}>
                      Agree and start
                    </Button>
                    <Button variant="quiet" onClick={typeInstead}>
                      I would rather type
                    </Button>
                  </div>
                ) : (
                  <>
                    <Button size="large" onClick={() => onStart(false)}>
                      Show me the resume
                    </Button>
                    {voice === "refused" && <p role="alert">{NO_MICROPHONE}</p>}
                    <p className="muted look-cover__note">{note}</p>
                    {canSpeak !== false && voice === "idle" && (
                      <button
                        type="button"
                        className="look-cover__speak"
                        style={canSpeak === undefined ? { visibility: "hidden" } : undefined}
                        onClick={() => setVoice("asking")}
                      >
                        Answer the first question by voice
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
          {children}
        </div>
        {beside}
      </div>
    </div>
  );
}
