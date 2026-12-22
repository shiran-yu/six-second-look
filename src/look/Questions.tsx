import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { Call } from "../../shared/score.ts";
import { problemSentence } from "../results/problem.ts";
import { Button, Chip, Choice, Notice, TextArea } from "../ui/index.ts";
import type { ChoiceOption } from "../ui/index.ts";
import { GlancePicker } from "./GlancePicker.tsx";
import { closeWords, forgetClosedWords, readClosedWords } from "./memory.ts";
import type { Stretch } from "./onScreen.ts";
import { VoiceNote } from "./VoiceNote.tsx";
import type { QuestionSet } from "./types.ts";
import type { Point } from "./words.ts";

const steps = ["remember", "job", "seen", "glance", "call"] as const;

const callOptions: ChoiceOption<Call>[] = [
  { value: "yes", label: "Yes" },
  { value: "maybe", label: "Maybe" },
  { value: "no", label: "No" },
];

export interface QuestionsProps {
  ticket: string;
  questions: QuestionSet;
  leftTab: boolean;
  /** The part of the page that was on screen. Null when it is not known. */
  onScreen: Stretch | null;
  /** True on a real person's page, whose owner is shown the first answer. */
  ownerReads: boolean;
}

export function Questions({ ticket, questions, leftTab, onScreen, ownerReads }: QuestionsProps) {
  // Set when the first question was left before a reload. It stays closed.
  const [closedWords] = useState(() => readClosedWords(ticket));
  const [stepIndex, setStepIndex] = useState(closedWords === null ? 0 : 1);
  const [memoryLocked, setMemoryLocked] = useState(closedWords !== null);
  const [remembered, setRemembered] = useState(closedWords ?? "");
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [roleChoice, setRoleChoice] = useState<string | null>(null);
  const [tappedTermIds, setTappedTermIds] = useState<ReadonlySet<Id<"terms">>>(new Set());
  const [glance, setGlance] = useState<Point | null>(null);
  const [call, setCall] = useState<Call | null>(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const answer = useMutation(api.looks.answer);
  const speechEnabled = useQuery(api.speech.enabled, {}) === true;
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[stepIndex] ?? "remember";

  // Memory fades fast, so typing can start at once. On a phone the keyboard would hide the buttons.
  const typesAtOnce =
    step === "remember" && !memoryLocked && window.matchMedia("(pointer: fine)").matches;

  useEffect(() => {
    window.scrollTo(0, 0);
    if (!typesAtOnce) heading.current?.focus({ preventScroll: true });
  }, [stepIndex]);

  const addWords = useCallback((words: string) => {
    setRemembered((typed) => (typed.trim() === "" ? words : `${typed.trim()} ${words}`));
  }, []);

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
    if (step === "remember") {
      closeWords(ticket, remembered);
      setMemoryLocked(true);
    }
    if (step !== "call") {
      setStepIndex(stepIndex + 1);
      return;
    }
    if (roleChoice === null || glance === null || call === null) return;
    setSending(true);
    setProblem(null);
    const words = remembered.trim();
    try {
      await answer({
        ticket,
        roleChoice: Number(roleChoice),
        ...(words === "" ? {} : { remembered: words }),
        tappedTermIds: [...tappedTermIds],
        ...(onScreen === null ? {} : { onScreen }),
        glance,
        call,
      });
      forgetClosedWords(ticket);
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
  if (ownerReads) memoryHint = `The owner of this resume will read your words. ${memoryHint}`;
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

      {step === "remember" && (
        <>
          <TextArea
            label="What do you remember?"
            value={remembered}
            onChange={setRemembered}
            rows={3}
            maxLength={500}
            disabled={memoryLocked || voiceBusy}
            autoFocus={typesAtOnce}
            hint={memoryHint}
          />
          {speechEnabled && !memoryLocked && (
            <VoiceNote ticket={ticket} onWords={addWords} onBusy={setVoiceBusy} />
          )}
        </>
      )}

      {step === "job" && (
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

      {step === "seen" && (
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

      {step === "glance" && (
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
    </form>
  );
}
