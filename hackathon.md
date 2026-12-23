# Hackathon log

- **Project:** Six Second Look
- **Event:** Build Break
- **What it does:** Shows your resume to a real person for six seconds, once, and then shows you what they remembered and how much of it the job posting asks for.
- **Live app:** https://lovely-lion-470.convex.site
- **Repo:** private
- **Frontend:** Convex static hosting
- **Convex deployment:** https://lovely-lion-470.convex.cloud
- **Components:** @convex-dev/static-hosting, @convex-dev/rate-limiter, @convex-dev/aggregate, @convex-dev/workpool
- **Partner stack:** convex, assemblyai; firecrawl is built and has not run on the live app yet
- **Convex features:** schema, indexes, queries, mutations, actions, HTTP actions, scheduled functions, crons, file storage, realtime queries, components
- **Auth:** none
- **AI models:** no language model; assemblyai-stt-3-7-realtime (AssemblyAI streaming speech to text); elevenlabs-flash-v2 and hedra-avatar (Hedra film), off
- **Started:** 2026-12-22T12:19:28Z
- **Last updated:** 2026-12-23T13:16:00Z

## Partner evidence

- **Convex:** schema, one-time looks closed by a scheduled function, page images over HTTP actions, live results, crons, four components (`convex/schema.ts`, `convex/looks.ts`, `convex/http.ts`, `convex/results.ts`, `convex/crons.ts`, `convex/convex.config.ts`)
- **Firecrawl:** reads a job posting from its link, and what the posting asks for is tested first; pasted text works without it; not yet called from a running deployment (`convex/postings.ts`, `shared/posting.ts`)
- **AssemblyAI:** optional, turns a spoken answer into text after the speaker agrees; on in the live app since 2026-12-22, with recorded runs (`convex/assemblyai.ts`, `src/look/VoiceNote.tsx`, `src/look/liveWords.ts`, `tests/data/partner-runs.json`)

## How it works

- **Try it first:** the first screen is the test itself, on an invented resume. No account, no setup.
- **One look:** a ticket gets the page image once. The same transaction that opens the look sets its closing time, a scheduled function closes it, and any later request gets `410 Gone` (`convex/looks.ts`, `convex/http.ts`).
- **What is measured:** reviewers write what they remember before they see any terms, and the server sends the terms only once it has that answer. Then they pick from up to twelve: about seven are on the page, the rest are not and catch careless tapping. Score = targets remembered / targets shown - decoys tapped or named / decoys shown (`shared/score.ts`). Terms come from word lists and rules (`shared/terms.ts`).
- **What the job asks for:** what the posting asks for is tested first, and the owner sees which requirements we did not find on the page (`shared/posting.ts`).
- **See it alone:** `/both` shows the look and the owner's side at once: the server closing the look, the refused second request, and a link to the results (`src/pages/BothSides.tsx`).
- **Together:** `/room` puts one page in front of up to 60 phones at the same moment. The big screen marks where terms were named, and writes the words once everyone is done or the host asks (`convex/rooms.ts`, `src/pages/Room.tsx`).
- **Live:** while the reader writes or says what they remember, each term they name lights up on an empty page in front of the owner (`convex/live.ts`). The finished answer arrives without a reload (`convex/results.ts`).
- **Privacy:** the file and its text stay in the browser. The server gets a picture with the contact details it recognised covered, a tiny blurred copy, the terms with their places, and the job titles. Pages go after 30 days or on request.
- **Built, not active:** a Hedra film of the results (`convex/verdicts.ts`, `src/results/HedraFilm.tsx`). The wallet is not funded, and it has made no film.
- **Tests:** `tests/unit/`, `tests/convex/` and a browser walk (`tests/e2e/walkthrough.ts`), on every push to `main`.

## Log

### 2026-12-22 - 64a6d05: the app
Tables and indexes for pages, terms, looks, answers, postings and films, and the
four components (`convex/schema.ts`, `convex/convex.config.ts`). The logic that
reads resumes and postings into short terms, picks terms the page does not say,
and scores an answer (`shared/terms.ts`, `shared/posting.ts`, `shared/score.ts`).

The backend: a page image that is served once per ticket, a server clock that
opens the questions, live results, deletion after 30 days, rate limits, and
uploads checked for type and size (`convex/looks.ts`, `convex/http.ts`,
`convex/results.ts`, `convex/resumes.ts`). The Firecrawl reader, the optional
AssemblyAI answer, and the Hedra film, which is off (`convex/postings.ts`,
`convex/assemblyai.ts`, `convex/verdicts.ts`). Convex features: queries, mutations,
actions, HTTP actions, scheduled functions, crons, file storage.

The look, upload and results screens. Three invented example resumes with
labelled sample answers that are never counted (`scripts/build-demo-pages.ts`,
`convex/seed.ts`). After a look at one, the page comes back blank except for what
the reader remembered (`src/look/DemoReveal.tsx`). The upload screen offers a
made-up resume and posting (`src/new/example.ts`). One browser counts once, and a
person gets one retry within a minute (`convex/looks.ts`). The posting reader
covers 28 lines of work (`shared/lexicon.ts`).

Checks on every push, with a browser walk through the whole app
(`tests/e2e/walkthrough.ts`, `.github/workflows/check.yml`), and what is claimed
and what is not (`CLAIMS.md`, `LIMITS.md`). AssemblyAI is on in the live app: the
first recording, 6 seconds of a synthetic voice, came back as text in about 4
seconds, and the same request without the speaker's agreement was refused
(`convex/assemblyai.ts`).

### 2026-12-22 - 812f0f7: fair absent terms, and a second version
A review of our own test found that many absent terms were on the page in other
words, so a careful reader looked like a guesser. We first made them all names,
which had a hole: whoever tapped everything that was not a name scored well
without seeing the page. An absent term is now of the same kind as the tested
term it stands in for, and comes from the job's own family (`shared/terms.ts`,
`shared/jobs.ts`). Tapping by kind now scores within 20 points of 0 on our test
resumes. Clever guessing still scores about half: on 12 new invented resumes, two
AI readers without the page averaged 58 and 49, no better than before, and 10 of
60 absent terms were hinted at. We published the resumes and every verdict, and
changed the texts that claimed more (`CLAIMS.md`, `LIMITS.md`,
`tests/data/absent-terms.json`, `tests/unit/absent-terms.test.ts`).

"Test a new version" starts a second test with the same posting, keeps the terms
that are still on the page, and tests up to two that were added. The counts of
both versions stand side by side, live (`shared/compare.ts`,
`src/results/Comparison.tsx`, `convex/results.ts`). A browser that saw an earlier
version is refused (`convex/looks.ts`). Convex features: a live query across
linked pages, indexes.

A true term that was not tested but was named is shown. The app records which
part of the page was on screen (`src/look/onScreen.ts`). A denial such as "no
Excel" is not credited, and an absent term named from memory counts as a guess
(`shared/score.ts`). An upload is refused unless its header gives a width and a
height (`shared/imageSize.ts`).

### 2026-12-22 - fd932d1: cold reads, and real postings
Two AI models judged the entry cold. The browser alone kept the first question
ahead of the list of terms; now `looks.recall` stores that answer, and
`looks.questions` returns nothing before it (`convex/looks.ts`). The link field
shows only where Firecrawl has a key (`postings.enabled`). A recorded AssemblyAI
run showed that "food, hygiene" was not credited as "food hygiene". It is now
(`tests/e2e/partners.ts`, `tests/data/partner-runs.json`).

Two AI readers marked what 64 public job postings ask for; the 32 kept aside are
published. The posting reader found 39% of what both had marked. It now also
reads the grammar of the lines: lists after "experience with", the objects of
duties, licences by the work they are for (`shared/phrases.ts`,
`shared/grammar.ts`). Pay, perks and legal text are cut sentence by sentence
(`shared/posting.ts`). On the 32 postings it had not seen it found 52%, and 73% of
its terms were marked by a reader (`tests/data/real-postings.json`). The absent
terms, measured again with new readers: 7 of 60 hinted at, guessers at 62 and 53.
Pay named early in a one-paragraph posting no longer ends the job, and what a job
protects people from, such as "Suicide" in a safety job, is no term.

An interface review: the reveal has a one-line headline with the next step under
it, and a phone shows the lists before the page (`src/look/DemoReveal.tsx`).
Results say a term was not named or picked, where they said it was not
remembered (`src/results/words.ts`). Terms that are sent but not tested are folded
away with their count (`src/new/TestStep.tsx`).

### 2026-12-23 - 4cbb970: five reviews
A look cannot start again once its first answer is in (`convex/looks.ts`).
AssemblyAI transcribed 21 seconds at most, until streaming replaced uploads (next
entry). Offline, the screens say they are waiting (`src/ui/SlowNote.tsx`).

### 2026-12-23 - 2b7119a: what one visitor alone could not see
`/both` shows both ends of a test at once, from the live state of the look
(`src/pages/BothSides.tsx`). Spoken answers appear while the person speaks: the
browser streams to AssemblyAI's EU servers with a token from `assemblyai.start`
(`convex/assemblyai.ts`, `src/look/liveWords.ts`). The owner's page and the comparison
of two versions open blank except for what stuck (`src/results/MarkedPage.tsx`,
`src/results/Comparison.tsx`). Half-named terms are shown as such
(`shared/terms.ts`).

### 2026-12-23 - f5b005a: the owner watches a memory being written
The words of the first answer go to a mutation about once a second. It stores
which terms they name, never the words, and the owner's page lights them up by a
live query (`convex/live.ts`, `src/results/LiveSheet.tsx`). A reader can agree to
the microphone before the look, so it opens by itself when the page is gone
(`src/look/Cover.tsx`). A term counts only when its words stand together
(`shared/terms.ts`). The words on the blank page are large enough for a phone
(`src/results/StuckLabels.tsx`).

### 2026-12-23 - 533307d: a whole room looks at once
`/room` opens a room for an example or for one's own page (`convex/rooms.ts`,
`src/pages/Room.tsx`). Phones wait at `/r/<code>` (`src/pages/Seat.tsx`), and one
press by the host reaches all of them through the same live query. The big screen
marks a term only after an answer with it is sent, so it confirms no guess.
Everyone who begins used to write one rate limit counter; in a room, joining has
counted them. With 60 clients, all had the page within 0.4 s of each other
(`tests/e2e/room.ts`).

### 2026-12-23 - a8bdaa6: a picture to send
The blank page can be saved as a picture, drawn on a canvas in the browser: the
remembered terms and counts, never the resume (`src/results/picture.ts`). With many
terms the letters get smaller, so that each keeps a line (`src/results/labelPlaces.ts`).

### 2026-12-23 - c0e0c9d: the result on the first screen
The start shows an example of what comes back: a page blank except for what stuck
(`src/look/StuckExample.tsx`). New browsers begin with the resume that hides its best
fact, and the reveal says what was missed (`src/look/words.ts`). The first question
stands on the emptied paper. The README opens with the look as a moving picture.

### 2026-12-23 - f8a74b8: a second round starts together too
The room test now runs twice with the same 60 clients (`tests/e2e/room.ts`). The second
time they had the page within 8.6 s, not 0.2, all writing one rate limit counter. A seat
now has its first look free (`convex/rooms.ts`): 0.19 s.
