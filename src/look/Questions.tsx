import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { Call } from "../../shared/score.ts";
import { problemSentence } from "../results/problem.ts";
import { isFramed } from "../router.tsx";
import { Button, Chip, Choice, Notice, Skeleton, SlowNote, TextArea } from "../ui/index.ts";
import type { ChoiceOption } from "../ui/index.ts";
import { GlancePicker } from "./GlancePicker.tsx";
import type { Stretch } from "./onScreen.ts";
import { VoiceNote } from "./VoiceNote.tsx";
import type { QuestionSet } from "./types.ts";
import type { Point } from "./words.ts";

const steps = ["remember", "job", "seen", "glance", "call"] as const;

const LONGEST_MEMORY = 500;
const LIGHT_EVERY_MS = 700; // how often the words go to the server while they are being written

const callOptions: ChoiceOption<Call>[] = [
  { value: "yes", label: "Yes" },
  { value: "maybe", label: "Maybe" },
  { value: "no", label: "No" },
];

export interface QuestionsProps {
  ticket: string;
  /** What the server took as the first answer. Null while that question is open. */
  firstAnswer: string | null;
  /** The later questions. The server sends them once it has the first answer. */
  questions: QuestionSet | null;
  leftTab: boolean;
  /** The part of the page that was on screen. Null when it is not known. */
  onScreen: Stretch | null;
  /** True on a real person's page, whose owner is shown the first answer. */
  ownerReads: boolean;
  /** True when an answer can be spoken. */
  speechEnabled: boolean;
  /** True when this look has spoken already. */
  hasSpoken: boolean;
  /** The reader agreed before the look to say the first answer. */
  speaksFirst: boolean;
}

export function Questions({
  ticket,
  firstAnswer,
  questions,
  leftTab,
  onScreen,
  ownerReads,
  speechEnabled,
  hasSpoken,
  speaksFirst,
}: QuestionsProps) {
  const memoryLocked = firstAnswer !== null;
  const [stepIndex, setStepIndex] = useState(memoryLocked ? 1 : 0);
  const [remembered, setRemembered] = useState(firstAnswer ?? "");
  const [voiceBusy, setVoiceBusy] = useState(false);
  // Read once: it turns true while the person is speaking. A reload finds it true from the start.
  const [spokeBefore] = useState(hasSpoken);
  const [roleChoice, setRoleChoice] = useState<string | null>(null);
  const [tappedTermIds, setTappedTermIds] = useState<ReadonlySet<Id<"terms">>>(new Set());
  const [glance, setGlance] = useState<Point | null>(null);
  const [call, setCall] = useState<Call | null>(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const recall = useMutation(api.looks.recall);
  const light = useMutation(api.live.write);
  const lastLight = useRef<{ at: number; words: string | null; isSpeaking: boolean }>({ at: 0, words: null, isSpeaking: false });
  const answer = useMutation(api.looks.answer);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[stepIndex] ?? "remember";

  // Memory fades fast, so typing can start at once. On a phone the keyboard would hide the buttons.
  const typesAtOnce =
    step === "remember" &&
    !memoryLocked &&
    !speaksFirst &&
    window.matchMedia("(pointer: fine)").matches;

  useEffect(() => {
    window.scrollTo(0, 0);
    if (!typesAtOnce) heading.current?.focus({ preventScroll: true });
  }, [stepIndex]);

  // The owner's blank page fills in meanwhile. It is an extra, so a failure is nobody's problem.
  // An example has nobody who watches, except in the frame of /both.
  useEffect(() => {
    const words = remembered.trim();
    const last = lastLight.current;
    if (!ownerReads && !isFramed) return;
    if (memoryLocked || (words === last.words && voiceBusy === last.isSpeaking)) return;
    const send = () => {
      lastLight.current = { at: Date.now(), words, isSpeaking: voiceBusy };
      light({ ticket, words, isSpeaking: voiceBusy }).catch(() => {});
    };
    const timer = setTimeout(send, Math.max(0, last.at + LIGHT_EVERY_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [remembered, voiceBusy, memoryLocked, ticket, light, ownerReads]);

  const toggleTerm = (termId: Id<"terms">, pressed: boolean) => {
    setTappedTermIds((current) => {
      const next = new Set(current);
      if (pressed) next.add(termId);
      else next.delete(termId);
      return next;
    });
  };

  const goOn = async (event: FormEvent) => {
    event.preventDefault();
    if (step === "remember" && !memoryLocked) {
      setSending(true);
      setProblem(null);
      try {
        await recall({ ticket, remembered });
        setStepIndex(1);
      } catch (error) {
        setProblem(problemSentence(error, "Your answer did not arrive. Try again."));
      }
      setSending(false);
      return;
    }
    if (step !== "call") {
      setStepIndex(stepIndex + 1);
      return;
    }
    if (roleChoice === null || glance === null || call === null) return;
    setSending(true);
    setProblem(null);
    try {
      await answer({
        ticket,
        roleChoice: Number(roleChoice),
        tappedTermIds: [...tappedTermIds],
        ...(onScreen === null ? {} : { onScreen }),
        glance,
        call,
      });
    } catch (error) {
      setProblem(problemSentence(error, "Your answers did not arrive. Try again."));
      setSending(false);
    }
  };

  const isMissing =
    (step === "job" && roleChoice === null) ||
    (step === "glance" && glance === null) ||
    (step === "call" && call === null);

  let memoryHint = "A few words are enough. You cannot change this answer later.";
  if (ownerReads) {
    memoryHint = `The owner sees terms from the page appear as you name them, can play that back later, and will read your words. ${memoryHint}`;
  }
  if (memoryLocked) {
    memoryHint = "This answer is closed, because the later questions give things away.";
  }

  let nextLabel = "Next";
  if (step === "remember" && remembered.trim() === "") nextLabel = "Skip";
  if (step === "seen" && tappedTermIds.size === 0) nextLabel = "I saw none of these";
  if (step === "call") nextLabel = "Finish";

  return (
    <form className="look-questions stack" onSubmit={(event) => void goOn(event)}>
      {leftTab && stepIndex === 0 && (
        <Notice title="You left this tab during the look">
          The clock kept running, so the page counts as seen. Answer with what you caught.
        </Notice>
      )}
      <div className="cluster">
        <h1 ref={heading} className="eyebrow look-focus" tabIndex={-1}>
          Question {stepIndex + 1} of {steps.length}
        </h1>
        {!ownerReads && (
          <p className="muted look-questions__after">After the last one you see the page again.</p>
        )}
      </div>

      <div className="look-emptied on-paper stack">
        {step === "remember" && (
          <>
            <TextArea
              label="What do you remember?"
              value={remembered}
              onChange={setRemembered}
              rows={3}
              maxLength={LONGEST_MEMORY}
              disabled={memoryLocked || voiceBusy || sending}
              autoFocus={typesAtOnce}
              hint={memoryHint}
            />
            {speechEnabled && !spokeBefore && !memoryLocked && (
              <VoiceNote
                ticket={ticket}
                typed={remembered}
                onWords={(words) => setRemembered(words.slice(0, LONGEST_MEMORY))}
                onBusy={setVoiceBusy}
                startsAtOnce={speaksFirst}
                hasSpoken={hasSpoken}
              />
            )}
          </>
        )}

        {step !== "remember" && questions === null && <Skeleton lines={4} />}

        {step === "job" && questions !== null && (
          <>
            <Choice
              legend="Which job is this person going for?"
              options={questions.roleOptions.map((label, index) => ({ value: String(index), label }))}
              value={roleChoice}
              onChange={setRoleChoice}
            />
            <p className="muted">Guess if you are not sure.</p>
          </>
        )}

        {step === "seen" && questions !== null && (
          <fieldset className="stack">
            <legend className="look-legend">Tap what you saw on the page</legend>
            <p className="muted">Some of these were never there.</p>
            <div className="cluster">
              {questions.chips.map(({ termId, label }) => (
                <Chip
                  key={termId}
                  pressed={tappedTermIds.has(termId)}
                  onToggle={(pressed) => toggleTerm(termId, pressed)}
                >
                  {label}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}

        {step === "glance" && questions !== null && (
          <>
            <h2 className="look-legend">Tap where your eye went first</h2>
            <p className="muted">
              The page is blurred on purpose. A guess is fine.{" "}
              <span className="look-keys">On a keyboard, press Tab and then the arrow keys.</span>
            </p>
            <GlancePicker
              blurDataUrl={questions.blurDataUrl}
              pageWidth={questions.pageWidth}
              pageHeight={questions.pageHeight}
              marker={glance}
              onChange={setGlance}
            />
          </>
        )}

        {step === "call" && (
          <Choice
            legend="Would you call this person?"
            options={callOptions}
            value={call}
            onChange={setCall}
            layout="row"
          />
        )}

        {problem !== null && <Notice tone="problem">{problem}</Notice>}

        <div className="look-questions__moves">
          {stepIndex > 0 && (
            <Button variant="quiet" disabled={sending} onClick={() => setStepIndex(stepIndex - 1)}>
              Back
            </Button>
          )}
          <Button type="submit" disabled={isMissing} busy={sending || voiceBusy}>
            {nextLabel}
          </Button>
        </div>
      </div>
      {sending && <SlowNote />}
    </form>
  );
}
