# Hackathon log

- **Project:** Six Second Look
- **Event:** Build Break
- **What it does:** Shows your resume to a real person for six seconds, once, and then shows you what they remembered and how much of it the job posting asks for.
- **Live app:** https://canny-snail-500.convex.site
- **Repo:** https://github.com/shiran-yu/six-second-look
- **Frontend:** Convex static hosting
- **Convex deployment:** https://canny-snail-500.convex.cloud
- **Components:** @convex-dev/static-hosting, @convex-dev/rate-limiter, @convex-dev/aggregate, @convex-dev/workpool
- **Partner stack:** convex, firecrawl, assemblyai
- **Convex features:** schema, indexes, queries, mutations, actions, HTTP actions, scheduled functions, crons, file storage, realtime queries, components
- **Auth:** none
- **AI models:** no language model; assemblyai-stt-3-7-realtime (AssemblyAI streaming speech to text)
- **Started:** 2026-12-22T12:19:28Z
- **Last updated:** 2026-12-28T11:25:00Z

## Partner evidence

- **Convex:** one transaction opens a look, a scheduled function closes it, live queries fill the owner's page and carry the start to a whole room, HTTP actions serve the page image, crons delete old pages, and four components handle static hosting, rate limits, finished-look counts and posting retries (`convex/schema.ts`, `convex/looks.ts`, `convex/live.ts`, `convex/rooms.ts`, `convex/results.ts`, `convex/limits.ts`, `convex/http.ts`, `convex/crons.ts`, `convex/convex.config.ts`)
- **Firecrawl:** reads job links via `/v2/scrape` (`rawHtml` and `markdown`) through a workpool with retries, 7-day canonical URL caching with stale fallback and SSRF/LinkedIn guards, feeding our deterministic parser and pre-look job-match map; on in the live app since 2026-12-25, reading 11 of 12 real postings (`convex/postings.ts`, `shared/posting.ts`, `src/new/JobMatchMap.tsx`, `tests/data/partner-runs.json`)
- **AssemblyAI:** streams 16-bit PCM from a browser AudioWorklet directly to EU v3 WebSocket (`assemblyai-stt-3-7-realtime`) with pre-connect buffering and no resume-term keyterm boosting (preventing hallucinated recall), authorized by 15 s server tokens with consent gate, 3-tier rate limits and malformed-JSON quota refund, pushing matched terms live via `convex/live.ts`; on since 2026-12-22, 1.2 s to first words in a recorded synthetic-voice run on production, verified in Chromium, Firefox and WebKit (`convex/assemblyai.ts`, `convex/limits.ts`, `src/look/micWorklet.js`, `src/look/liveWords.ts`, `src/look/VoiceNote.tsx`, `tests/data/partner-runs.json`)

## Log

### 2026-12-22 - 64a6d05: the app
Built the core test: upload with browser-side redaction, one-time look closed by a scheduled
function (`410 Gone` on later requests; two requests with one ticket returns only one page in
`tests/convex/core.test.ts`), five questions, live results and 30-day deletion (`convex/resumes.ts`,
`convex/looks.ts`, `convex/http.ts`, `convex/results.ts`). The resume file and its text stay in the
browser; answers on real pages are kept for the owner only, while answers on examples are public
and the raw words are deleted when finished or within two days if abandoned (`docs/privacy.md`).
Rules parse resumes and postings and score answers (`shared/`); three made-up examples seed the
landing flow (`convex/seed.ts`). AssemblyAI live: 6 seconds of synthetic voice came back in about
4 s (`convex/assemblyai.ts`). Convex features: schema, indexes, queries, mutations, actions, HTTP
actions, scheduled functions, crons, file storage, realtime queries, components.

### 2026-12-22 - 812f0f7: fair absent terms, and a second version
Matched each absent decoy term to its target's kind (`shared/terms.ts`, `shared/jobs.ts`). Two AI
readers who never saw the page still averaged 62 and 53 of 100 on 12 invented resumes
(`tests/data/absent-terms.json`, `LIMITS.md`), so results separate what readers named from memory
before seeing the list. Added "Test a new version" to compare two versions live (`shared/compare.ts`,
`convex/results.ts`).

### 2026-12-22 - fd932d1: cold reads, and real postings
The server sends no term before the first answer is locked (`convex/looks.ts`). Extended the posting
reader to parse line grammar (`shared/phrases.ts`, `shared/grammar.ts`), raising recall from 39% to
52% on 32 unseen real postings (`tests/data/real-postings.json`).

### 2026-12-23 - f8a74b8: live recall, streamed voice and rooms
While a reader writes or speaks, `live.write` runs about once a second and stores only which terms
were named, never raw words, lighting them up live (`convex/live.ts`, `src/results/LiveSheet.tsx`).
Speech streams to AssemblyAI EU with a token from `assemblyai.start` (`convex/assemblyai.ts`,
`src/look/liveWords.ts`), and `/both` puts reader and owner side by side (`src/pages/BothSides.tsx`).
Added `/room` and `/r/<code>` so one host press reaches every phone through one live query
(`convex/rooms.ts`, `src/pages/Room.tsx`); skipping the shared rate-limit counter on a seat's first
look cut a 60-client second round from 8.6 s to 0.19 s (`tests/e2e/room.ts`).

### 2026-12-23 - e3e9d1e: blank-page reveal, saved picture and job links
The reveal shows a blank page with only what stuck over a trace of the print
(`src/look/StuckExample.tsx`, `src/results/blank.css`) and exports a browser-drawn PNG
(`src/results/picture.ts`). Owners see which tested terms a posting asked for, which are missing,
and where and when Firecrawl read it (`src/pages/New.tsx`, `convex/postings.ts`,
`src/results/TermLists.tsx`); job-number links that redirect without that number are refused.

### 2026-12-23 - 3c398a8: live sheet placement and before-and-after
Moved the live sheet above results (or beside the review link on wide screens;
`src/results/LiveSheet.tsx`, `src/pages/Results.tsx`), added `/before-and-after` with labelled
made-up answers (`src/pages/BeforeAndAfter.tsx`), ended `/both` with the full answer on both sides,
allowed one person to be owner and reader on the made-up resume (`src/new/LinksStep.tsx`), and
added a clean fallback when cached links older than seven days fail to refresh (`convex/postings.ts`).

### 2026-12-25 - a7f1539: postings are read from their links
Switched Firecrawl on in the live production deployment. It read 11 of 12 real postings in 1.4 to
4.5 s each (the twelfth page was gone); Duolingo's page returned 3 KB with no job text to a plain
request (not recorded), while Firecrawl found 16 terms. Affirm's posting put month-end close,
balance sheet reconciliations and Excel into the test and flagged 11 missing terms
(`tests/data/partner-runs.json`, `convex/postings.ts`).

### 2026-12-25 - e70c38b: solo reveal, posting checks and week 2 film
Linked solo looks below three answers to `/both` (`src/look/DemoReveal.tsx`), accounted for every
term a posting asks for in setup (`src/pages/New.tsx`, `tests/unit/new-example.test.ts`), verified
the made-up posting behind the example link live (`tests/data/partner-runs.json`), and recorded the
week 2 film from production.

### 2026-12-26 - 39942ed: untested words, 20-request race and answer replay
Printed words a reader writes now light up on made-up resumes, `/both` and room screens (common
words aside; real resume text still stays in the browser; `shared/printed.ts`, `convex/live.ts`).
Added "Try to get it twice" (20 concurrent requests with one ticket: 1 gets the page, 19 get
`410 Gone`; `src/look/Race.tsx`), the `/judges` tour, and two-press made-up test creation. The
server now stores per-term arrival times so "Play it back" replays words in the order they came to
mind (`shared/replay.ts`, `src/results/Replay.tsx`), and browsers that reached the questions on a
real page get no second try (`convex/looks.ts`, `convex/rooms.ts`).

### 2026-12-26 - e049343: two-person opener, fast room joins, practice readers and 3-browser speech
Added the two-person landing illustration (`src/look/StuckScene.tsx`). Numbered room places cut
60-client join time from 8 to 14 s down to 0.7 to 2.1 s, with all 60 clients receiving the page
within 0.33 s of each other (`convex/rooms.ts`, `tests/data/room-runs.json`); 77 browser
walkthroughs kept the page on screen for 5.6 to 6.5 s (`tests/data/viewing-times.json`). Fitted the
example page to laptop windows (`src/look/look.css`), added five labelled made-up practice readers
for solo room hosts (`shared/demo/practice.ts`), walked spoken answers through Chromium, Firefox
and WebKit, removed the unused `/api/page?ticket=` path (`convex/http.ts`), ended solo reveals on
the visitor's own result, captioned room yellow marks, and linked `/new?example=link` from `/judges`
for one-press Firecrawl (`src/pages/Room.tsx`, `src/pages/Judges.tsx`).

### 2026-12-26 - 124090e: cold recall vs list picks, landing replay and cleanup
Separated unprompted memory from list-only picks across the blank page, whole page, tally, `/both`
and saved PNG: solid yellow marks terms named from memory, a pale warm tint with a dashed outline
marks terms picked from the list only, and results add a "Named from memory only" switch
(`src/look/types.ts`, `src/results/BlankPaper.tsx`, `src/results/MarkedPage.tsx`,
`src/results/picture.ts`, `src/ui/HighlightLayer.tsx`, `src/ui/Mark.tsx`). Added "Play back what
came to mind" to solo demo reveals (`src/look/Questions.tsx`, `src/look/DemoReveal.tsx`,
`src/results/Replay.tsx`), a visibility-gated "Replay" button on the landing illustration
(`src/look/StuckExample.tsx`), 720p stopwatch visibility, a locked Q2 Back/Skip guard, keyboard
focus sync in `GlancePicker`, and staggered new cover boxes in `CoverEditor`. Removed the inactive
video-generation stub and unused `convex-helpers` dependency while keeping browser read-aloud
(`src/results/HearIt.tsx`), fixed voice rate-limit refunds (`convex/limits.ts`,
`convex/assemblyai.ts`), and aligned `/judges` and docs (`src/pages/Judges.tsx`,
`src/pages/How.tsx`, `docs/privacy.md`).

### 2026-12-27 - 65edb07: spent-ticket receipt, job-match spatial map, fold line and claim guard
Added a live spent-ticket `410 Gone` server receipt ("Try to fetch it again") to solo demo reveals
(`src/look/TicketReceipt.tsx`, `src/look/DemoReveal.tsx`, `convex/looks.ts`), a covered-page
job-match spatial map on `/new` step 3 using teal outlines so yellow stays reserved for human memory
(`src/new/JobMatchMap.tsx`, `src/pages/New.tsx`), and a median six-second scroll-reach fold line on
results from three real answers on, ignoring sample answers (`shared/fold.ts`, `convex/results.ts`,
`src/results/MarkedPage.tsx`, `src/results/words.ts`). Guarded voice token JSON parsing to refund
voice quota on malformed responses (`convex/assemblyai.ts`) and added an automated claim-and-link
drift check to CI (`scripts/check-claims.mjs`, `.github/workflows/check.yml`).

### 2026-12-28 - 49eb40f: week 3 production release (00bd9a1) and narrated film
Released build `00bd9a1` to production (`canny-snail-500`) after week 2 closed; browser walks
passed against production in Chromium, Firefox and WebKit (including live AssemblyAI streaming voice
and live Firecrawl job reading). Recorded the fresh 109-second narrated walkthrough (`docs/film.mp4`,
`docs/film.srt`, `docs/look.gif`) on production with an uncut silent six-second look, cold-recall vs
list-pick highlights, a live Firecrawl read of a public job posting, live AssemblyAI transcription,
synchronized rooms and the 20-request `410 Gone` ticket race, then tightened four voiceover lines to
match `LIMITS.md` and `docs/privacy.md`. Has not been tried with job seekers or recruiters
(`LIMITS.md`); unit tests, Convex function tests, claim checks and browser walks run on push
(`tests/`, `.github/workflows/check.yml`).
