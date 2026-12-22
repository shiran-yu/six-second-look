# Claims and how to check them

Unit and Convex tests: `npm test`. Browser walkthrough: `npm run test:e2e -- <address>`. All of them run on every push in [`check.yml`](.github/workflows/check.yml).

| Claim | Label | Where it is checked |
|---|---|---|
| A ticket gets the page image once. Every later request gets `410 Gone` | MEASURED | "two requests with one ticket: one gets the page, the other gets nothing" in `tests/convex/core.test.ts` |
| Questions are not sent before the server has closed the look | MEASURED | "nothing about the questions leaks before the look is closed", same file |
| The page is on screen for six seconds | MEASURED, 5.9 s in the browser walkthrough of 2026-12-22 | `tests/e2e/walkthrough.ts` |
| An answer reaches the owner's page without a reload | MEASURED with two browser windows | `tests/e2e/walkthrough.ts` |
| An answer counts once and is scored on the server | MEASURED | "an answer counts once and is scored on the server" in `tests/convex/core.test.ts` |
| Tapping every term scores 0 | MEASURED | `tests/unit/score.test.ts` |
| An absent term is rarely hinted at by the page | 8 of 120 on 12 invented resumes, 2026-12-22, judged by one AI reader. The first version had 66 of 120 on the same resumes. The resumes are not in this repository | `shared/terms.ts` |
| Emails, phone numbers, links and street addresses it recognises are covered before upload. Names are not | MEASURED on invented resumes | `tests/unit/new-redaction.test.ts`, `tests/e2e/walkthrough.ts` |
| A page, its picture and its answers go after 30 days, or on request | MEASURED | "a page goes after 30 days, a demo stays" and "removing a page leaves nothing behind" in `tests/convex/core.test.ts` |
| A new version of an unchanged page gets the same terms | MEASURED on nine invented resumes | "a new version of the same page gets the same test, whatever the seed" in `tests/unit/terms.test.ts` |
| An absent term that the owner adds to the page is tested in the new version | MEASURED on nine invented resumes, one term added at a time | "an absent term that was added to the page is tested in the new version" in `tests/unit/terms.test.ts` |
| A browser that saw an earlier version is refused the next one | MEASURED | "someone who saw an earlier version is refused, however far back it was" in `tests/convex/core.test.ts` |
| Pasted posting text is not stored | MEASURED | "pasted text becomes terms, and the text itself is not stored" in `tests/convex/partners.test.ts` |
| AssemblyAI turns a spoken answer into text | One real run, 2026-12-22 18:39 UTC: a 6-second recording of a synthetic voice, back as text in about 4 seconds, every word right. Without the agreement the server answered 400 | `convex/speech.ts`, `convex/http.ts` |
| Firecrawl and Hedra are called as the code says | Tested against stand-ins, not against the services | `tests/convex/partners.test.ts` |
| Example resumes, postings and sample answers | ILLUSTRATIVE: all invented, labelled in the app, never counted | `scripts/demo/`, `tests/unit/demo-pages.test.ts` |

No claim is made about how recruiters read, or that a better score gets anyone an interview. See [`LIMITS.md`](LIMITS.md).
