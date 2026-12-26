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
- **Last updated:** 2026-12-26T10:53:19Z

## Partner evidence

- **Convex:** one transaction opens a look, a scheduled function closes it, live queries fill the owner's page and carry the start to a whole room, HTTP actions serve the page image, crons delete old pages, four components (`convex/schema.ts`, `convex/looks.ts`, `convex/live.ts`, `convex/rooms.ts`, `convex/http.ts`, `convex/crons.ts`, `convex/convex.config.ts`)
- **Firecrawl:** reads a job posting from its link into the terms that are tested first, through a workpool with retries; on in the live app since 2026-12-25, when it read 11 of 12 real postings (`convex/postings.ts`, `shared/posting.ts`, `tests/data/partner-runs.json`)
- **AssemblyAI:** optional, turns a spoken answer into text after the speaker agrees; on in the live app since 2026-12-22, with recorded runs (`convex/assemblyai.ts`, `src/look/VoiceNote.tsx`, `src/look/liveWords.ts`, `tests/data/partner-runs.json`)

## Measured

- **One look:** two requests with one ticket, and only one gets the page (`tests/convex/core.test.ts`).
- **Six seconds:** on screen for 5.6 to 6.5 s in 77 browser walkthroughs up to 2026-12-26 (`tests/data/viewing-times.json`).
- **A room:** 60 clients on one computer had the page within 0.33 s of each other (`tests/data/room-runs.json`).
- **What it cannot do:** two AI readers who never saw the page still averaged 62 and 53 of 100, on 12 invented resumes. So the results show apart what a reader named from memory before seeing any term. It has not been tried with job seekers or recruiters (`LIMITS.md`).

## How it works

- **One look:** a ticket gets the page image once. The transaction that opens the look also sets its closing time, a scheduled function closes it, and any later request gets `410 Gone` (`convex/looks.ts`, `convex/http.ts`).
- **The score:** reviewers write what they remember, and only then does the server send up to twelve terms: about seven from the page, the rest not on it. Score = targets remembered / targets shown - decoys tapped or named / decoys shown (`shared/score.ts`). What the job posting asks for is tested first (`shared/posting.ts`).
- **Try it alone:** the first screen is the test itself, on an invented resume. `/both` adds the owner's side, live, and a race of 20 requests for one page.
- **Interface:** React and Vite, for computers and phones, light and dark. The browser walk (Chromium; WebKit and Firefox by hand) goes through the screens in both sizes and checks that they do not scroll sideways at 360 px (`src/`, `tests/e2e/walkthrough.ts`). Taking a look needs sight, because the page is a picture (`LIMITS.md`).
- **Privacy:** the file and its text stay in the browser. The server gets a picture with the contact details it recognised covered, a tiny blurred copy, the terms with their places, what the posting asks for that the page does not say, the job titles offered, and a random key for the browser. A reader's answer is kept for the page's owner only; on an example the words are deleted once compared. Pages go after 30 days or on request.
- **Built, not active:** Hedra makes a film of the results (`convex/verdicts.ts`). The wallet is not funded, and it has made no film.
- **Tests:** 389 unit tests, 128 tests of the Convex functions, such as "nothing about the questions leaks before the look is closed", and a browser walk, on every push to `main` (`tests/`, `.github/workflows/check.yml`).

## Log

### 2026-12-22 - 64a6d05: the app
The whole test: upload, one look, questions, live results, deletion after 30 days
(`convex/resumes.ts`, `convex/looks.ts`, `convex/http.ts`, `convex/results.ts`). Rules
read resumes and postings and score an answer (`shared/`). Three invented resumes to try
it on (`convex/seed.ts`). AssemblyAI on in the live app: 6 seconds of a synthetic voice
came back as text in about 4 (`convex/assemblyai.ts`). Convex features: schema, indexes,
queries, mutations, actions, HTTP actions, scheduled functions, crons, file storage.

### 2026-12-22 - 812f0f7: fair absent terms, and a second version
A review of our own test found absent terms that were on the page in other words. An
absent term is now of the same kind as the tested term it stands in for
(`shared/terms.ts`, `shared/jobs.ts`). Clever guessing still scores about half, and we
published every verdict (`tests/data/absent-terms.json`). "Test a new version" shows the
counts of both versions side by side, live (`shared/compare.ts`, `convex/results.ts`).

### 2026-12-22 - fd932d1: cold reads, and real postings
The server now sends no term before the first answer is stored; until then only the
browser held them back (`convex/looks.ts`). The posting reader found 39% of what two AI
readers had both marked. It now also reads the grammar of the lines (`shared/phrases.ts`,
`shared/grammar.ts`), and found 52% on 32 postings it had not seen
(`tests/data/real-postings.json`).

### 2026-12-23 - f5b005a: the owner watches a memory being written
While a reader writes or speaks, the words go to a mutation about once a second. It stores
which terms they name, never the words, and a live query lights them up on the owner's
page (`convex/live.ts`, `src/results/LiveSheet.tsx`). Speech streams to AssemblyAI's EU
servers with a token from `assemblyai.start` (`convex/assemblyai.ts`). `/both` shows
reader and owner at once (`src/pages/BothSides.tsx`).

### 2026-12-23 - f8a74b8: a whole room looks at once
`/room` opens a room, phones wait at `/r/<code>`, and one press by the host reaches all
of them through the same live query (`convex/rooms.ts`, `src/pages/Room.tsx`). With 60
clients on one computer, a second round took 8.6 s, because all wrote one rate limit
counter. A seat now skips it for its first look: 0.19 s (`tests/e2e/room.ts`).

### 2026-12-23 - fb2efe3: what comes back, on the first screen
The start shows a page emptied except for what stuck, over a trace of the print
(`src/look/StuckExample.tsx`, `src/results/blank.css`). After a look, the page with the
remembered terms can be saved as a picture, drawn in the browser
(`src/results/picture.ts`).

### 2026-12-23 - e3e9d1e: the link says what it did
For any posting the owner now sees which terms of the test it asked for, and which it asks for
in vain. Once Firecrawl is switched on, a posting read from a link also shows where it was read
and when (`src/pages/New.tsx`, `convex/postings.ts`). A link with a long job number that lands on
an address without it is refused, because closed jobs often redirect to the employer's list of
jobs (tested against stand-ins). The results name
the posting first (`src/results/TermLists.tsx`).

### 2026-12-23 - 87640fa: the live moment stands where the owner looks
While somebody answers from memory, the owner's page now shows that above the results. On a wide
screen it stands beside the review link when the page was opened before the first answer. The sheet there is the owner's own page: it loses its print, and each term lights up on
the trace (`src/results/LiveSheet.tsx`, `src/pages/Results.tsx`). On `/both` it stays an empty
sheet, because the reader sits at the same screen.

### 2026-12-23 - 3c398a8: what to do with the answer
`/before-and-after` shows a page tested, changed and tested again, with made-up answers and labelled
so (`src/pages/BeforeAndAfter.tsx`). `/both` ends with the whole answer on both sides. With the
made-up resume, one person can be owner and reader (`src/new/LinksStep.tsx`). Two faults fixed:
the first term named waited for the sweep over the page, and a link read more than seven days ago
was refused when no page could be read that day. Its old reading is used now (`convex/postings.ts`).

### 2026-12-25 - a7f1539: postings are read from their links
Firecrawl is on in the live app, which now runs on the production deployment. It read 11 of 12
real postings, and the twelfth page was gone. Duolingo's page sends a plain request 3 KB
without a word about the job (not recorded), and Firecrawl finds 16 terms in it. Three tests were then made from links:
a posting by Affirm put month-end close, balance sheet reconciliations and Excel into the test, and
told the owner of 11 things it asks for that the resume does not say
(`tests/data/partner-runs.json`, `convex/postings.ts`).

### 2026-12-25 - ea6e680: the solo look leads to the owner's side
A single visitor's look used to end on the results of a page that few have answered. Below three
answers it now leads to `/both`, where the words light up for the owner (`src/look/DemoReveal.tsx`).
The form accounts for every term a posting asks for (`src/pages/New.tsx`), and the title of the
made-up posting no longer keeps "payroll" out of the test (`tests/unit/new-example.test.ts`).

### 2026-12-26 - e70c38b: the film shows a posting read from its link
The film of week 2 has the owner paste the link of a real job at Cloudflare:
Firecrawl reads it, and four of the terms it asks for go into the test. The made-up posting behind
the example link was read and tested on the live app too (`tests/data/partner-runs.json`).

### 2026-12-26 - fd06b9b: what a reader wrote lights up, tested or not
People wrote true facts about the made-up resumes, such as "team of 26", and the result ignored them,
because only the tested terms counted. Now the printed words they wrote light up, a few common ones aside, on the result and
live on `/both`, and the result opens with "You wrote 9 of the page's 384 words." (`shared/printed.ts`,
`convex/live.ts`). The score still rests on the tested terms, and the text of a real resume still
stays in its owner's browser. "Try to get it twice" sends 20 requests at once with one ticket: one
gets the page, 19 get `410 Gone` (`src/look/Race.tsx`). `/judges` is a short tour. The made-up resume
now makes a test in two presses, and one person can host a room and join it on the same device.

### 2026-12-26 - 39942ed: an answer can be played back
Owners saw words light up only if they were watching at that moment. The server now keeps how long
after the look each term first came up, and "Play it back" lets them land again in that order
(`convex/looks.ts`, `shared/replay.ts`, `src/results/Replay.tsx`). A room's big screen also shows the
printed words that no test asked for, and a browser that has reached the questions of a real page
gets no second try, even if the picture is asked for again (`convex/rooms.ts`, `convex/looks.ts`).

### 2026-12-26 - ff2fdae: two people on the first screen, and no queue at the door
One says what stuck, the other sees it on the resume (`src/look/StuckScene.tsx`). People
who join a room take numbered places, so nobody counts the seats: 60 clients at once are
in after 0.7 to 2.1 s, before it was 8 to 14 (`convex/rooms.ts`,
`tests/data/room-runs.json`).

### 2026-12-26 - 4fc00a1: the first minute, alone
On a laptop most tested terms of the example were below the edge of the window, so its page now fits
the window (`src/look/look.css`). A host who is alone can send five practice readers into a room,
always labelled as made up (`convex/rooms.ts`, `shared/demo/practice.ts`).
