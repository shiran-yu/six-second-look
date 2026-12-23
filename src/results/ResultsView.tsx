import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Notice } from "../ui/index.ts";
import { AnswersTable } from "./AnswersTable.tsx";
import { Comparison } from "./Comparison.tsx";
import { MarkedPage } from "./MarkedPage.tsx";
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

// From this many real answers on, samples stay hidden unless the visitor asks for them.
const REAL_ANSWERS_THAT_HIDE_SAMPLES = 10;

export interface ResultsViewProps {
  results: Results;
  /** The visitor's own answer on the demo reveal. Its row and its dot are marked. */
  highlightAnswerId?: string;
  /** Null when the image is no longer stored. */
  imageUrl: string | null;
  /** Given on the owner's page only. */
  ownerKey?: string;
}

function LookingNow({ page }: { page: { slug: string } | { ownerKey: string } }) {
  const count = useQuery(api.results.lookingNow, { page }) ?? 0;
  return count === 0 ? null : <p className="results-looking">{lookingNowSentence(count)}</p>;
}

export default function ResultsView({ results, highlightAnswerId, imageUrl, ownerKey }: ResultsViewProps) {
  // The term under the pointer or the focus, shared by the mark on the page and its row.
  const [linkedTermId, setLinkedTermId] = useState<string | null>(null);
  const [sampleChoice, setSampleChoice] = useState<boolean | null>(null);

  const realCount = results.realCount;
  const sampleCount = results.sampleCount;
  const showSamples =
    sampleCount > 0 && (sampleChoice ?? realCount < REAL_ANSWERS_THAT_HIDE_SAMPLES);
  // An example with few real answers is there to show what results look like.
  const isPreview = results.kind === "demo" && realCount < FEWEST_ANSWERS_FOR_REVEAL;
  const facts = isPreview
    ? ""
    : [callSentence(results), scoreSentence(results)].filter((sentence) => sentence !== null).join(" ");
  const answersNotListed = realCount + sampleCount > results.answers.length;

  return (
    <div className="results split">
      <MarkedPage
        results={results}
        imageUrl={imageUrl}
        highlightAnswerId={highlightAnswerId}
        showSamples={showSamples}
        blanksSamples={isPreview && showSamples}
        linkedTermId={linkedTermId}
        onLink={setLinkedTermId}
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
            {isPreview
              ? `This is what your results would look like.${showSamples ? " The grey answers are samples." : ""}`
              : headline(results)}
          </h2>
          {facts !== "" && <p className="lede">{facts}</p>}
          <LookingNow page={ownerKey === undefined ? { slug: results.slug } : { ownerKey }} />
          {!isPreview && realCount > 0 && realCount < FEWEST_ANSWERS_FOR_PERCENTAGES && (
            <Notice title="These numbers are small">
              With {answerers(realCount, results.kind)}, one more can change every count here.
            </Notice>
          )}
          {sampleCount > 0 && (
            <div className="is-sample stack stack--tight">
              <p>
                {sampleCount === 1 ? "1 sample answer is" : `${sampleCount} sample answers are`}{" "}
                {showSamples ? "shown in grey" : "hidden"}. Samples are made up and are never
                counted.
              </p>
              <Switch
                label="Show sample answers"
                checked={showSamples}
                onChange={setSampleChoice}
              />
            </div>
          )}
        </section>

        <Comparison results={results} />

        <TermLists
          results={results}
          showSamples={showSamples}
          linkedTermId={linkedTermId}
          onLink={setLinkedTermId}
        />

        <section className="stack">
          <h3>Answers as they arrive</h3>
          <AnswersTable
            answers={results.answers}
            highlightAnswerId={highlightAnswerId}
            showSamples={showSamples}
          />
          {answersNotListed && (
            <p className="muted results-note">
              Only the latest {results.answers.length} answers are listed.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
