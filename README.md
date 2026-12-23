# Six Second Look

**Show your resume to a real person for six seconds. Then see what stuck.**

![Somebody presses "Show me the resume" and reads for six seconds. The page is gone, and they write what they remember: waitress, tea rooms, friendly. The page comes back blank except for Waitress, which they wrote, and two terms they picked from a list, and says that she runs the whole restaurant, with a team of 26](docs/look.gif)

*Recorded on the live app, with the six seconds uncut and only the first of five questions shown. The resume is made up and we chose the answers. The same holds for the film, where the spoken answer is a synthetic voice.*

**[Try it live](https://lovely-lion-470.convex.site)**, no account · [Film, 98 seconds, no sound](docs/film.mp4) ([captions](docs/film.srt)) · [Build log](hackathon.md) · [Claims and their tests](CLAIMS.md) · [Limits](LIMITS.md)

- **One look, kept by the server.** Each reader gets the page once. Every later request with their ticket gets `410 Gone`, and a scheduled function closes the look.
- **You watch it land.** While the reader writes or speaks, each term they name lights up on an empty page in front of you, where it stands on your resume.
- **People do the measuring.** No language model rates your resume. The reader answers from memory first. Then terms that were never on the page catch careless tapping.
- **A whole room at once.** Everyone looks at the same moment on their own phone, and the big screen fills in. With 60 clients on one computer, all had the page within 0.4 seconds of each other.

## For judges

- **One minute:** open the [live app](https://lovely-lion-470.convex.site) and press "Show me the resume". You are the recruiter.
- **Both ends, alone:** [/both](https://lovely-lion-470.convex.site/both) puts the reader on one side, and on the other what the server does and the owner sees, live.
- **With your phone:** open [/room](https://lovely-lion-470.convex.site/room) on a laptop, press "Open a room", scan the code, press "Start for everyone".
- **As the owner:** press "Test your own resume on real people". "Try it with a made-up resume" gives you one. Open its review link in a second window and answer. Then press "Test a new version" on the results page, choose [this file](public/made-up-resume-2.pdf), and open the new link in a private window, because a browser that saw the first version is refused.
- **The code to read first:** [`convex/looks.ts`](convex/looks.ts), the look that opens once and is closed by the server.

## Built with

| Partner | What it does | File |
|---|---|---|
| Convex | Database, live results, the server clock, page images, rooms, scheduled deletion and hosting | [`convex/looks.ts`](convex/looks.ts), [`convex/live.ts`](convex/live.ts), [`convex/rooms.ts`](convex/rooms.ts), [`convex/results.ts`](convex/results.ts), [`convex/http.ts`](convex/http.ts) |
| AssemblyAI | Writes down a spoken "what do you remember" while the person speaks, and the terms light up for the owner as they are said. On in the live app, with [recorded runs](tests/data/partner-runs.json) | [`convex/assemblyai.ts`](convex/assemblyai.ts), [`src/look/liveWords.ts`](src/look/liveWords.ts) |
| Firecrawl | **Built, not yet run on the live app.** Reads a job posting from its link, so that what the posting asks for is tested first. Until then the link field is hidden and visitors paste the text | [`convex/postings.ts`](convex/postings.ts), [`shared/posting.ts`](shared/posting.ts) |

Built and switched off: a spoken film of the results by Hedra ([`convex/verdicts.ts`](convex/verdicts.ts)). It has made no film, and we do not count it as a partner. The app works on Convex alone.

Four Convex components, each with one job:

| Component | Job |
|---|---|
| `@convex-dev/static-hosting` | Serves the site from the same deployment as the backend |
| `@convex-dev/rate-limiter` | Limits uploads, looks, rooms, postings, spoken answers and films |
| `@convex-dev/aggregate` | Counts finished looks per page |
| `@convex-dev/workpool` | Reads two postings at a time and retries the ones that fail for a moment |

The live app runs on a cloud development deployment.

## How the one-time look works

1. Pressing the button on a review link gives the reviewer a ticket. The ticket is `ready`.
2. The browser asks `/api/glimpse` for the page image with that ticket. In one transaction the server marks the ticket `open` and sets its closing time. Only then does it send the image.
3. Any later request with the same ticket gets `410 Gone`. Reloading does not bring the page back. On `/both`, "Ask for the page again" sends that second request and shows the server's reply.
4. The browser shows the page for six seconds from the moment it appears, then removes it.
5. A scheduled function closes the look 7.5 seconds after it opened. The extra time is for the image to arrive. The questions start only after that.
6. The server first takes what the reviewer remembers without help. Only then does it send the jobs and the terms to choose from, and the first answer can no longer be changed (`looks.recall`). Until then, on a real page and on `/both`, the browser sends the words about once a second, and the server keeps only which terms they name, for the owner to see live (`live.write`). A reviewer of a real page is told so and is not shown, while writing, which words are right.
7. The answer is accepted once, within 15 minutes.
8. The same browser can start one more try within a minute of the closing time, in case the image never arrived, but not after its first answer is in. That try can be used once, whenever the page is requested.

The example resumes can be looked at again. There one browser is one answer: a new answer replaces the earlier one.

What this cannot stop: a screenshot, a second phone, or someone asking for another look from a different browser.

"Six seconds" comes from an eye-tracking study whose methods are disputed. Here it is a short, fixed first look, not a claim about how recruiters read. The "How it works" page links the study and a critique.

The blank page can be saved as a picture to send: the words and counts on it, and never the resume. It is drawn in the browser ([`src/results/picture.ts`](src/results/picture.ts)).

## A room

`/room` puts one page in front of many people at once ([`convex/rooms.ts`](convex/rooms.ts)). The host's screen shows a code. Phones that open it wait, and one press on the host's screen reaches all of them through the same live query, so they count down together. Each phone then takes an ordinary look with its own ticket. When somebody has sent the first answer, the big screen marks the places of the terms it names. It shows nothing while they write, because a mark would confirm a guess. The words come when everyone is done, or when the host asks for them, because they would prompt whoever is still answering. A phone that has left holds them back for three minutes at most. From then on the host can show the whole page on the big screen. A photo or a scan appears there by itself once a term was named. A room takes 60 people and closes after three hours.

## The score

```
score = targets remembered / targets shown - decoys tapped or named / decoys shown
```

Each reviewer sees up to twelve terms: about seven from the page (targets), the rest never on it (decoys). Someone who remembers 4 of 7 targets and gives 1 of 5 decoys scores 57% - 20% = 37%. Tapping everything scores 0. This catches careless tapping, not clever guessing, so what each person named from memory is shown separately, and it says more than the score. No language model is involved. Where the terms come from, what we measured about guessing, and how two versions are compared: [`docs/score.md`](docs/score.md).

## Privacy

- The resume file and its full text stay in the browser. The server receives a picture of one page with your covers painted in, a tiny blurred copy, the terms with their places, and what the posting asks for that the page does not say.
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
npm run demo:build   # lays out the example resumes again and checks them
npm run test:e2e -- http://localhost:5173   # walks the whole running app in Chromium
node tests/e2e/room.ts https://<deployment>.convex.site   # 60 clients in one room
```

The browser test needs `npx playwright-core install chromium-headless-shell` once. It creates a page from an invented resume, answers it as a friend on a phone, waits for the answer to appear live, tests a new version of it, and deletes both. GitHub Actions runs the type check, both sets of tests and this walk on every push to `main`, against a Convex backend on the same machine.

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

MIT, see [`LICENSE`](LICENSE). The Atkinson Hyperlegible fonts in `public/fonts` have their own licence, included beside them.
