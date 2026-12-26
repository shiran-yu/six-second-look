# What Six Second Look does not do

## The main limits

- **It has not been tried with job seekers or recruiters.** There are no user numbers because there are none to give.
- **A clever guesser scores well.** Two AI readers who never saw the page averaged 62 and 53 out of 100 on 12 invented resumes. The score catches careless tapping only. What a person named from memory, before they saw the list, says more, and the results show it separately. We have not measured how people guess.
- **The posting reader misses about half.** On 32 real postings it had not seen, its first run found 52% of the terms that two AI readers both marked. Of the terms it found, 73% were marked by at least one of them. The rules have been repaired since. On 2026-12-26 the current version read 31 of these postings again (the 32nd site refuses readers) and found 52%, with 74% marked by at least one. The repairs did not change that. Letting Firecrawl's own model list the requirements as well gave 56% and 67%, so the app does not do that. No person marked the postings. The links, the marks and the first run are in `tests/data/real-postings.json`, the two later runs are not recorded.
- **It cannot stop a screenshot, a second phone or a second browser.** The server hands the page out once per ticket. A new browser is a new person to it.
- **Few answers mean little.** With fewer than five, the app shows counts and no percentages.

## The page, the test and its terms

- **Six seconds is a fixed first look, not a fact about recruiters.** The figure comes from an eye-tracking study whose methods are disputed.
- **Friends are not recruiters.** The result says what one reader kept, not whether the resume is good.
- **Some absent terms are not quite absent.** On the same 12 resumes, 7 of 60 absent terms were hinted at by the page, such as Python beside PySpark. Two AI readers judged them, no person did. The owner is asked to remove such terms before sending.
- **The list of what the posting asks for and we did not find** is a search for words. It can name something the page says in another way. When the page names any degree, we do not say that a "Degree in ..." is missing, even when the subject is another one: it is listed apart, and the owner decides. A degree written in an unusual way can be overlooked.
- **Typed answers are matched by rules.** Short forms and half names can be missed: "notary" for "Notary Public" is shown as named in part and not credited, and "payroll" for "Payroll processing" gets nothing. The words of a term count only when they stand together or share a word in a pair: "stock and credit control" names both, and "projects that needed management" names nothing. A job title counts without its first word when that is Registered, Senior, Head, Lead or Junior and at least two words remain: "vet nurse" names "Registered Veterinary Nurse". A misspelled word is not repaired. Answers given before 03:00 UTC on 2026-12-23 are not marked for half names.
- **Covering a page and taking the look both need sight.** The page is a picture, and a screen reader cannot read it.
- **Words we did not test light up on the made-up resumes only.** The text of a real page never reaches the server, so there only the tested terms and up to twelve others are recognised. A word counts as written when the page prints it, also when it was a guess. Common resume words such as "education" or "work" do not count when they stand alone, and a word that is printed often is marked at one of its places. These words are never scored.
- **The replay of an answer is exact to about a second.** The browser sends the words about once a second, so terms named within the same second land together. Pauses longer than 1.5 seconds are shortened, and the replay says so. An answer sent in one go, or given before this was built, has no replay.
- **It works in English and tests page one of a file.**
- **Names are not found.** The app covers contact details it recognises by pattern. A street, site or handle written in an unusual way can be missed, for example "18, Forest Hill" with a comma, and words that look like an address, such as "40 National Park", can be covered by mistake. The owner has to cover a name by hand and is asked to check the page before it is sent.
- **Terms on a blank page are enlarged and moved a little** so that they can be read and do not cover each other. A term stands near its place, not exactly on it.
- **A photo or a scan gets no automatic covers and no marks.** It has no text to search, so the owner places every cover, and the results show counts but not where the terms stand.
- **Some sites block readers.** LinkedIn is refused before anything is sent to Firecrawl. The posting's text can be pasted instead.

## Two versions

- **Two versions are meant for different people.** A small difference between them can be chance, and the app does not say which one is better. Someone who saw a version that has since been deleted, or who uses another browser, is not recognised. Someone who saw the new version can still answer the old link, and that answer counts for the old version.
- **A comparison lasts as long as the version before.** That one is deleted 30 days after it was made, and the comparison goes with it. A posting read from a link goes after about 70 days, so a late version can lose the posting's name.
- **At most two added terms take priority over the terms of the version before.** While at least five of those earlier terms stay on the page, any further added terms are only recognised when someone names them from memory.

## Rooms and /both

- **On `/both` the reader can see their own words light up,** so there a guess can be checked before it is sent. The answers given there count on the example pages like any other. A reviewer of a real page sees nothing of it.
- **`/both` needs browser storage.** Where it is blocked, the page says so and links to the look on its own. Use one tab for each example: two tabs with the same example follow each other's look.
- **A room has been tried with robots only:** two browsers through every screen, and 60 clients from one computer. When all 60 joined in the same instant, the last was in after 0.7 to 2.1 seconds in six rounds ([the records](tests/data/room-runs.json)). No room of real people has been held.
- **Practice readers are a rehearsal, not a result.** What the five name comes from short texts that we wrote, at times that we set, so it is the same every time. They say nothing about the resume, and they come only to rooms with a made-up one. They are done about half a minute after the start, and the words then appear even if somebody who joined has not begun.
- **A room starts together, not to the millisecond.** Each phone counts down from the moment the start reaches it, and a slow connection shows the page later. Before everyone who began is done, or the host asks for the words, the marks on the big screen show where something was named, and no words. Somebody who has not finished three minutes after their look is not waited for, and may still be writing. Someone who starts after the words are up can read them there.

## Partner services

- **Firecrawl** read 11 of 12 real postings on 2026-12-25, one time each ([the records](tests/data/partner-runs.json)). The twelfth link led to a page that was gone. We chose the 12 links, so this is no rate for the whole web. When 25 pages were read in a day, people are asked to paste the text until the next day. One network address can read 15, and then about one more every hour and a half.
- **AssemblyAI** has only heard a synthetic voice in clear English on the live app. Spelled-out letters are its weak spot: "A C C A and" came back as "a CCAN", and "C I M A" as "CIM" ([the records](tests/data/partner-runs.json)). In a run that we did not record "Xero" came back as "zero". We have not measured accents, noise or other languages. The app was walked through in Chromium, Firefox and WebKit, the engine of Safari, on 2026-12-26, speech included, but not on a real iPhone. The free account starts five sessions a minute, so at busy times people are asked to type. After 30 spoken answers in a day from one network address, or 150 from all, people are asked to type until the next day. The app gives one token for each look, but in its 15 seconds one token can open more than one session.

## Not built, on purpose

- **No language model rates the resume.** People are the measurement.
- **No accounts.** The results link is a secret: whoever has it can read the answers and delete the page.
- **No exchange of resumes between strangers.** Review links are unlisted, and whoever has one can open it.
