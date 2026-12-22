# Hackathon log

- **Project:** Six Second Look
- **Event:** Build Break
- **What it does:** Shows your resume to a real person for six seconds, timed by the server, then shows you what they remembered and how much of it the job posting asks for.
- **Live app:** not deployed
- **Repo:** private
- **Frontend:** Convex static hosting
- **Convex deployment:** not deployed
- **Components:** @convex-dev/static-hosting, @convex-dev/rate-limiter, @convex-dev/aggregate, @convex-dev/workpool
- **Partner stack:** convex, firecrawl, assemblyai, hedra
- **Convex features:** schema, indexes, queries, mutations, actions, HTTP actions, scheduled functions, crons, file storage, realtime queries, components
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-22T12:19:28Z
- **Last updated:** 2026-12-22T15:25:02Z

## Partner evidence

- **Convex:** schema, one-time looks closed by a scheduled function, page images over HTTP actions, live results, crons, four components (`convex/schema.ts`, `convex/looks.ts`, `convex/http.ts`, `convex/results.ts`, `convex/crons.ts`, `convex/convex.config.ts`)
- **Firecrawl:** reads a job posting from its link, and the posting decides which terms are tested; pasted text works without it; not yet called from a running deployment (`convex/postings.ts`, `shared/posting.ts`)
- **AssemblyAI:** optional, turns a spoken answer into text, hidden when no key is set; not yet called (`convex/speech.ts`, `src/look/VoiceNote.tsx`)
- **Hedra:** wired but off, because the wallet is not funded; it would film a spoken summary, reads the balance before anything that costs money, and has made no film (`convex/verdicts.ts`, `src/results/HedraFilm.tsx`)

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

### 2026-12-22 - working tree
Uploads go through HTTP actions that check type and size (`convex/http.ts`).
One browser counts once on an example page, and a reviewer's own words reach
only the page's owner (`convex/looks.ts`, `convex/results.ts`). The posting
reader skips menus, benefits and application forms (`shared/posting.ts`). The
example resumes have larger print (`scripts/demo/resumes.ts`).
