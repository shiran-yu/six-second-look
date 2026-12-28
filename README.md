# Six Second Look

**Show your resume to a real person for six seconds. Then see what stuck.**

![Somebody presses "Show me the resume" and reads for six seconds. The page is gone, and they write what they remember: waitress, tea rooms, friendly. The page comes back blank except for Waitress in solid yellow, tea rooms and friendly from memory, and two terms picked from a list in dashed boxes, and says that she runs the whole restaurant, with a team of 26](docs/look.gif)

*Recorded on the live app, with the six seconds uncut and only the first of five questions shown. The resume is made up and we chose the answers. The same holds for the film, where the spoken answer is a synthetic voice.*

**[Try it live](https://canny-snail-500.convex.site)**, no account · [Film, 109 seconds, with narration](docs/film.mp4?raw=true), downloads 8 MB ([captions](docs/film.srt)) · [Build log](hackathon.md) · [Claims and their tests](CLAIMS.md) · [Limits](LIMITS.md)

- **One look, kept by the server.** Each reader gets the page once. A Convex scheduled function closes the look, and every later request with their ticket gets `410 Gone`. After an example look, a server receipt lets you press "Try to fetch it again" to verify the live `410 Gone` response on your spent ticket.
- **You watch it land.** While the reader writes or speaks, each term they name lights up on your page, which has lost its print. A Convex live query brings it, without a reload. If you were not there (or after your own solo look on an example), play the answer back: each term lands again, in the order it came to mind.
- **People do the measuring.** No language model rates your resume. Readers answer from memory first. On the blank page and results, terms named from memory appear in solid yellow, apart from terms picked only from the list (dashed tint), with a "Named from memory only" switch on results. Terms that were never on the page catch careless tapping, though [not clever guessing](LIMITS.md).
- **A whole room at once.** One press reaches every phone through one live query. With 60 clients on one computer, all had the page within 0.4 seconds of each other. A host who is alone can send in five made-up practice readers.

## For judges

The same tour is in the app: [/judges](https://canny-snail-500.convex.site/judges).

- **One minute:** open the [live app](https://canny-snail-500.convex.site) and press "Show me the resume". You are the recruiter. Afterwards, press "Play back what came to mind" to watch your own words land again on the blank page, press "Try to fetch it again" on the server receipt to see `410 Gone` on your spent ticket, or replay the two-person illustration on the cover.
- **Both ends, alone:** [/both](https://canny-snail-500.convex.site/both) puts the reader on one side, and on the other what the server does and the owner sees, live. Choose "Answer the first question by voice" on the cover to try AssemblyAI live and watch spoken terms light up on the owner's page. "Try to get it twice" under them sends 20 requests at once with one ticket: one gets the page, 19 get `410 Gone`.
- **With your phone:** open [/room](https://canny-snail-500.convex.site/room) on a laptop, press one of the "Open a room: ..." buttons, scan the code, press "Start for everyone". Without a phone, press "Send in five practice readers" first: they are made up, and their words are there half a minute after the start.
- **What it is for:** [/before-and-after](https://canny-snail-500.convex.site/before-and-after) shows a page tested, changed and tested again. It is an example with made-up answers.
- **As the owner:** press "Test your own resume". "Try it with a made-up resume" gives you one with its posting filled in. To watch Firecrawl read the made-up posting in one press, open [/new?example=link](https://canny-snail-500.convex.site/new?example=link) (or press "Read a posting from its link" at step 3 with the link of a real job). Step 3 draws a job-match map showing where the posting's terms sit by vertical third on your covered page before anyone looks. Create it, open its results, take the look in a second window, and watch your words arrive. Then press "Test a new version" on the results page, choose [this file](public/made-up-resume-2.pdf), and open the new link in a private window, because a browser that saw the first version is refused.
- **The code to read first:** [`convex/looks.ts`](convex/looks.ts), the look that opens once and is closed by the server.

## Built with

| Partner | What it does | File |
|---|---|---|
| Convex | Database, live results, the server clock, page images, rooms, scheduled deletion and hosting | [`convex/looks.ts`](convex/looks.ts), [`convex/live.ts`](convex/live.ts), [`convex/rooms.ts`](convex/rooms.ts), [`convex/results.ts`](convex/results.ts), [`convex/http.ts`](convex/http.ts), [`convex/convex.config.ts`](convex/convex.config.ts) |
| AssemblyAI | Streams 16-bit PCM from a browser AudioWorklet to EU v3 WebSocket (`assemblyai-stt-3-7-realtime`) using short-lived server tokens (audio never reaches us; no keyterm boosting), lighting up matched terms on the owner's blank page as they are said. On in the live app: 1.2 s to first words in a recorded synthetic-voice run on production ([recorded runs](tests/data/partner-runs.json)), verified in Chromium, Firefox and WebKit | [`convex/assemblyai.ts`](convex/assemblyai.ts), [`src/look/liveWords.ts`](src/look/liveWords.ts), [`src/look/micWorklet.js`](src/look/micWorklet.js), [`src/look/VoiceNote.tsx`](src/look/VoiceNote.tsx) |
| Firecrawl | Reads a job posting from its link, so that what the posting asks for is tested first. On in the live app: on 2026-12-25 it read 11 of 12 real postings in 1.4 to 4.5 seconds each, and the twelfth page was gone. One of them, by Duolingo, sends a plain request 3 KB without a word about the job (not recorded), and Firecrawl finds 16 terms ([recorded runs](tests/data/partner-runs.json)) | [`convex/postings.ts`](convex/postings.ts), [`shared/posting.ts`](shared/posting.ts) |

What a link does to the test of [the made-up resume](public/made-up-resume.pdf), on the live app, 2026-12-25 and 26:

| Posting | Asked for and on the page, so tested | Asked for and not on the page |
|---|---|---|
| [Senior Accountant, Affirm](https://job-boards.greenhouse.io/affirm/jobs/8220084003) | month-end close, balance sheet reconciliations, Excel | CPA, GAAP, NetSuite, variance analysis and 7 more |
| Accountant, SpaceX | Excel | CPA license, GAAP, SQL, fixed assets and 6 more |
| [Finance Manager](https://canny-snail-500.convex.site/made-up-posting.html), made up by us | accounts payable, VAT returns, payroll, Sage, Xero, bookkeeping | CIPP |

Without the keys of its partners the app still works, on Convex alone.

Four Convex components, each with one job:

| Component | Job |
|---|---|
| `@convex-dev/static-hosting` | Serves the site from the same deployment as the backend |
| `@convex-dev/rate-limiter` | Limits uploads, looks, rooms, postings and spoken answers |
| `@convex-dev/aggregate` | Counts finished looks per page |
| `@convex-dev/workpool` | Reads two postings at a time through Firecrawl, and tries again when one fails for a moment |

## How the one-time look works

1. The button on a review link gives the reviewer a ticket, and the browser asks `/api/glimpse` for the page image with it.
2. In one transaction the server marks the ticket `open` and sets its closing time. Only then does it send the image. Any later request with that ticket gets `410 Gone`, also after a reload.
3. The browser shows the page for six seconds from the moment it appears. A scheduled function closes the look 7.5 seconds after it opened. The extra time is for the image to arrive. The questions start only after that.
4. The reviewer writes or says what they remember. Meanwhile the browser sends the words about once a second, and the server keeps only which terms they name and when (on an example also which other printed words), so the owner can see them live and answers can be played back (`live.write`). A reviewer of a real page is told so and is not shown, while writing, which words are right.
5. The first answer is locked (`looks.recall`). Only then does the server send the jobs and the terms to choose from. The whole answer is accepted once, within 15 minutes.

The same browser can start one more try within a minute of the closing time, in case the image never arrived, but not once it has reached the first question. The server does not check whether the image arrived. The example resumes can be looked at again, and a new answer replaces the earlier one.

What this cannot stop: a screenshot, a second phone, or someone asking for another look from a different browser.

"Six seconds" comes from an eye-tracking study whose methods are disputed. Here it is a short, fixed first look, not a claim about how recruiters read. The "How it works" page links the study and a critique.

The blank page can be saved as a picture: the words and counts on it, never the resume ([`src/results/picture.ts`](src/results/picture.ts)).

## A room

`/room` puts one page in front of up to 60 people at once ([`convex/rooms.ts`](convex/rooms.ts)).

- **Together:** phones open the host's code and wait. One press reaches all of them through the same live query, and each takes an ordinary look with its own ticket.
- **No hints:** the big screen marks the place of a term only after an answer that names it is sent, because a mark would confirm a guess.
- **Words last:** they would prompt whoever is still answering, so they come when everyone is done, or when the host asks. A phone that has left holds them back for three minutes at most.
- **Then the whole page,** if the host wants it. A photo or a scan appears by itself once a term was named. A room closes after three hours at the latest.

## The score

```
score = targets remembered / targets shown - decoys tapped or named / decoys shown
```

Each reviewer sees up to twelve terms: about seven from the page (targets), the rest never on it (decoys). Someone who remembers 4 of 7 targets and gives 1 of 5 decoys scores 57% - 20% = 37%. Tapping everything scores 0. This catches careless tapping, not clever guessing, so what each person named from memory is shown separately, and it says more than the score. No language model is involved. Where the terms come from, what we measured about guessing, and how two versions are compared: [`docs/score.md`](docs/score.md).

## Privacy

- The resume file and its full text stay in the browser. The server receives a picture of one page with your covers painted in, a tiny blurred copy, the terms with their places, what the posting asks for that the page does not say, the job titles offered, and a random key for this browser.
- Review links are unlisted, and the results link is a separate secret.
- Nothing is heard before the reviewer agrees. The sound goes straight to AssemblyAI's servers in the EU and never to us.
- A page you add, its picture and its answers go after 30 days, or when you press delete. Answers on the example resumes stay until that example changes.

Everything that is stored, for how long, and who receives what: [`docs/privacy.md`](docs/privacy.md).

## Run it

You need Node 22.18 or later and a Convex account.

```sh
npm install
npx convex dev             # creates the deployment, writes .env.local, keeps running
npx convex run seed:run    # in a second terminal: adds the example resumes
npm run dev
```

Partner keys are optional and are set on the deployment, never in a file:

```sh
npx convex env set FIRECRAWL_API_KEY
```

The names are in [`.env.example`](.env.example).

## Deploy

```sh
npm run deploy
npx convex run seed:run --prod
```

`npm run deploy` pushes the backend, then builds the site and uploads it to the same deployment. Production has its own environment, so set its keys with `npx convex env set --prod`. `seed:run` can be run again at any time: it replaces an example page only when its content has changed, and the old page's answers go with it.

## Tests

```sh
npm run test:unit    # parsing, matching, scoring, redaction and the example pages, on plain Node
npm test             # the same, then the Convex functions
npm run typecheck
npm run check:claims # verifies hackathon.md, CLAIMS.md counts, links and data files
npm run demo:build   # lays out the example resumes again and checks them
npm run test:e2e -- http://localhost:5173   # walks the whole running app in Chromium
node tests/e2e/room.ts https://<deployment>.convex.site   # 60 clients in one room
```

The browser test needs `npx playwright-core install chromium-headless-shell` once. It creates a page from an invented resume, answers it as a friend on a phone, waits for the answer to appear live, tests a new version of it, and deletes both. With `BROWSER=webkit` or `BROWSER=firefox` the same walk runs in the engine of Safari or in Firefox. GitHub Actions runs the type check, claim drift check, both sets of tests and this walk on every push to `main`, against a Convex backend on the same machine.

`demo:build` refuses to write a page if a marked term is not under its box, or if a decoy is anywhere on the page. The unit tests run the same check, and fail when the written pages no longer match the script.

## Where things are

| Folder | Holds |
|---|---|
| `convex/` | Schema, functions, routes, scheduled jobs and components |
| `shared/` | Reading resumes and postings, matching terms and scoring. Plain TypeScript, used by the browser and the server |
| `src/` | The React app |
| `scripts/` | The example resumes and the program that lays them out |
| `tests/` | Unit tests, Convex function tests, the browser walk and the measured resumes |

## Team and AI assistance

One person's entry, started on 22 December 2026. Most of the code and text was written with Claude Code, Anthropic's coding agent. The app itself calls no language model.

## Licence

MIT, see [`LICENSE`](LICENSE). The Atkinson Hyperlegible fonts in `public/fonts` have their own licence, included beside them. The voice in `tests/data/spoken-answer.wav` was made with the speech synthesiser built into Windows. It is test data and not covered by the MIT licence.
