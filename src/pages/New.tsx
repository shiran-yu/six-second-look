import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { buildTest } from "../../shared/terms.ts";
import { exportPage } from "../new/canvas.ts";
import { CoverEditor, newCover } from "../new/CoverEditor.tsx";
import type { Cover } from "../new/CoverEditor.tsx";
import { EXAMPLE_POSTING, fetchExampleResume } from "../new/example.ts";
import { FileStep } from "../new/FileStep.tsx";
import { JobMatchMap } from "../new/JobMatchMap.tsx";
import { LinksStep } from "../new/LinksStep.tsx";
import { pageText } from "../new/pageText.ts";
import { PostingStep } from "../new/PostingStep.tsx";
import { PageProblem } from "../new/problem.ts";
import { readPage } from "../new/readPage.ts";
import type { ReadPage } from "../new/readPage.ts";
import { redactLines, redactText } from "../new/redaction.ts";
import { neverSaid, placeTerms } from "../new/testTerms.ts";
import { TestStep } from "../new/TestStep.tsx";
import { useLeaveWarning } from "../new/useLeaveWarning.ts";
import "../new/new.css";
import { problemSentence } from "../results/problem.ts";
import { longDate } from "../results/words.ts";
import { guestKey, siteUrl } from "../session.ts";
import {
  Button,
  Link,
  Notice,
  Page,
  Skeleton,
  SlowNote,
  TextArea,
  useLocation,
} from "../ui/index.ts";

interface CreatedPage {
  slug: string;
  ownerKey: string;
}

const UNSAVED_WORK = "Leave this page? Your resume and the boxes are only in this tab and will be lost.";
const UNSAVED_LINK =
  "Leave this page? You have not copied your results link, and it is the only key to your results.";

/** The links kept with this history entry, so that Back, Forward and a reload show them again. */
function savedLinks(): CreatedPage | null {
  const saved: unknown = window.history.state;
  if (typeof saved !== "object" || saved === null || !("created" in saved)) return null;
  const { created } = saved;
  if (typeof created !== "object" || created === null) return null;
  if (!("slug" in created) || typeof created.slug !== "string") return null;
  if (!("ownerKey" in created) || typeof created.ownerKey !== "string") return null;
  return { slug: created.slug, ownerKey: created.ownerKey };
}

async function uploadImage(image: Blob): Promise<Id<"_storage">> {
  let answer: { storageId?: Id<"_storage">; error?: string } = {};
  try {
    const response = await fetch(siteUrl(`/api/upload?guestKey=${guestKey()}`), {
      method: "POST",
      headers: { "Content-Type": image.type },
      body: image,
    });
    answer = (await response.json()) as typeof answer;
  } catch {
    // No connection, or an answer that is not ours: the sentence below covers both.
  }
  if (answer.storageId !== undefined) return answer.storageId;
  throw new PageProblem(
    answer.error ?? "The page did not upload. Check your connection and try again.",
  );
}

interface WhatLeavesProps {
  /** The words were pasted because the file is a picture or a scan. */
  textWasPasted: boolean;
  postingWasPasted: boolean;
  isNewVersion: boolean;
}

function WhatLeaves({ textWasPasted, postingWasPasted, isNewVersion }: WhatLeavesProps) {
  return (
    <div className="split">
      <div className="stack stack--tight">
        <h3>What is sent when you create the test</h3>
        <ul>
          <li>The covered picture of page one, and a tiny blurred copy of it</li>
          <li>
            The four job titles and every term above, tested or not, and where each term is on the
            page
          </li>
          <li>What the posting asks for and we did not find on your page</li>
          <li>A random key for this browser</li>
          {isNewVersion && <li>The results key of the version before, to link the two</li>}
          <li>The posting was already sent, to read what the job asks for</li>
        </ul>
        <p>
          The picture, the terms and the answers are deleted after 30 days, or when you delete the
          page from your results.{" "}
          {postingWasPasted
            ? "The posting you pasted goes with the last version that uses it."
            : "The posting was read from a link and is kept for about 70 days, because others may use the same link."}
        </p>
      </div>
      <div className="stack stack--tight">
        <h3>What stays in this browser</h3>
        <ul>
          <li>Your file</li>
          {textWasPasted ? (
            <li>The text you pasted, except the terms listed above</li>
          ) : (
            <>
              <li>The text of your resume, except the terms listed above</li>
              <li>Everything under a black box</li>
            </>
          )}
        </ul>
      </div>
    </div>
  );
}

interface PostingEffectProps {
  tested: readonly { label: string }[];
  untested: readonly { label: string }[];
  lacking: readonly string[];
  close: readonly string[];
  unjudgedDegrees: readonly string[];
}

/** What the posting did to the test, and what it asks for in vain. */
function PostingEffect({ tested, untested, lacking, close, unjudgedDegrees }: PostingEffectProps) {
  return (
    <>
      <p>
        <strong>Asked for and on your page, so in the test:</strong>{" "}
        {tested.length > 0
          ? tested.map((term) => term.label).join(", ")
          : "none. The test uses other terms from your page"}
        .
      </p>
      {untested.length > 0 && (
        <p>
          <strong>Asked for and on your page, but not in the test:</strong>{" "}
          {untested.map((term) => term.label).join(", ")}.
        </p>
      )}
      {lacking.length > 0 && (
        <Notice title="Asked for and not found on your page">
          {lacking.join(", ")}. If one of these is true of you, your page does not say it.
        </Notice>
      )}
      {close.length > 0 && (
        <p>
          <strong>Close to something your page says, so neither tested nor called missing:</strong>{" "}
          {close.join(", ")}.
        </p>
      )}
      {unjudgedDegrees.length > 0 && (
        <p>
          <strong>Your page names a degree, so neither tested nor called missing:</strong>{" "}
          {unjudgedDegrees.join(", ")}.
        </p>
      )}
    </>
  );
}

export default function New() {
  const [read, setRead] = useState<ReadPage | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const [postingProblem, setPostingProblem] = useState<string | null>(null);
  const [covers, setCovers] = useState<Cover[]>([]);
  const [checked, setChecked] = useState(false);
  const [pastedResume, setPastedResume] = useState("");
  // Undefined until the visitor chooses. Until then a new version keeps the posting of the last one.
  const [chosenPostingId, setChosenPostingId] = useState<Id<"postings"> | null>();
  // The new version is for another job, so the job title of the last one is not kept.
  const [isOtherJob, setIsOtherJob] = useState(false);
  const [roleTitle, setRoleTitle] = useState<string | null>(null);
  const [removed, setRemoved] = useState<readonly string[]>([]);
  const [seed] = useState(Math.random);
  const [creating, setCreating] = useState(false);
  const [createProblem, setCreateProblem] = useState<string | null>(null);
  const [created, setCreated] = useState(savedLinks);
  const [resultsLinkCopied, setResultsLinkCopied] = useState(false);
  // The made-up resume and its posting, for visitors without a resume at hand.
  const [isExample, setIsExample] = useState(false);
  const latestLoad = useRef(0);
  const didAutoOpen = useRef(false);
  const exampleHeading = useRef<HTMLHeadingElement>(null);
  const jobHeading = useRef<HTMLHeadingElement>(null);

  // The results key of the version before. It comes after the #, as on the results page.
  const { hash, search } = useLocation();
  const previousKey = hash.slice(1);
  // From the page for judges: the example opens by itself, and Firecrawl reads its posting.
  const [showsReading] = useState(new URLSearchParams(search).get("example") === "link");
  const linksEnabled = useQuery(api.postings.enabled, {});
  const readsLinks = linksEnabled === true;
  const earlier = useQuery(
    api.resumes.forNextVersion,
    previousKey === "" ? "skip" : { ownerKey: previousKey },
  );
  const isNewVersion = earlier != null;
  const postingId =
    chosenPostingId === undefined ? (earlier?.postingId ?? null) : chosenPostingId;
  const posting = useQuery(api.postings.get, postingId === null ? "skip" : { postingId });
  const createResume = useMutation(api.resumes.create);
  const pastePosting = useMutation(api.postings.paste);
  const requestPosting = useMutation(api.postings.request);

  const nothingToLose = created === null ? read === null || isExample : resultsLinkCopied;
  useLeaveWarning(nothingToLose ? null : created === null ? UNSAVED_WORK : UNSAVED_LINK);

  // In an effect, because by the end of create() the visitor may be on another page.
  useEffect(() => {
    if (created !== null) window.history.replaceState({ created }, "");
  }, [created]);

  // The button that was pressed is gone, so focus and the view move on to the next step.
  useEffect(() => {
    if (isExample) (showsReading && readsLinks ? jobHeading : exampleHeading).current?.focus();
  }, [isExample, showsReading, readsLinks]);

  const openFile = async (choice: File | "example") => {
    const loadId = ++latestLoad.current;
    setReading(true);
    setFileProblem(null);
    setPostingProblem(null);
    try {
      const page = await readPage(choice === "example" ? await fetchExampleResume() : choice);
      let examplePosting: { postingId: Id<"postings"> } | null = null;
      let examplePostingProblem: string | null = null;
      if (choice === "example") {
        if (showsReading && readsLinks) {
          try {
            examplePosting = await requestPosting({
              guestKey: guestKey(),
              url: siteUrl("/made-up-posting.html"),
            });
          } catch (error) {
            examplePostingProblem = problemSentence(
              error,
              "Could not ask Firecrawl to read the example posting.",
            );
          }
        } else {
          // Without its posting the example still opens, with the text of the posting in its field.
          examplePosting = await pastePosting({
            guestKey: guestKey(),
            text: EXAMPLE_POSTING,
          }).catch(() => null);
        }
      }
      if (latestLoad.current !== loadId) return;
      setRead(page);
      setFileName(choice === "example" ? null : choice.name);
      setCovers(page.privateBoxes.map(newCover));
      setChecked(choice === "example"); // nothing on it is private
      setPastedResume("");
      setRemoved([]);
      setIsExample(choice === "example");
      // The made-up posting does not belong to a visitor's own resume.
      if (isExample) choosePosting(undefined);
      if (examplePosting !== null) choosePosting(examplePosting.postingId);
      setPostingProblem(examplePostingProblem);
    } catch (error) {
      if (latestLoad.current !== loadId) return;
      setFileProblem(
        error instanceof PageProblem
          ? error.message
          : "This file could not be opened. Try another copy of it.",
      );
    } finally {
      if (latestLoad.current === loadId) setReading(false);
    }
  };

  useEffect(() => {
    if (
      !showsReading ||
      created !== null ||
      linksEnabled === undefined ||
      didAutoOpen.current ||
      latestLoad.current > 0
    ) {
      return;
    }
    didAutoOpen.current = true;
    void openFile("example");
  }, [linksEnabled]); // once, when it is known whether Firecrawl can read

  const changeCovers = (next: Cover[]) => {
    setCovers(next);
    setChecked(false);
  };

  const choosePosting = (id: Id<"postings"> | null | undefined) => {
    // Giving up a posting that is still stored means another job. Adding a lost one again does not.
    if (postingWasKept) setIsOtherJob(true);
    setChosenPostingId(id);
    setPostingProblem(null);
    setRoleTitle(null);
    setRemoved([]);
  };

  // The button that was pressed is gone, so focus moves to the heading of its step.
  const changePosting = (id: Id<"postings"> | null) => {
    choosePosting(id);
    jobHeading.current?.focus();
  };

  const coveredLines = useMemo(() => {
    if (read === null || read.lines === null) return null;
    return redactLines(
      read.lines,
      covers.map((cover) => cover.box),
    );
  }, [read, covers]);

  const readyPosting = posting?.status === "ready" ? posting : null;
  const postingWasKept = readyPosting !== null && postingId === earlier?.postingId;
  const keptRoleTitle = isOtherJob ? null : (earlier?.roleTitle ?? null);
  const shownRoleTitle = roleTitle ?? keptRoleTitle ?? readyPosting?.title ?? "";
  const testedRoleTitle = useDeferredValue(shownRoleTitle);
  const testedPaste = useDeferredValue(pastedResume);
  const hasResumeText = coveredLines !== null || testedPaste.trim() !== "";

  const resumeText = useMemo(
    () => (coveredLines === null ? redactText(testedPaste) : pageText(coveredLines)),
    [coveredLines, testedPaste],
  );

  const built = useMemo(() => {
    if (!checked || !hasResumeText || readyPosting === null) return null;
    return buildTest({
      resumeText,
      posting: { title: readyPosting.title ?? null, terms: readyPosting.terms },
      roleTitle: testedRoleTitle,
      seed,
      earlier: earlier ?? undefined,
    });
  }, [checked, hasResumeText, readyPosting, resumeText, testedRoleTitle, seed, earlier]);

  const terms = useMemo(() => {
    if (built === null || !built.ok || read === null) return [];
    const extras = built.extras.map((extra) => ({ ...extra, kind: "extra" as const }));
    const kept = [...built.terms, ...extras].filter((term) => !removed.includes(term.label));
    return placeTerms(kept, coveredLines, read.picture);
  }, [built, removed, read, coveredLines]);

  // A term the owner took out of the test is not reported as missing either.
  const lacking = useMemo(() => {
    if (built === null || !built.ok) return [];
    return neverSaid(built.missingTerms, resumeText).filter((term) => !removed.includes(term));
  }, [built, resumeText, removed]);

  const create = async () => {
    if (read === null || postingId === null || built === null || !built.ok) return;
    setCreating(true);
    setCreateProblem(null);
    try {
      const image = await exportPage(
        read.picture,
        covers.map((cover) => cover.box),
      );
      const pageStorageId = await uploadImage(image.blob);
      setCreated(
        await createResume({
          guestKey: guestKey(),
          pageStorageId,
          pageWidth: image.width,
          pageHeight: image.height,
          blurDataUrl: image.blurDataUrl,
          roleOptions: built.roleOptions,
          roleAnswer: built.roleAnswer,
          postingId,
          missingTerms: lacking,
          terms,
          previousKey: isNewVersion ? previousKey : undefined,
        }),
      );
    } catch (error) {
      const fallback = "The test could not be created. Try again in a minute.";
      setCreateProblem(
        error instanceof PageProblem ? error.message : problemSentence(error, fallback),
      );
    } finally {
      setCreating(false);
    }
  };

  if (created !== null) {
    return (
      <Page title="Your links">
        <LinksStep
          slug={created.slug}
          ownerKey={created.ownerKey}
          isNewVersion={isNewVersion}
          isExample={isExample}
          onResultsLinkCopied={() => setResultsLinkCopied(true)}
        />
      </Page>
    );
  }

  const isPostingFailed = posting === null || posting?.status === "failed";
  const isPostingRead = postingId !== null && !isPostingFailed;
  const isOpeningExample = showsReading && read === null && created === null && fileProblem === null;

  return (
    <Page title="Test your page" width="wide">
      <div className="stack stack--loose">
        <div className="stack">
          <h1>Test your page</h1>
          {isNewVersion && (
            <Notice title="This is a new version of a page you tested">
              Your results will show both versions side by side, until the earlier one is deleted on{" "}
              {longDate.format(earlier.expiresAt)}.
              {postingWasKept && " We kept the job posting and the job title."}
              {posting === null &&
                " We kept the job title. The job posting is no longer stored, so add that again."}
            </Notice>
          )}
          {earlier === null && (
            <Notice title="The earlier version is not here">
              It was deleted, or the address is not complete. You can still test this page, without
              a comparison.
            </Notice>
          )}
          <p className="lede">
            {postingWasKept
              ? "You only need the PDF of your new page."
              : `You need a PDF of your resume, and the text${readsLinks ? " or the link" : ""} of a job posting.`}
          </p>
          <p>
            Your file and its text stay in this browser. Nothing from your resume is sent until you
            press Create, and then only a picture you have checked, a short list of terms and a few
            details listed below.
          </p>
          <p>
            <Link to="/results/demo/demo-3">See example results</Link>
          </p>
        </div>

        <section className="stack" inert={creating}>
          <h2>1. Your resume</h2>
          {!isOpeningExample && (
            <FileStep hasPage={read !== null} fileName={fileName} onFile={(file) => void openFile(file)} />
          )}
          {/* Not on a new version: made-up results would stand beside real ones. */}
          {read === null && !isOpeningExample && (previousKey === "" || earlier === null) && (
            <Button variant="quiet" busy={reading} onClick={() => void openFile("example")}>
              Try it with a made-up resume
            </Button>
          )}
          {read === null && !isOpeningExample && isNewVersion && (
            <p className="muted">
              Trying it out?{" "}
              <a href="/made-up-resume-2.pdf" download>
                Here is a new version of the made-up resume.
              </a>
            </p>
          )}
          {(reading || isOpeningExample) && (
            <p role="status">{isOpeningExample ? "Opening the example." : "Opening the page."}</p>
          )}
          {fileProblem !== null && <Notice tone="problem">{fileProblem}</Notice>}
        </section>

        {read !== null && (
          <>
            {isExample && (
              <section className="stack">
                <h2 ref={exampleHeading} tabIndex={-1}>
                  {built?.ok ? "The example is ready" : "The example"}
                </h2>
                {built?.ok ? (
                  <>
                    <p>
                      Everything below is filled in, also the job posting. Create the test now, or
                      change what you like first.
                    </p>
                    {createProblem !== null && <Notice tone="problem">{createProblem}</Notice>}
                    <Button size="large" busy={creating} onClick={() => void create()}>
                      {creating ? "Creating the test" : "Create the test"}
                    </Button>
                  </>
                ) : (
                  <p>
                    {isPostingRead && readyPosting === null
                      ? "Reading the posting."
                      : "Step 4 below says what is still missing."}
                  </p>
                )}
              </section>
            )}
            <section className="stack" inert={creating}>
              <h2>
                2. Cover what is private
              </h2>
              {read.pageCount > 1 && (
                <p>
                  Your file has {read.pageCount} pages. Only page one is used. That is all the test
                  covers.
                </p>
              )}
              {read.lines === null ? (
                <Notice title="We cannot read the words in this file">
                  It is a picture or a scan, so nothing could be found and covered for you. Cover
                  your email, phone number, address and links yourself.
                </Notice>
              ) : (
                <p>
                  We covered the emails, phone numbers, links and street addresses we could
                  recognise. <strong>We cannot recognise names.</strong> Cover yours if you do not
                  want it seen, and check that nothing was missed.
                </p>
              )}
              <CoverEditor picture={read.picture} covers={covers} onChange={changeCovers} />
              <label className="new-check">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => setChecked(event.target.checked)}
                />
                I checked the page. Everything I want to hide is under a black box.
              </label>
              {read.lines === null && (
                <TextArea
                  label="Paste the text of page one"
                  value={pastedResume}
                  onChange={setPastedResume}
                  rows={8}
                  hint="It is used here to choose the terms, and only those terms are sent. Leave out anything you covered."
                />
              )}
            </section>

            <section className="stack" inert={creating}>
              <h2 ref={jobHeading} tabIndex={-1}>
                3. The job
              </h2>
              {posting === null && (
                <Notice tone="problem">That posting is no longer here. Add it again.</Notice>
              )}
              {posting?.status === "failed" && (
                <Notice tone="problem" title="The posting could not be read">
                  {posting.error ?? "The site did not let us read the page. Paste the text instead."}{" "}
                  The same link can be tried again ten minutes after it failed.
                </Notice>
              )}
              {readyPosting === null && postingProblem !== null && (
                <Notice tone="problem">{postingProblem}</Notice>
              )}
              {!isPostingRead && (
                <>
                  <p>
                    {isNewVersion
                      ? "Up to two terms that were absent before come first, then those of the version before, where your page still says them, so that the two can be compared. What the posting asks for fills the places left."
                      : "People are tested first on what the posting asks for and your page says. Other terms from your page fill the rest."}
                    {isExample &&
                      (readsLinks
                        ? " Both postings here are made up, like the resume. The link is for a finance manager, the text for a management accountant. You can use your own link: this is an accountant's resume, so an accounting job shows the most."
                        : " This posting is made up, like the resume. You can use it as it is.")}
                  </p>
                  <PostingStep
                    key={isExample ? "example" : "own"}
                    initialLink={
                      isExample
                        ? siteUrl("/made-up-posting.html")
                        : posting?.status === "failed"
                          ? (posting.url ?? "")
                          : ""
                    }
                    initialText={isExample ? EXAMPLE_POSTING : ""}
                    onPosting={changePosting}
                  />
                </>
              )}
              {isPostingRead && readyPosting === null && (
                <>
                  <p role="status">
                    {posting?.url
                      ? `Firecrawl is reading ${new URL(posting.url).hostname}. What the job asks for appears here by itself.`
                      : "Reading the posting."}
                  </p>
                  {posting?.url && (
                    <>
                      <p className="muted new-address">{posting.url}</p>
                      <SlowNote>
                        Still reading. If there is no answer we ask again, three times at most. This
                        can take two minutes.
                      </SlowNote>
                    </>
                  )}
                  <Skeleton lines={2} />
                  <Button variant="quiet" onClick={() => changePosting(null)}>
                    Stop and paste the text
                  </Button>
                </>
              )}
              {readyPosting !== null && (
                <>
                  <p role="status">
                    <strong>{readyPosting.title ?? "Untitled posting"}</strong>
                    {readyPosting.employer ? `, ${readyPosting.employer}` : ""}.{" "}
                    {readyPosting.terms.length === 1
                      ? "We found 1 term it asks for."
                      : `We found ${readyPosting.terms.length} terms it asks for.`}
                  </p>
                  {readyPosting.url !== null && readyPosting.fetchedAt !== null && (
                    <p className="muted">
                      Read by Firecrawl from {new URL(readyPosting.url).hostname} on{" "}
                      {longDate.format(readyPosting.fetchedAt)}.{" "}
                      <a href={readyPosting.url} target="_blank" rel="noreferrer">
                        Open the posting
                      </a>
                    </p>
                  )}
                  {built?.ok ? (
                    <>
                      <PostingEffect
                        tested={terms.filter((term) => term.kind === "target" && term.asked)}
                        untested={terms.filter((term) => term.kind === "extra" && term.asked)}
                        lacking={lacking}
                        close={built.closeTerms}
                        unjudgedDegrees={built.unjudgedDegrees}
                      />
                      {read.lines !== null && (
                        <JobMatchMap picture={read.picture} covers={covers} terms={terms} />
                      )}
                    </>
                  ) : (
                    <p>
                      <strong>It asks for:</strong> {readyPosting.terms.join(", ")}.
                    </p>
                  )}
                  <Button variant="quiet" onClick={() => changePosting(null)}>
                    {readsLinks && isExample && readyPosting.source === "pasted"
                      ? "Read a posting from its link"
                      : "Use another posting"}
                  </Button>
                </>
              )}
            </section>

            <section className="stack">
              <h2>4. The test</h2>
              {built === null ? (
                <div>
                  <p>Before the test can be made:</p>
                  <ul>
                    {!checked && <li>check the page and tick the box in step 2</li>}
                    {!hasResumeText && <li>paste the text of page one in step 2</li>}
                    {readyPosting === null && <li>add the job posting in step 3</li>}
                  </ul>
                </div>
              ) : (
                <>
                  <div inert={creating}>
                    <TestStep
                      roleTitle={shownRoleTitle}
                      onRoleTitle={setRoleTitle}
                      built={built}
                      terms={terms}
                      earlier={earlier ?? null}
                      titleWasKept={keptRoleTitle !== null}
                      textWasPasted={read.lines === null}
                      removedCount={removed.length}
                      onRemove={(label) => setRemoved([...removed, label])}
                      onRestore={() => setRemoved([])}
                    />
                  </div>
                  {built.ok && (
                    <>
                      <WhatLeaves
                        textWasPasted={read.lines === null}
                        postingWasPasted={readyPosting?.source === "pasted"}
                        isNewVersion={isNewVersion}
                      />
                      {createProblem !== null && <Notice tone="problem">{createProblem}</Notice>}
                      <Button size="large" busy={creating} onClick={() => void create()}>
                        {creating ? "Creating the test" : "Create the test"}
                      </Button>
                      {creating && <SlowNote />}
                    </>
                  )}
                </>
              )}
            </section>
          </>
        )}
      </div>
    </Page>
  );
}
