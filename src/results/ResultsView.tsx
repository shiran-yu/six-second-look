import { useState } from "react";
import type { ReactNode } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { AnswersTable } from "./AnswersTable.tsx";
import { Comparison } from "./Comparison.tsx";
import { MarkedPage } from "./MarkedPage.tsx";
import { canReplay } from "./Replay.tsx";
import { Switch } from "./Switch.tsx";
import { TermLists } from "./TermLists.tsx";
import type { Results } from "./types.ts";
import {
  FEWEST_ANSWERS_FOR_PERCENTAGES,
  answerers,
  callSentence,
  headline,
  lookingNowSentence,
  scoreSentence,
} from "./words.ts";
import { FEWEST_ANSWERS_FOR_REVEAL } from "../look/words.ts";
import "./results.css";

export interface ResultsViewProps {
  results: Results;
  /** The visitor's own answer on the demo reveal. Its row and its dot are marked. */
  highlightAnswerId?: string;
  /** Null when the image is no longer stored. */
  imageUrl: string | null;
  /** Given on the owner's page only. */
  ownerKey?: string;
  /** What the owner can do with this. Stands under the summary. */
  next?: ReactNode;
}

function LookingNow({ page }: { page: { slug: string } | { ownerKey: string } }) {
  const count = useQuery(api.results.lookingNow, { page }) ?? 0;
  return count === 0 ? null : <p className="results-looking">{lookingNowSentence(count)}</p>;
}

export default function ResultsView({ results, highlightAnswerId, imageUrl, ownerKey, next }: ResultsViewProps) {
  // The term under the pointer or the focus, shared by the mark on the page and its row.
  const [linkedTermId, setLinkedTermId] = useState<string | null>(null);
  const [playedId, setPlayedId] = useState<string | null>(null);
  const [sampleChoice, setSampleChoice] = useState<boolean | null>(null);
  const [memoryOnly, setMemoryOnly] = useState(false);

  const realCount = results.realCount;
  const sampleCount = results.sampleCount;
  // An example with few real answers is there to show what results look like, so it starts with samples.
  const isPreview = results.kind === "demo" && realCount < FEWEST_ANSWERS_FOR_REVEAL;
  const showSamples = sampleCount > 0 && (sampleChoice ?? isPreview);
  const blanksSamples = isPreview && showSamples;
  const hasListPicks =
    !blanksSamples &&
    realCount > 0 &&
    results.terms.some((term) => term.kind !== "decoy" && term.remembered > term.recalled);
  const activeMemoryOnly = memoryOnly && hasListPicks;
  const facts = isPreview
    ? ""
    : [callSentence(results), scoreSentence(results)].filter((sentence) => sentence !== null).join(" ");
  const samples = sampleCount > 0 && (
    <div className="is-sample stack stack--tight">
      <p>
        {sampleCount === 1 ? "1 sample answer is" : `${sampleCount} sample answers are`}{" "}
        {showSamples ? "shown in grey" : "hidden"}. Samples are made up and are never counted.
      </p>
      <Switch label="Show sample answers" checked={showSamples} onChange={setSampleChoice} />
    </div>
  );
  const latest = results.answers.find(({ isSample }) => !isSample);
  const answersNotListed = realCount + sampleCount > results.answers.length;

  return (
    <div className="results split">
      <MarkedPage
        results={results}
        imageUrl={imageUrl}
        highlightAnswerId={highlightAnswerId}
        showSamples={showSamples}
        blanksSamples={blanksSamples}
        memoryOnly={activeMemoryOnly}
        onMemoryOnlyChange={hasListPicks ? setMemoryOnly : undefined}
        linkedTermId={linkedTermId}
        onLink={setLinkedTermId}
        onPlayLatest={
          latest !== undefined && latest.answerId !== playedId && canReplay(latest.arrivals)
            ? () => setPlayedId(latest.answerId)
            : undefined
        }
      />

      <div className="stack stack--loose">
        <section className="stack">
          <p className="eyebrow" aria-live="polite">
            {realCount === 0
              ? isPreview
                ? "No real answers yet"
                : "Live results"
              : `${answerers(realCount, results.kind)}${results.kind === "demo" ? "" : " answered"}${isPreview ? " so far" : ""}`}
          </p>
          <h2 className="title">
            {isPreview ? "This is what your results would look like." : headline(results)}
          </h2>
          {facts !== "" && <p className="lede">{facts}</p>}
          <LookingNow page={ownerKey === undefined ? { slug: results.slug } : { ownerKey }} />
          {!isPreview && realCount > 0 && realCount < FEWEST_ANSWERS_FOR_PERCENTAGES && (
            <p>With {answerers(realCount, results.kind)}, one more can change every count here.</p>
          )}
          {isPreview && samples}
        </section>

        <Comparison results={results} />
        {next}

        <TermLists
          results={results}
          showSamples={showSamples}
          isPreview={isPreview}
          memoryOnly={activeMemoryOnly}
          linkedTermId={linkedTermId}
          onLink={setLinkedTermId}
        />

        <section className="stack">
          <h3>Answers as they arrive</h3>
          <AnswersTable
            answers={results.answers}
            highlightAnswerId={highlightAnswerId}
            showSamples={showSamples}
            playedId={playedId}
            onPlay={setPlayedId}
            page={{ ...results, terms: results.terms.filter(({ kind }) => kind !== "decoy"), printed: [] }}
            imageUrl={imageUrl}
          />
          {answersNotListed && (
            <p className="muted results-note">
              Only the latest {results.answers.length} answers are listed.
            </p>
          )}
          {!isPreview && samples}
        </section>
      </div>
    </div>
  );
}
