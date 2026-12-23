# Six Second Look

You put your resume in front of a real person for six seconds. Then you see what they remembered, which of it the job posting asks for, and which terms they gave that were never on the page.

**Live app: <https://lovely-lion-470.convex.site>**

![After the look, the page comes back blank except for what the reader remembered](docs/reveal.png)

## For judges

- **Without opening the app:** [a film of 98 seconds](docs/film.mp4), recorded on the live app. It has no sound, and its captions are also [a text file](docs/film.srt). The resumes are made up, we chose the answers, and the spoken one is a synthetic voice.
- **One minute, no account:** open the [live app](https://lovely-lion-470.convex.site) and press "Show me the resume". You are the recruiter.
- **Both ends at once, alone:** open [/both](https://lovely-lion-470.convex.site/both). You take the look on one side. The other side shows live what the server does with it. While you write or say what you remember, each term you name lights up there on an empty page, where it stands on the resume. The results follow once you have answered.
- **With your phone:** open [/room](https://lovely-lion-470.convex.site/room) on a laptop, open a room, scan the code and press "Start for everyone". Every phone in the room shows the same page at the same moment, and the big screen fills in as the answers arrive.
- **Your own page:** press "Test your own resume on real people" under the start screen. "Try it with a made-up resume" gives you one if you have none at hand. Open the review link in a second window, keep the results page beside it, and watch the terms light up as you name them.
- **A new version of it:** press "Test a new version" on the results page. For the made-up resume, download [its new version](public/made-up-resume-2.pdf) and choose that file: it adds NetSuite and Power BI, which the posting asks for. Open the new review link in a private window, because a browser that opened the first version is refused.
- **The code to read first:** [`convex/looks.ts`](convex/looks.ts), the look that opens once and is closed by the server.
- **What is proven and what is not:** [`CLAIMS.md`](CLAIMS.md) and [`LIMITS.md`](LIMITS.md).

The app runs on a cloud development deployment. AssemblyAI is on there, and [real runs](tests/data/partner-runs.json) are recorded. Firecrawl has not been called from a running deployment yet.

## Partners

| Partner | What it does | File |
|---|---|---|
| Convex | Database, live results, the server clock, page images, scheduled deletion and hosting | [`convex/looks.ts`](convex/looks.ts), [`convex/live.ts`](convex/live.ts), [`convex/results.ts`](convex/results.ts), [`convex/http.ts`](convex/http.ts) |
| Firecrawl | Reads a job posting from its link. What the posting asks for is tested first; other terms from the page fill the rest | [`convex/postings.ts`](convex/postings.ts), [`shared/posting.ts`](shared/posting.ts) |
| AssemblyAI | Optional. Writes down a spoken "what do you remember" while the person speaks, and the terms light up for the owner as they are said | [`convex/assemblyai.ts`](convex/assemblyai.ts), [`src/look/liveWords.ts`](src/look/liveWords.ts) |

Built but not active: Hedra would film a spoken summary of the results ([`convex/verdicts.ts`](convex/verdicts.ts)). Our wallet there is not funded, so it has made no film and we do not count it as a partner.

The app works on Convex alone. Without a Firecrawl key, the link field is hidden and visitors paste the text of the posting. Without an AssemblyAI key, reviewers type. Without a funded Hedra wallet there is no film button, and from three answers on a button reads the summary in the device's own voice, where it has an English one.

Four Convex components, each with one job:

| Component | Job |
|---|---|
| `@convex-dev/static-hosting` | Serves the site from the same deployment as the backend |
| `@convex-dev/rate-limiter` | Limits uploads, looks, rooms, postings, spoken answers and films |
| `@convex-dev/aggregate` | Counts finished looks per page |
| `@convex-dev/workpool` | Reads two postings at a time and retries the ones that fail for a moment |

## How the one-time look works

1. Pressing the button on a review link gives the reviewer a ticket. The ticket is `ready`.
2. The browser asks `/api/glimpse` for the page image with that ticket. In one transaction the server marks the ticket `open` and sets its closing time. Only then does it send the image.
3. Any later request with the same ticket gets `410 Gone`. Reloading does not bring the page back. On `/both`, "Ask for the page again" sends that second request and shows the server's reply.
4. The browser shows the page for six seconds from the moment it appears, then removes it.
5. A scheduled function closes the look 7.5 seconds after it opened. The extra time is for the image to arrive. The questions start only after that.
6. The server first takes what the reviewer remembers without help. Only then does it send the jobs and the terms to choose from, and the first answer can no longer be changed (`looks.recall`). Until then the browser sends the words about once a second, and the server keeps only which terms they name, for the owner to see live (`live.write`). A reviewer of a real page is told so and is not shown, while writing, which words are right.
7. The answer is accepted once, within 15 minutes.
8. The same browser can start one more try within a minute of the closing time, in case the image never arrived, but not after its first answer is in. That try can be used once, whenever the page is requested.

The example resumes can be looked at again. There one browser is one answer: a new answer replaces the earlier one.

What this cannot stop: a screenshot, a second phone, or someone asking for another look from a different browser.

"Six seconds" comes from an eye-tracking study whose methods are disputed. Here it is a short, fixed first look, not a claim about how recruiters read. The "How it works" page links the study and a critique.

The blank page can be saved as a picture to send: the words and counts on it, and never the resume. It is drawn in the browser ([`src/results/picture.ts`](src/results/picture.ts)).

## A room

`/room` puts one page in front of many people at once ([`convex/rooms.ts`](convex/rooms.ts)). The host's screen shows a code. Phones that open it wait, and one press on the host's screen reaches all of them through the same live query, so they count down together. Each phone then takes an ordinary look with its own ticket. When somebody has sent the first answer, the big screen marks the places of the terms it names. It shows nothing while they write, because a mark would confirm a guess. The words come when everyone is done, or when the host asks for them, because they would prompt whoever is still answering. From then on the host can show the whole page on the big screen. A photo or a scan appears there by itself once a term was named. A room takes 60 people and closes after three hours.

## The score

Each reviewer is shown up to twelve terms. About seven are on the page (targets). The rest are not (decoys). On 12 invented resumes 7 of 60 decoys were hinted at by the page, though none was on it. Each decoy stands in for one target and is of its kind: a tool for a tool, an ability for an ability, an invented employer for an employer. So the kind of a term gives little away. Names the posting asks for come first. The others come from lists for the job's own family ([`shared/jobs.ts`](shared/jobs.ts)). Where the family has no fitting term left, a short general list fills in, and such a term is easier to rule out. A new version keeps the decoys of the one before where they are still absent.

```
score = targets remembered / targets shown - decoys tapped or named / decoys shown
```

A target counts once, whether it was named from memory, tapped, or both. Someone who remembers 4 of 7 targets and gives 1 of 5 decoys scores 57% - 20% = 37%. Tapping everything scores 0. A term that someone named only in part, such as "month-end" for "month-end close", is shown as named in part and does not count.

This catches careless tapping, not clever guessing. On 12 invented resumes, two AI readers who never saw the page and guessed from the list alone averaged 62% and 53%. So the results show what each person named from memory, before they saw the list, separately. The resumes, the terms and every verdict are in [`tests/data/absent-terms.json`](tests/data/absent-terms.json).

A target the reviewer never scrolled to counts as not remembered, and the results say so. A true term that was not tested but was named anyway is shown to the owner and not scored. The page's score is the mean over real reviewers, the newest hundred at most.

No language model is involved. Terms come from word lists and rules in [`shared/terms.ts`](shared/terms.ts). What a posting asks for is also read from the grammar of its lines ([`shared/phrases.ts`](shared/phrases.ts)), which finds about half of it ([`LIMITS.md`](LIMITS.md)). The measuring is done by people.

With fewer than five answers the page gives counts only. From five on it adds the score out of 100, which is about the tested terms and not the whole page. The comparison of two versions adds percentages of people once both have five.

From the first real answer on, your results page opens blank except for the terms someone remembered, enlarged near their places, and a switch shows the whole page. It stays whole when a remembered term has no known place on it, as on a photo or a scan. After a look at an example, the answers of others are shown under it from three real answers on. Before that there is only a link to them, and that page stays whole.

The three example resumes, their job postings and their sample answers are invented. Sample answers are labelled and never counted.

## Testing a new version

"Test a new version" on the results page starts a second test with the same posting and job title. Up to two terms that were absent before and are on the page now are tested first. The other places go to the same terms as before, wherever the new page still says them. The results show two blank sheets, before and now, with only the tested terms someone remembered, and the counts of both versions side by side. The sheets are left out when a remembered term has no known place on its page. A browser that opened one of the ten versions before it is refused, because its reader would remember the page.

## Privacy

- The resume file and its full text stay in the browser. The server receives a picture of one page with your covers painted in, a tiny blurred copy, the tested terms, up to twelve other terms from the page, where each one is, what the posting asks for and the page does not say, the job titles offered, and a random key for this browser.
- Review links are unlisted. The results link is a separate secret, and the address of the page picture does not contain it.
- A new version is stored with a link to the versions before it. Making that link takes the results key of the version before. The new results show the terms that version tested, its counts, the size of its page and where its remembered terms stood, never its picture, its key or anyone's words. The old results do not mention the new version, because whoever holds the old key may not be meant to have the new one.
- The part of the page that was on the reviewer's screen is stored with the answer. What a reviewer types or says is stored too and shown only to the page's owner. On the example resumes the words are compared with the terms and deleted when the answer is given, or within two days if none is given. Which terms were named, in full or in part, is kept.
- A page you add, its picture and its answers are deleted after 30 days, or when you press delete on the results page. Answers on the example resumes are kept until that example changes.
- Pasted posting text is not stored, only the title, the employer and the terms found in it. Those go with the last version of the page that uses them, or after a day if no page was made. A posting read from a link is public and is kept for about 40 days.
- Firecrawl receives the posting's link and nothing about you.
- While a reviewer writes or says the first answer, the words go to the server about once a second. It compares them with the terms of the page and stores only which terms were named. That note goes when the answer is in, or within two days.
- Nothing is heard before the reviewer agrees. Whoever agrees before the look is heard only after the page is gone. A spoken answer goes from the browser straight to AssemblyAI's servers in the EU, and only the words come back. We never have the sound. AssemblyAI [says](https://www.assemblyai.com/docs/data-retention-and-model-training) it does not train its models on what those servers receive. It gives no date for deleting it. Typing sends it nothing.
- A room stores who is in it as the random key of each browser, how far each one is, and which terms they named. The big screen shows counts and no names. All of it is deleted when the host closes the room, or within an hour of its end after three hours. The answers stay with the page, as after any other look.
- Films are off. If they were switched on, Hedra would receive a drawn portrait and the text of the summary, which names up to four terms from your page. It would never receive the picture of your page.
- Requests are counted by network address to limit misuse. The counts are deleted every day.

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
