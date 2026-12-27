# The score, and how results are shown

Each reviewer is shown up to twelve terms. About seven are on the page (targets). The rest are not (decoys). On 12 invented resumes 7 of 60 decoys were hinted at by the page, though none was on it. Each decoy stands in for one target and is of its kind: a tool for a tool, an ability for an ability, an invented employer for an employer. So the kind of a term gives little away. Names the posting asks for come first. The others come from lists for the job's own family ([`shared/jobs.ts`](../shared/jobs.ts)). Where the family has no fitting term left, a short general list fills in, and such a term is easier to rule out. A new version keeps the decoys of the one before where they are still absent.

```
score = targets remembered / targets shown - decoys tapped or named / decoys shown
```

A target counts once, whether it was named from memory, tapped, or both. Someone who remembers 4 of 7 targets and gives 1 of 5 decoys scores 57% - 20% = 37%. Tapping everything scores 0. A term that someone named only in part, such as "month-end" for "month-end close", is shown as named in part and does not count.

This catches careless tapping, not clever guessing. On 12 invented resumes, two AI readers who never saw the page and guessed from the list alone averaged 62% and 53%. So the results show what each person named from memory, before they saw the list, separately. The resumes, the terms and every verdict are in [`tests/data/absent-terms.json`](../tests/data/absent-terms.json).

A target the reviewer never scrolled to counts as not remembered, unless they named it from memory, and the results say so. Picking it from the list does not change that, because nobody remembers what was never on their screen. From three real answers on, when half of reviewers stop above 96% of page one, the results sheet draws a dashed line ("Half stopped here (6s)") at the median scroll bottom and names any job-asked terms sitting below it ([`shared/fold.ts`](../shared/fold.ts)). Made-up sample answers are never included in that fold line. A true term that was not tested but was named anyway is shown to the owner and not scored. The page's score is the mean over real reviewers, the newest hundred at most.

No language model is involved. Terms come from word lists and rules in [`shared/terms.ts`](../shared/terms.ts). What a posting asks for is also read from the grammar of its lines ([`shared/phrases.ts`](../shared/phrases.ts)), which finds about half of it ([`LIMITS.md`](../LIMITS.md)). The measuring is done by people.

With fewer than five answers the page gives counts only. From five on it adds the score out of 100, which is about the tested terms and not the whole page. The comparison of two versions adds percentages of people once both have five.

From the first real answer on, your results page opens blank except for the terms someone remembered, enlarged near their places (solid yellow for terms named from memory, dashed tint for list-only picks, with a "Named from memory only" switch), and a switch shows the whole page. It stays whole when a remembered term has no known place on it, as on a photo or a scan. Before anyone looks, step 3 of setup draws a job-match map on your covered page with teal outlines so you can see how many job-asked terms sit in the top, middle and bottom thirds ([`src/new/JobMatchMap.tsx`](../src/new/JobMatchMap.tsx)). After a look at an example, the answers of others can be opened under it from three real answers on. Before that there is only a link to them. That page opens blank except for what the samples and any real answers remembered, with the samples in grey.

The three example resumes, their job postings and their sample answers are invented. Sample answers are labelled and never counted.

## Testing a new version

"Test a new version" on the results page starts a second test with the same posting and job title. Up to two terms that were absent before and are on the page now are tested first. The other places go to the same terms as before, wherever the new page still says them. The results show two blank sheets, before and now, with only the tested terms someone remembered, and the counts of both versions side by side. The sheets are left out when a remembered term has no known place on its page. A browser that opened one of the ten versions before it is refused, because its reader would remember the page.
