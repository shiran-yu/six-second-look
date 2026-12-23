# Claims and how to check them

Unit and Convex tests: `npm test`. Browser walkthrough: `npm run test:e2e -- <address>`. All of them run on every push to `main` in [`check.yml`](.github/workflows/check.yml).

| Claim | Label | Where it is checked |
|---|---|---|
| A ticket gets the page image once. Every later request gets `410 Gone` | MEASURED | "two requests with one ticket: one gets the page, the other gets nothing" in `tests/convex/core.test.ts` |
| Questions are not sent before the server has closed the look | MEASURED | "nothing about the questions leaks before the look is closed", same file |
| The page is on screen for six seconds | MEASURED, 5.7 to 6.5 s in 37 browser walkthroughs up to 2026-12-23 03:31 UTC. The test accepts 5.5 to 7.5 s | `tests/e2e/walkthrough.ts` |
| An answer reaches the owner's page without a reload | MEASURED with two browser windows | `tests/e2e/walkthrough.ts` |
| An answer counts once and is scored on the server | MEASURED | "an answer counts once and is scored on the server" in `tests/convex/core.test.ts` |
| Half-named terms are shown apart and not scored | MEASURED on 59 answers typed by an AI for the 3 examples and 12 invented resumes: 43 terms named in full, 32 in part, 3 of those absent terms, which are not shown. The same AI wrote the rule and judged the results. No person took part | `tests/unit/partly-named.test.ts`, `tests/convex/core.test.ts` |
| Tapping every term scores 0 | MEASURED | `tests/unit/score.test.ts` |
| Most absent terms are truly absent | MEASURED on 12 invented resumes that no rule was written for, 2026-12-22: 7 of 60 were hinted at by the page and none was on it. An earlier choice of terms, judged the same way by others, gave 10. One draw of terms per resume. Two AI readers judged them, no person did | `tests/unit/absent-terms.test.ts` counts it again from `tests/data/absent-terms.json` |
| Tapping by kind, such as "everything that is not a tool or a certificate", scores within 20 points of 0 | MEASURED on the nine invented resumes and three examples in the tests. On the 12 published resumes that rule scores 8 | `tests/unit/decoys.test.ts` |
| Clever guessing is **not** caught: two AI readers who never saw the page averaged 62 and 53 of 100 | MEASURED on the same 12 resumes. Earlier choices of terms gave 58 and 49 (in the history of the data file) and 56 and 53 (not in this repository), so this did not improve | `tests/unit/absent-terms.test.ts` |
| The posting reader finds about half of what a posting asks for: 52% of what two AI readers both marked | MEASURED on 32 real postings it had not seen, on its first run, 2026-12-22. 73% of the terms it found were marked by at least one reader. The rules have been repaired since, some for labels seen in that run, and the current version is not measured here. No person marked them. The links are given, and the text is not, because it belongs to the employers | `tests/unit/real-postings.test.ts` counts it again from `tests/data/real-postings.json` |
| Emails, phone numbers, links and street addresses it recognises are covered before upload. Names are not | MEASURED on invented resumes | `tests/unit/new-redaction.test.ts`, `tests/e2e/walkthrough.ts` |
| A page, its picture and its answers go after 30 days, or on request | MEASURED | "a page goes after 30 days, a demo stays" and "removing a page leaves nothing behind" in `tests/convex/core.test.ts` |
| A new version of an unchanged page gets the same terms | MEASURED on nine invented resumes | "a new version of the same page gets the same test, whatever the seed" in `tests/unit/terms.test.ts` |
| An absent term that the owner adds to the page is tested in the new version | MEASURED on nine invented resumes, one term added at a time | "an absent term that was added to the page is tested in the new version" in `tests/unit/terms.test.ts` |
| A browser that opened one of the ten versions before is refused the next one | MEASURED | "someone who saw one of the ten versions before is refused" in `tests/convex/core.test.ts` |
| The comparison of two versions never returns the picture, key or words of the version before | MEASURED | "the comparison gives places, and not the image, key or words of the version before" in `tests/convex/core.test.ts` |
| Pasted posting text is not stored | MEASURED | "pasted text becomes terms, and the text itself is not stored" in `tests/convex/partners.test.ts` |
| AssemblyAI writes down a spoken answer while the person speaks | One recorded streamed run on the live app, 2026-12-23 03:07 UTC, with a synthetic voice: the first words came 1.3 seconds after it began to speak, the last 1.4 seconds after it stopped. All words were right except the spelled-out "A C C A and", which came back as "a CCAN". Two earlier records are of uploaded recordings, as the app worked before | `tests/data/partner-runs.json`, `tests/e2e/partners.ts`, `convex/assemblyai.ts` |
| Terms light up for the owner while the first answer is being given, and the words are not stored for it | MEASURED | `tests/convex/live.test.ts`, and "both sides" and "own page" in `tests/e2e/walkthrough.ts` |
| In a room nobody gets the page before the host starts, and no mark confirms a guess before the answer is sent | MEASURED | "nobody gets the page's address or a look before the host starts" and "the host sees how far everyone is, and how many named each term" in `tests/convex/rooms.test.ts` |
| The phones in a room show the page at the same moment, and the big screen writes no word before everyone is done | MEASURED on the live site from one computer, 2026-12-23: two browsers 0.0 s apart, where the test accepts less than 3 s. In two runs with 60 clients all 60 had the page within 0.10 and 0.37 s of each other, and all 60 answers were counted | "room" in `tests/e2e/walkthrough.ts`, `tests/e2e/room.ts` |
| "Save as a picture" draws only the remembered terms, their counts and a heading, in the browser | MEASURED: a PNG of 1080 by 1350 arrives | "savedPicture" in `tests/e2e/walkthrough.ts`, `src/results/picture.ts` |
| Without the speaker's agreement no token is asked for, and a look gets one | MEASURED | "without agreement nothing is asked for, and agreeing afterwards still works" and "a closed look gets one token, for the EU servers, and our key stays here" in `tests/convex/partners.test.ts` |
| Firecrawl and Hedra are called as the code says | Tested against stand-ins, not against the services | `tests/convex/partners.test.ts` |
| Example resumes, postings and sample answers | ILLUSTRATIVE: all invented, labelled in the app, never counted | `scripts/demo/`, `tests/unit/demo-pages.test.ts` |

No claim is made about how recruiters read, or that a better score gets anyone an interview. See [`LIMITS.md`](LIMITS.md).
