# Hackathon log

- **Project:** Six Second Look
- **Event:** Build Break
- **What it does:** Shows your resume to a real person for six seconds, once, and then shows you what they remembered and how much of it the job posting asks for.
- **Live app:** https://lovely-lion-470.convex.site
- **Repo:** private
- **Frontend:** Convex static hosting
- **Convex deployment:** https://lovely-lion-470.convex.cloud
- **Components:** @convex-dev/static-hosting, @convex-dev/rate-limiter, @convex-dev/aggregate, @convex-dev/workpool
- **Partner stack:** convex, firecrawl, assemblyai
- **Built, not active:** a Hedra film of the results; the wallet is not funded, and it has made no film
- **Convex features:** schema, indexes, queries, mutations, actions, HTTP actions, scheduled functions, crons, file storage, realtime queries, components
- **Auth:** none
- **AI models:** no language model; assemblyai-stt-3-7-realtime (AssemblyAI streaming speech to text); elevenlabs-flash-v2 and hedra-avatar (Hedra film), off
- **Started:** 2026-12-22T12:19:28Z
- **Last updated:** 2026-12-23T00:08:31Z

## Partner evidence

- **Convex:** schema, one-time looks closed by a scheduled function, page images over HTTP actions, live results, crons, four components (`convex/schema.ts`, `convex/looks.ts`, `convex/http.ts`, `convex/results.ts`, `convex/crons.ts`, `convex/convex.config.ts`)
- **Firecrawl:** reads a job posting from its link, and what the posting asks for is tested first; pasted text works without it; not yet called from a running deployment (`convex/postings.ts`, `shared/posting.ts`)
- **AssemblyAI:** optional, turns a spoken answer into text after the speaker agrees; on in the live app since 2026-12-22, with two recorded runs from before the words were streamed (`convex/speech.ts`, `src/look/VoiceNote.tsx`, `src/look/liveWords.ts`, `tests/data/partner-runs.json`)
- **Hedra, not active:** it would film a spoken summary, and reads the balance before anything that costs money (`convex/verdicts.ts`, `src/results/HedraFilm.tsx`)

## How it works

- **Try it first:** the first screen is the test itself, on an invented resume. No account, no setup.
- **One look:** a ticket gets the page image once. The same transaction that opens the look sets its closing time, a scheduled function closes it, and any later request gets `410 Gone` (`convex/looks.ts`, `convex/http.ts`).
- **What is measured:** reviewers write what they remember before they see any terms, and the server sends the terms only once it has that answer. Then they pick from up to twelve: about seven are on the page, the rest are not and catch careless tapping. Score = targets remembered / targets shown - decoys tapped or named / decoys shown (`shared/score.ts`). Terms come from word lists and rules (`shared/terms.ts`).
- **What the job asks for:** what the posting asks for is tested first, and the owner sees which requirements we did not find on the page (`shared/posting.ts`).
- **See it alone:** `/both` shows the look and the owner's side at once: the server closing the look, the refused second request, then the results (`src/pages/BothSides.tsx`).
- **Live:** each answer appears on the owner's page as it is given, without a reload (`convex/results.ts`).
- **Privacy:** the file and its text stay in the browser. The server gets a picture with contact details covered and a list of terms. Pages go after 30 days or on request.
- **Tests:** `tests/unit/`, `tests/convex/` and a browser walk (`tests/e2e/walkthrough.ts`), on every push to `main`.

## Log

### 2026-12-22 - e681273
Started the app: tables and indexes for pages, terms, looks, answers, postings,
voice notes and films, and the four components. Convex features: schema,
indexes, components (`convex/schema.ts`, `convex/convex.config.ts`).

### 2026-12-22 - cefe974
Added the logic that reads resumes and postings into short terms, picks terms
the page does not say, and scores an answer, with unit tests. Added the design
system, the router and parts of the upload and results pages (`shared/terms.ts`,
`shared/posting.ts`, `shared/score.ts`, `src/ui/`).

### 2026-12-22 - a33491a
Wrote the backend: a page image that is served once per ticket, a server clock
that opens the questions, live results, deletion after 30 days, and rate limits.
Added the Firecrawl reader, the optional AssemblyAI recording and the Hedra film,
which is off. Wrote the look, upload and results screens. Added three invented
example resumes whose marked terms are checked against the page, with labelled
sample answers that are never counted. Nothing has been deployed. Convex
features: queries, mutations, actions, HTTP actions, scheduled functions, crons,
file storage (`convex/looks.ts`, `convex/http.ts`, `convex/resumes.ts`,
`convex/postings.ts`, `convex/seed.ts`, `scripts/build-demo-pages.ts`).

### 2026-12-22 - fbc10eb
Uploads go through HTTP actions that check type and size (`convex/http.ts`).
One browser counts once on an example page, and a reviewer's own words reach
only the page's owner (`convex/looks.ts`, `convex/results.ts`). The posting
reader skips menus, benefits and application forms (`shared/posting.ts`). The
example resumes have larger print (`scripts/demo/resumes.ts`). The posting
reader covers more trades (`shared/lexicon.ts`). Added a browser walk through
the whole app and checks on every push; both pass, on a local Convex backend
and on a cloud development deployment (`tests/e2e/walkthrough.ts`,
`.github/workflows/check.yml`).

### 2026-12-22 - 9072437
On an example resume the page now comes back blank except for what the reader
remembered, with a switch for the whole page (`src/look/DemoReveal.tsx`). The
upload screen offers a made-up resume and posting to try (`src/new/example.ts`).
A person gets one retry within a minute (`convex/looks.ts`). A recording needs
the speaker's agreement first, and the server refuses one without it
(`src/look/VoiceNote.tsx`, `convex/http.ts`). A pasted posting that no page uses
goes after a day (`convex/resumes.ts`). The posting reader covers 28 lines of
work (`shared/lexicon.ts`). Added what is claimed and what is not (`CLAIMS.md`,
`LIMITS.md`). The functions run on the cloud development deployment.

### 2026-12-22 - 64a6d05
Uploaded the current interface and turned on AssemblyAI in the live app. The
first real recording, 6 seconds of a synthetic voice, came back as text in about
4 seconds (`convex/speech.ts`). The same request without the speaker's agreement
was refused (`convex/http.ts`).

### 2026-12-22 - f6a7e0a: absent terms are names
A review of our own test found that many of the absent terms were on the page in
other words, so a careful reader looked like a guesser. An absent term is now a
name (a tool, a certificate, a language), because a page either gives a name or
does not (`shared/terms.ts`). On 12 invented resumes kept aside for this, hinted
terms fell from 66 to 8 of 120 (that run is not in this repository; the published
one, two entries below, found 10 of 60). A true term that was not tested but was
named from memory is now shown (`convex/looks.ts`). The app records which part of the
page was on screen, and says when nobody scrolled to a term (`src/look/onScreen.ts`).
A denial such as "no Excel" is no longer credited, and an absent term named from
memory counts as a guess (`shared/score.ts`). Uploads are checked by their first
bytes (`convex/http.ts`).

### 2026-12-22 - cd73734: testing a new version
"Test a new version" on the results page starts a second test with the same
posting, keeps the terms that are still on the page, and tests up to two that
were added. The counts of both versions stand side by side, live
(`shared/compare.ts`, `src/results/Comparison.tsx`, `convex/results.ts`). A
browser that saw an earlier version is refused, because its reader would
remember the page (`convex/looks.ts`). Convex features: a live query across
linked pages, indexes.

### 2026-12-22 - 812f0f7: absent terms fit the job
The entry above, "absent terms are names", had a hole: whoever tapped everything
that was not a name scored well without seeing the page. An absent term is now of
the same kind as the tested term it stands in for, and comes from the job's own
family (`shared/terms.ts`, `shared/jobs.ts`). Tapping by kind now scores within
20 points of 0 on our test resumes. We then measured clever guessing on 12 new
invented resumes. It still scores about half: two AI readers without the page
averaged 58 and 49, no better than before. 10 of 60 absent terms were hinted at.
We published the resumes and every verdict, and changed the texts that claimed
more (`tests/data/absent-terms.json`, `tests/unit/absent-terms.test.ts`). An upload is
now refused unless its header gives a width and a height (`convex/imageSize.ts`).

### 2026-12-22 - d6a1056, 1df9468: two cold reads
We had two AI models judge the entry cold, and fixed what they found. The browser
alone kept the first question ahead of the list of terms; now `looks.recall`
stores that answer, and `looks.questions` returns nothing before it
(`convex/looks.ts`). The link field shows only where Firecrawl has a key
(`postings.enabled`). A slow test machine showed that every function built the
whole word index as it loaded; it is now built on first use (`shared/terms.ts`). A real AssemblyAI run is recorded, and its
stray comma showed that "food, hygiene" was not credited as "food hygiene". It is
now (`tests/e2e/partners.ts`, `tests/data/partner-runs.json`).

### 2026-12-22 - the posting reader, measured on real postings
Two AI readers marked what 64 public job postings ask for; the 32 kept aside are
published. The reader found 39% of
what both had marked, and took headings such as "Minimum Qualifications" for
certificates. It now also reads the grammar of the lines: lists after "experience
with", the objects of duties, licences by the work they are for
(`shared/phrases.ts`, `shared/grammar.ts`). Pay, perks and legal text are cut
sentence by sentence, so a posting pasted as one paragraph keeps its requirements
(`shared/posting.ts`). On the 32 postings it had not seen it found 52%,
and 73% of its terms were marked by a reader (`tests/data/real-postings.json`). Three of the 12 published resumes now
get other test terms, so we measured those again with new readers: 7 of 60 absent
terms hinted at, guessers at 62 and 53 (`tests/data/absent-terms.json`).

### 2026-12-22 - another cold read
Pay named early in a one-paragraph posting ended the job; now the duties after it
are read (`shared/posting.ts`). A safety job listed "Suicide" among its
requirements; what a job protects people from is no longer a term
(`shared/grammar.ts`). "I saw food, hygiene" is credited, and "not sure about
Excel" does not name Excel (`shared/terms.ts`).

### 2026-12-22 - an interface review
The reveal has a one-line headline with the next step under it, and a phone
shows the lists before the page (`src/look/DemoReveal.tsx`). Results say a term
was not named or picked, where they said it was not remembered, and report a
"maybe" as a maybe (`src/results/words.ts`, `shared/score.ts`). Terms that are
sent but not tested are folded away with their count (`src/new/TestStep.tsx`).
The posting reader drops words about the vacancy itself, such as bonuses and
section headings (`shared/phrases.ts`).

### 2026-12-23 - five reviews
A look cannot start again once its first answer is in (`convex/looks.ts`), and
AssemblyAI transcribes 21 seconds at most (`convex/speech.ts`). Offline, the
screens say they are waiting (`src/ui/SlowNote.tsx`).

### 2026-12-23 - what one visitor alone could not see
`/both` shows both ends of a test at once, from the live state of the look
(`src/pages/BothSides.tsx`). Spoken answers appear while the person speaks: the
browser streams to AssemblyAI's EU servers with a token from `speech.start`
(`convex/speech.ts`, `src/look/liveWords.ts`). The owner's page and the comparison
of two versions open blank except for what stuck (`src/results/MarkedPage.tsx`,
`src/results/Comparison.tsx`). "month-end" for "month-end close" is no longer
called not named (`shared/terms.ts`). The film is in `docs/`.
