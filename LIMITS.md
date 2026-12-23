# What Six Second Look does not do

## Known limits

- **It cannot stop a screenshot, a second phone or a second browser.** The server hands the page out once per ticket. A new browser is a new person to it.
- **It has not been tried with job seekers or recruiters.** There are no user numbers because there are none to give.
- **Six seconds is a fixed first look, not a fact about recruiters.** The figure comes from an eye-tracking study whose methods are disputed.
- **Friends are not recruiters.** The result says what one reader kept, not whether the resume is good.
- **Few answers mean little.** With fewer than five, the app shows counts and no percentages.
- **Two versions are meant for different people.** A small difference between them can be chance, and the app does not say which one is better. Someone who saw a version that has since been deleted, or who uses another browser, is not recognised. Someone who saw the new version can still answer the old link, and that answer counts for the old version.
- **A comparison lasts as long as the version before.** That one is deleted 30 days after it was made, and the comparison goes with it. A posting read from a link goes after about 40 days, so a late version can lose the posting's name.
- **At most two added terms are tested in a new version.** Any others are only recognised when someone names them from memory.
- **The posting reader misses a lot.** It works by word lists and rules. On 32 real postings it had not seen, its first run found 52% of the terms that two AI readers both marked as asked for (39% before the rules of 2026-12-22). Of the terms it found, 73% were marked by at least one of them, so about one in four is doubtful. The rules have been repaired since, and the current version is not measured here. No person marked the postings. The links and all the marks are in `tests/data/real-postings.json`.
- **A clever guesser scores well.** Two AI readers who never saw the page guessed from the list alone and averaged 62 and 53 out of 100 on 12 invented resumes. The terms of a real page fit together, and the absent ones do not quite. The score catches careless tapping only. What a person named from memory, before they saw the list, says more, and the results show it separately. We have not measured how people guess.
- **Some absent terms are not quite absent.** On the same 12 resumes, 7 of 60 absent terms were hinted at by the page, such as Python beside PySpark. Two AI readers judged them, no person did. The owner is asked to remove such terms before sending.
- **The list of what the posting asks for and we did not find** is a search for words. It can name something the page says in another way.
- **Typed answers are matched by rules.** Short forms and half names can be missed: "notary" for "Notary Public" is shown as named in part and not credited, and "payroll" for "Payroll processing" gets nothing. Answers given before 2026-12-23 are not marked for half names.
- **Covering a page and taking the look both need sight.** The page is a picture, and a screen reader cannot read it.
- **It works in English and tests page one of a file.**
- **Names are not found.** The app covers contact details it recognises by pattern. The owner has to cover a name by hand and is asked to check the page before it is sent.
- **Labels on the two blank sheets are moved a little** so that they do not cover each other. A term stands near its place, not exactly on it.
- **`/both` needs browser storage.** Where it is blocked, the page says so and links to the look on its own. The seconds left there follow the clock of the device.
- **A photo or a scan gets no automatic covers.** It has no text to search, so the owner places every cover.
- **Some sites block readers.** LinkedIn is refused before anything is sent to Firecrawl. The posting's text can be pasted instead.

## Partner services

- **Firecrawl** has not been called from a running deployment yet. Pasted postings work without it.
- **AssemblyAI** has transcribed three recordings on the live deployment, all spoken by a synthetic voice in clear English and uploaded whole, before the words were streamed. It split "food hygiene" with a comma in one of them and heard "CIM" for "CIMA" in another ([two of the three records](tests/data/partner-runs.json)). We have not measured accents, noise or other languages.
- **Hedra** is off. The wallet is not funded, and the app has made no film.

## Not built, on purpose

- **No language model rates the resume.** People are the measurement.
- **No accounts.** The results link is a secret: whoever has it can read the answers and delete the page.
- **No exchange of resumes between strangers.** Review links are unlisted, and whoever has one can open it.
