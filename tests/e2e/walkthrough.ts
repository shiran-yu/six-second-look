// Walks the deployed app in a real browser: node tests/e2e/walkthrough.ts <site address> [folder for pictures]
// Creates one page with an invented resume and deletes it at the end. On the example pages it answers
// with the test robot's key, so its answers never appear among those of visitors. The first example is
// read from this folder, so the site has to show the same version of it.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright-core";
import type { Browser, Frame, Page } from "playwright-core";
import { ROBOT_REVIEWER_KEY } from "../../shared/robot.ts";
import { demoPages } from "../../shared/demo/pages.ts";

const site = process.argv[2];
if (site === undefined) throw new Error("Give the site address as the first argument.");
// BROWSER=webkit is the engine of Safari.
const browserName = process.env.BROWSER ?? "chromium";
// A local backend has no AssemblyAI key, so nobody can speak there. A deployed app must offer it.
const canSpeak = new URL(site).hostname !== "localhost";
const pictures = process.argv[3] ?? "test-results";
mkdirSync(pictures, { recursive: true });

const RESUME = `<!doctype html><style>body{font:15px/1.5 Arial;margin:48px}h1{margin:0}h2{margin:18px 0 4px;font-size:17px}</style>
<h1>Maren Oakfield</h1><p>maren.oakfield@example.com, 020 7946 0102, https://example.com/maren</p>
<h2>Accountant</h2><p>Bright Hollow Foods, 2021 to now</p>
<ul><li>Own the month-end close and balance sheet reconciliations for four companies</li>
<li>Built cash flow forecasting in Excel and moved bookkeeping to Xero</li>
<li>Prepare VAT returns and support the external audit</li></ul>
<h2>Assistant accountant</h2><p>Lowmere Garden Centres, 2018 to 2021</p>
<ul><li>Ran payroll for 60 people in Sage and handled accounts payable</li><li>Cut late supplier payments by a third</li></ul>
<h2>Qualifications</h2><p>ACCA, BSc Accounting and Finance</p>`;

const POSTING = `Management Accountant
Requirements
- ACCA or CIMA qualified
- Month-end close and balance sheet reconciliations
- Variance analysis and budgeting
- Power BI and advanced Excel
- Experience with NetSuite
- Cash flow forecasting`;

// A synthetic voice: "She does the month end close in Xero, and I saw A C C A and payroll."
const SPOKEN = fileURLToPath(new URL("../data/spoken-answer.wav", import.meta.url));

/** Only Chromium can play a file as its microphone. Elsewhere this stream takes the microphone's place. */
function speakInstead(recording: string): void {
  if (!("mediaDevices" in navigator)) return;
  // On the prototype, because WebKit forgets what is set on navigator.mediaDevices itself.
  MediaDevices.prototype.getUserMedia = async () => {
    const sound = new AudioContext();
    const voice = sound.createBufferSource();
    voice.buffer = await sound.decodeAudioData(Uint8Array.from(atob(recording), (byte) => byte.charCodeAt(0)).buffer);
    const microphone = sound.createMediaStreamDestination();
    voice.connect(microphone);
    void sound.resume();
    voice.start();
    return microphone.stream;
  };
}

const problems: string[] = [];
const lostFiles: string[] = []; // told only beside a problem, because leaving a page also stops its downloads

function watch(page: Page, name: string): void {
  page.on("pageerror", (error) => problems.push(`${name}: ${error.message}`));
  page.on("requestfailed", (request) => lostFiles.push(`${name}: ${request.failure()?.errorText} ${request.url()}`));
  page.on("console", (message) => {
    // "/both" asks for a page a second time on purpose, and the browser logs the 410 as an error.
    const isRefusal =
      message.location().url.includes("/api/glimpse?") && message.text().includes("410");
    if (message.type() === "error" && !isRefusal) problems.push(`${name}: ${message.text()}`);
  });
}

async function open(browser: Browser, name: string, options = {}): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ...options,
    ...(browserName === "firefox" && { isMobile: undefined }), // it has no such setting
  });
  if (browserName !== "chromium") await context.addInitScript(speakInstead, readFileSync(SPOKEN, "base64"));
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  watch(page, name);
  return page;
}

const picture = (page: Page, name: string, fullPage = false) =>
  page.screenshot({ path: `${pictures}/${name}.png`, fullPage });

async function noSidewaysScroll(page: Page, where: string): Promise<void> {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  assert.ok(extra <= 0, `${where} scrolls sideways by ${extra} px`);
}

/** Says the words of SPOKEN to the microphone, through the real AssemblyAI. */
async function speak(page: Page, name: string, typed: string): Promise<void> {
  const field = page.getByLabel("What do you remember?");
  await page.getByRole("button", { name: "Stop" }).waitFor();
  const start = Date.now();
  await page.waitForFunction(
    (before) => (document.querySelector("textarea")?.value ?? "").length > before + 10,
    typed.length,
  );
  const seconds = (Date.now() - start) / 1000;
  await picture(page, `${name}-speaking`);
  await page.waitForTimeout(5_000);
  await page.getByRole("button", { name: "Stop" }).click();
  await page.getByText("Check the words and correct them").waitFor();
  const words = await field.inputValue();
  assert.ok(words.startsWith(typed), "what was typed before stays in front");
  // The file starts to play before our microphone is ready, so only its last words are certain.
  assert.match(words, /payroll/i);
  await picture(page, `${name}-spoken`);
  console.log(`${name}: first words after ${seconds.toFixed(1)} s, then "${words}"`);
}

/** From the press to the last answer. `unpicked` is a term to leave alone. Returns how long the page was on screen. */
async function look(
  page: Page,
  name: string,
  words: string,
  chips: number,
  {
    speaks = false,
    unpicked,
    mustPick,
    firstWords,
    writesItself = false,
    checkGlanceKeys = false,
    reader = page,
    whileWriting,
  }: {
    speaks?: boolean;
    unpicked?: string;
    mustPick?: string;
    firstWords?: string;
    writesItself?: boolean;
    checkGlanceKeys?: boolean;
    reader?: Page | Frame;
    whileWriting?: () => Promise<void>;
  } = {},
): Promise<number> {
  // Safari's engine lets a page make sound only after a press, or while a real microphone is on.
  const opensByItself = speaks && browserName !== "webkit";
  if (opensByItself) {
    await reader.getByRole("button", { name: "Answer the first question by voice" }).click();
    await reader.getByRole("button", { name: "Agree and start" }).waitFor();
    await picture(page, `${name}-voice-start`);
    await reader.getByRole("button", { name: "Agree and start" }).click();
  } else {
    await reader.getByRole("button", { name: "Show me the resume" }).click();
  }
  const resume = reader.locator("main img").first();
  await resume.waitFor();
  const shownAt = Date.now();
  await page.waitForTimeout(1_500);
  await picture(page, `${name}-look`);
  await resume.waitFor({ state: "detached" });
  const seconds = (Date.now() - shownAt) / 1000;

  if (speaks) {
    // Agreed before the look, the microphone opens by itself.
    if (!opensByItself) {
      await reader.getByRole("button", { name: "Say it out loud" }).click();
      await reader.getByRole("button", { name: "Agree and speak" }).click();
    }
    await speak(page, name, "");
  } else if (firstWords !== undefined) {
    const field = reader.getByLabel("What do you remember?");
    await field.fill(firstWords);
    await page.waitForTimeout(1_000);
    await field.fill(words);
    await page.waitForTimeout(900);
  } else if (!writesItself) {
    await reader.getByLabel("What do you remember?").fill(words);
  }
  await whileWriting?.();
  await picture(page, `${name}-question-1`);
  // Only where spoken answers are switched on. The notice comes first, and typing goes on after it.
  const sayIt = reader.getByRole("button", { name: "Say it out loud" });
  if (await sayIt.isVisible()) {
    await sayIt.click();
    await reader.getByRole("button", { name: "Agree and speak" }).waitFor();
    await picture(page, `${name}-voice-notice`);
    await reader.getByRole("button", { name: "Type instead" }).click();
    assert.equal(await reader.getByLabel("What do you remember?").inputValue(), words);
  }
  await answerRest(page, name, chips, reader, unpicked, checkGlanceKeys, mustPick);
  return seconds;
}

/** Presses "Save as a picture" and checks that a whole PNG of the right size arrives. */
async function savedPicture(page: Page, name: string): Promise<void> {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Save as a picture" }).click(),
  ]);
  const png = readFileSync(await download.path());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350], "the picture is 1080 by 1350");
  assert.ok(png.length > 20_000, "something is drawn on it");
  if (pictures !== undefined) await download.saveAs(`${pictures}/${name}.png`);
}

/** From the end of the first answer to the last button. */
async function answerRest(
  page: Page,
  name: string,
  chips: number,
  reader: Page | Frame = page,
  unpicked?: string,
  checkGlanceKeys = false,
  mustPick?: string,
): Promise<void> {
  await reader.getByRole("button", { name: "Next" }).click();
  await reader.getByRole("radio").first().check();
  assert.equal(await reader.getByRole("button", { name: "Back" }).count(), 0, "cannot go back to locked Q1");
  await picture(page, `${name}-question-2`);
  await reader.getByRole("button", { name: "Next" }).click();
  const chipButtons = reader.locator("button[aria-pressed]");
  await chipButtons.first().waitFor();
  let remaining = chips;
  if (mustPick !== undefined) {
    await chipButtons.filter({ hasText: mustPick }).first().click();
    remaining -= 1;
  }
  const toPick = reader.locator('button[aria-pressed="false"]');
  const pool = unpicked === undefined ? toPick : toPick.filter({ hasNotText: unpicked });
  for (let index = 0; index < remaining; index += 1) await pool.first().click();
  await picture(page, `${name}-question-3`);
  await reader.getByRole("button", { name: "Next" }).click();
  if (checkGlanceKeys) {
    await reader.locator(".look-blur .sheet__region").first().focus();
    for (let step = 0; step < 4; step += 1) await page.keyboard.press("ArrowRight");
    assert.equal(
      await reader.evaluate(() => document.activeElement?.getAttribute("aria-label")),
      "Top center",
      "arrow keys move keyboard focus into the active region",
    );
    await page.keyboard.press("Enter");
    await reader.locator(".look-blur [role=status]").getByText("Marker at the top center of the page").waitFor();
  }
  await reader.locator(".look-blur .sheet").click({ position: { x: 90, y: 60 } });
  await picture(page, `${name}-question-4`);
  await reader.getByRole("button", { name: "Next" }).click();
  await reader.getByRole("radio", { name: "Maybe" }).check();
  await reader.getByRole("button", { name: "Finish" }).click();
}

const chromiumBrowser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  channel: process.env.CHROMIUM_PATH === undefined ? "chromium-headless-shell" : undefined,
  // A microphone that plays one spoken answer.
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    `--use-file-for-fake-audio-capture=${SPOKEN}%noloop`,
  ],
});
const browser =
  browserName === "webkit" ? await webkit.launch() : browserName === "firefox" ? await firefox.launch() : chromiumBrowser;

async function demo(): Promise<void> {
  const page = await open(browser, "demo");
  // The name under which src/session.ts keeps the reviewer's key.
  await page.addInitScript(
    (key) => window.localStorage.setItem("six-second-look:reviewer", key),
    ROBOT_REVIEWER_KEY,
  );
  await page.goto(site as string);
  await page.getByRole("button", { name: "Show me the resume" }).waitFor();
  await page.evaluate(() => window.localStorage.setItem("six-second-look:last-demo", "demo-3"));
  await picture(page, "demo-start");
  await page.getByRole("button", { name: "Replay the illustration" }).click();
  // On a 720p laptop viewport (inside browser chrome, <= 44rem tall), the stopwatch stays visible.
  await page.setViewportSize({ width: 1280, height: 680 });
  const watchBox = await page.locator(".look-cover > .stopwatch").boundingBox();
  assert.ok(watchBox !== null && watchBox.width > 0 && watchBox.height > 0, "stopwatch stays visible at 720p");
  await page.setViewportSize({ width: 360, height: 640 });
  await picture(page, "demo-start-small");
  const button = await page.getByRole("button", { name: "Show me the resume" }).boundingBox();
  assert.ok(button !== null && button.y + button.height <= 640, "the button is on a small screen");
  await page.setViewportSize({ width: 1440, height: 900 });
  // As if the example that new browsers start with was seen before. Typed from memory: a tested term and an untested one.
  const labelOf = (kind: string) => demoPages[0]?.terms.find((term) => term.kind === kind)?.label;
  const [tested, untested] = [labelOf("target"), labelOf("extra")];
  assert.ok(tested !== undefined && untested !== undefined, "the first example has both kinds");
  const halfNamed = "Immediate Life Support";
  assert.ok(demoPages[0]?.terms.some((term) => term.kind === "target" && term.label === halfNamed));
  const pickedOnly = demoPages[0]?.terms.find(
    (term) => term.kind === "target" && term.label !== tested && term.label !== halfNamed,
  )?.label;
  assert.ok(pickedOnly !== undefined, "the first example has a second target to pick from the list");
  // One of seven terms typed and four tapped leave at least two that were missed or named in part.
  const seconds = await look(page, "demo", `${tested}, life support, and something with ${untested}`, 4, {
    firstWords: tested,
    mustPick: pickedOnly,
    unpicked: halfNamed,
    checkGlanceKeys: true,
  });
  assert.ok(seconds > 5.5 && seconds < 7.5, `the page was on screen for ${seconds} s`);
  await page.getByRole("heading", { name: /^You wrote \d+ of the page's \d+ words\.$/ }).waitFor();
  await page.locator(".look-caught").getByText(/^You caught \d of the \d/).waitFor();

  const missed = page.locator(".look-result .highlight--unmarked");
  await page.locator(".look-result .results-blank").waitFor();
  const tally = page.locator(".look-tally");
  await tally.locator("div").filter({ hasText: "Other words you wrote" }).getByText(untested, { exact: true }).waitFor();
  const rowOf = (term: string) => tally.locator("li").filter({ has: page.getByText(term, { exact: true }) });
  await rowOf(tested).getByText("you named it").waitFor();
  await rowOf(halfNamed).getByText("you wrote part of it").waitFor();
  assert.equal(await tally.locator("li").count(), 7, "each tested term has one line");
  await page.waitForTimeout(3_000);
  await picture(page, "demo-reveal");
  assert.equal(await missed.count(), 0, "the blank page shows no missed term");
  assert.ok((await page.locator(".look-result .stuck-label .mark--remembered").count()) >= 1, "cold recall is solid yellow");
  assert.ok((await page.locator(".look-result .stuck-label .mark--picked").count()) >= 1, "list-only picks use distinct tier");
  assert.deepEqual(
    (await page.locator(".look-result .stuck-label").allTextContents()).sort(),
    (await page.locator(".look-tally mark").allTextContents()).sort(),
    "every term that came up is written on the page, the untested one too",
  );
  await checkLabels(page, ".look-result .sheet", "on the reveal at 1440 px");

  // Play back the arrival order on the solo reveal, then return without re-running the blanking sweep.
  await page.getByRole("button", { name: "Play back what came to mind" }).click();
  await page.locator(".look-result .replay .results-blank--instant").waitFor();
  await page.locator(".look-result .replay figcaption").getByText(/That was the last\./).waitFor();
  await page.getByRole("button", { name: "Back to the page" }).click();
  await page.locator(".look-result .results-blank--instant").waitFor();

  // Live server receipt proves the spent ticket returns 410 Gone from Convex.
  const receipt = page.locator('aside.ticket-receipt[aria-label="Server receipt"]');
  await receipt.getByText(/Server receipt: page served once, closed by Convex/).waitFor();
  await receipt.getByRole("button", { name: "Try to fetch it again" }).click();
  await receipt.locator('[role="status"]').getByText("410 Gone. Ticket spent.").waitFor();
  assert.equal(
    await receipt.getByRole("link", { name: "Race 20 at once" }).getAttribute("href"),
    "/judges",
  );

  await page.setViewportSize({ width: 360, height: 740 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await picture(page, "demo-reveal-phone");
  await checkLabels(page, ".look-result .sheet", "on the reveal at 360 px");
  await noSidewaysScroll(page, "the blank page at 360 px");
  await page.setViewportSize({ width: 1440, height: 900 });

  // The results below can have a switch of the same name.
  await page.locator(".look-result").getByRole("switch", { name: "Show the whole page" }).check();
  await missed.first().waitFor();
  assert.ok((await page.locator(".look-result .highlight--picked").count()) >= 1, "whole page separates list-only picks");
  await page.waitForTimeout(1_000);
  await picture(page, "demo-reveal-whole");
  await picture(page, "demo-reveal-full", true);
  await noSidewaysScroll(page, "the reveal");
  await savedPicture(page, "demo-card");

  // Everyone's results wait for a press. Below three real answers there is a link instead.
  const answers = page.locator(".results-answers");
  const tooFew = page.getByText("The results show here from 3 answers on.");
  const showsAll = page.getByRole("button", { name: "Show what they remembered" });
  await showsAll.or(tooFew).waitFor();
  assert.equal(await answers.count(), 0, "the results of everyone wait for a press");
  if (await showsAll.isVisible()) {
    await showsAll.click();
    await answers.waitFor();
  }
  const ownRow = page.locator(".results-answers .is-own");
  assert.equal(await ownRow.count(), 0, "the robot's answer is not among those of visitors");
  if (await tooFew.isVisible()) {
    assert.equal(await answers.count(), 0, "one or two answers are not shown as a result");
    await page.getByRole("link", { name: "Watch it from the owner's side" }).waitFor();
    await page.getByRole("link", { name: "See the results of this page" }).click();
    await answers.waitFor();
    await picture(page, "demo-results", true);
  }
  console.log(`demo: on screen for ${seconds.toFixed(1)} s, came back blank, then whole`);

  // A low window that is never scrolled, and one tap: some of the missed terms were never on screen.
  await page.setViewportSize({ width: 1440, height: 400 });
  // By way of another page, because a reload of this one returns to the finished look.
  await page.goto(`${site}/how`);
  await page.goto(site as string);
  await look(page, "demo-low", "Not much.", 1, { speaks: canSpeak });
  if (!canSpeak) console.log("demo-low: typed, because there is no key for speech or no microphone");
  await page.getByText(/tested terms? (was|were) never on your screen/).waitFor();
  await picture(page, "demo-low-reveal", true);
  console.log("demo: terms below the window are shown as not reached");
}

/** One visitor sees the look and, beside it, what the server does and what lights up for the owner. */
async function bothSides(): Promise<void> {
  const page = await open(browser, "both");
  await page.addInitScript(
    (key) => window.localStorage.setItem("six-second-look:reviewer", key),
    ROBOT_REVIEWER_KEY,
  );
  await page.goto(site as string);
  await page.getByRole("link", { name: "Watch what the owner sees" }).click();
  const readerFrame = page.locator('iframe[title="The reader"]');
  const reader = await (await readerFrame.elementHandle())?.contentFrame();
  assert.ok(reader != null, "the reader's page is in a frame");
  await reader.getByRole("button", { name: "Show me the resume" }).waitFor();
  await page.getByText("Blank until you name something.").waitFor();
  const focused = await page.evaluate(() => document.activeElement?.tagName);
  assert.notEqual(focused, "IFRAME", "the frame leaves focus alone when it loads");
  await picture(page, "both-start");

  const results = page.getByRole("link", { name: "See the results of this page" });
  const step = (state: "Done" | "Next", label: string) =>
    page.locator(".both-steps li").filter({ hasText: `${state}: ${label}` }).waitFor();
  const watchServer = async () => {
    await step("Done", "Page handed out, once");
    await step("Next", "Look closed by the server");
    await picture(page, "both-open");
    await step("Done", "Look closed by the server");
    assert.equal(await results.count(), 0, "no results before the answer");
  };
  // The term lights up on the owner's side before the answer is sent.
  const slug = new URL(reader.url()).pathname.split("/").at(-1);
  const onPage = demoPages.find((example) => example.slug === slug)?.terms ?? [];
  const placed = onPage.find((term) => term.kind === "target" && term.box !== undefined)?.label ?? "";
  const other = { "demo-1": "Welsh", "demo-2": "sourdough", "demo-3": "choir" }[slug ?? ""] ?? "";
  const words = `Not much, ${other}, ${placed}`;
  const seeItLightUp = async () => {
    // First a word of the page that is no term, alone: the sheet has to be there for it too.
    const answer = reader.getByLabel("What do you remember?");
    await answer.fill(other);
    await page.locator(".live-sheet .mark--untested").getByText(other, { exact: true }).waitFor();
    const start = Date.now();
    await answer.fill(words);
    await page.locator(".live-sheet").getByText(placed, { exact: true }).waitFor();
    console.log(`both sides: "${placed}" appeared after ${((Date.now() - start) / 1000).toFixed(1)} s`);
    await page.waitForTimeout(700);
    await picture(page, "both-live");
    // A phone that is turned or small: the owner's page must not cover the text field.
    for (const [width, height] of [[320, 568], [390, 664]] as const) {
      await page.setViewportSize({ width, height });
      await page.locator(".both-sides").evaluate((sides) => sides.scrollIntoView({ block: "start" }));
      await page.waitForTimeout(300);
      const sheet = await page.locator(".both-sides__owner").boundingBox();
      const field = await answer.boundingBox();
      assert.ok(sheet !== null && field !== null && field.y >= sheet.y + sheet.height, `the text field is free at ${width} px`);
      assert.ok(field.y + 40 < height, `the text field is on the screen at ${width} px`);
      await picture(page, `both-live-${width}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  await Promise.all([look(page, "both", words, 2, { reader, writesItself: true, whileWriting: seeItLightUp }), watchServer()]);

  await step("Done", "Answer in");
  await step("Done", "First answer locked");
  await page.getByRole("button", { name: "Try to get it twice" }).click();
  await page.getByText('1 of 20 got the page. 19 got "410 Gone".').waitFor();
  await reader.locator(".look-verdict").waitFor();
  const wayOut = reader.locator('main a[href="/new"]').first();
  assert.equal(await wayOut.getAttribute("target"), "_top", "links leave the frame");
  await results.waitFor();
  await page.waitForTimeout(1_500);
  await picture(page, "both-answered");
  // The owner's side ends with the whole answer: also what was picked from the list.
  const caught = await reader.locator(".look-tally li mark").count();
  await page.locator(".live-sheet figcaption").getByText(`${caught} of 7 tested terms remembered`).waitFor();
  assert.equal(await page.locator(".live-sheet .stuck-label").count(), await reader.locator(".look-result .stuck-label").count());
  // The answer lands again, in the order it came to mind.
  await page.getByRole("button", { name: "Play it back" }).click();
  const caption = page.locator(".replay figcaption");
  await caption.getByText(new RegExp(`^After \\d+ seconds?: ${other}\\.$`)).waitFor();
  await caption.getByText(new RegExp(`^After \\d+ seconds?: ${placed}\\. That was the last\\.`)).waitFor();
  await picture(page, "both-replay");
  await noSidewaysScroll(page, "both sides");
  await page.setViewportSize({ width: 320, height: 568 });
  await picture(page, "both-answered-phone", true);
  await noSidewaysScroll(page, "both sides at 320 px");

  // The ticket of the last visit is forgotten, also when the same example comes round again.
  await page.evaluate(() => window.localStorage.removeItem("six-second-look:last-demo"));
  await page.reload();
  await page
    .frameLocator('iframe[title="The reader"]')
    .getByRole("button", { name: "Show me the resume" })
    .waitFor();
  await page.getByText("Blank until you name something.").waitFor();
  console.log("both sides: the server's steps appeared live, the used ticket got 410, the way to the results appeared");
}

async function ownPage(): Promise<void> {
  // Only Chromium prints to a file.
  const printer = await open(chromiumBrowser, "printer");
  await printer.setContent(RESUME);
  const pdf = await printer.pdf({ format: "A4" });
  await printer.setContent(RESUME.replace("moved bookkeeping to Xero", "Power BI"));
  const changedPdf = await printer.pdf({ format: "A4" });
  const owner = await open(browser, "owner");

  // The way from the page for judges: the example opens by itself.
  // With Firecrawl off (localhost/test site) it pastes the example text right away;
  // with Firecrawl on (production) it asks Firecrawl to read the example posting,
  // tolerating slow scrapes/retries up to 60s or an explicit "The posting could not be read"
  // error if Firecrawl is down/402/503 (without accepting an idle paste form that would mask a broken localhost paste).
  await owner.goto(`${site}/new?example=link`);
  await owner.getByText("3 boxes on the page").waitFor();
  const foundTerms = owner.getByText(/We found \d+ terms it asks for/);
  await foundTerms.or(owner.getByText("The posting could not be read")).waitFor({ timeout: 60_000 });
  if (await foundTerms.isVisible()) {
    const jobMap = owner.locator(".job-map");
    await jobMap.waitFor();
    await jobMap.getByRole("heading", { name: "Job-match map" }).waitFor();
    await jobMap
      .getByText(/Where the job's terms sit on page one: \d+ in the top third, \d+ in the middle, \d+ in the bottom third\./)
      .waitFor();
    const canvasBox = await jobMap.locator(".job-map__canvas").boundingBox();
    assert.ok(canvasBox !== null && canvasBox.width > 0 && canvasBox.height > 0, "job-match map canvas renders");
    const markers = jobMap.locator(".job-map__marker");
    assert.ok((await markers.count()) >= 1, "job-match map marks at least one job term");
    const hasYellow = await markers.evaluateAll((nodes) =>
      nodes.some((node) => {
        const style = getComputedStyle(node);
        return style.outlineColor === "rgb(255, 229, 0)" || style.backgroundColor === "rgb(255, 229, 0)";
      }),
    );
    assert.equal(hasYellow, false, "job-match map never uses yellow before a human looks");
    await noSidewaysScroll(owner, "job-match map at 1440 px");
    await owner.setViewportSize({ width: 360, height: 740 });
    await noSidewaysScroll(owner, "job-match map at 360 px");
    await picture(owner, "example-job-map-360");
    await owner.setViewportSize({ width: 1440, height: 900 });
  }
  await owner.goto(`${site}/new`);

  // Without a file of one's own: the made-up resume comes ready to be created.
  const checkedBox = owner.getByLabel(/I checked the page/);
  const postingText = owner.getByLabel("Paste the text of the posting");
  const builtTest = owner.getByRole("heading", { name: "On your page", exact: true });
  await owner.getByRole("button", { name: "Try it with a made-up resume" }).click();
  await owner.getByRole("heading", { name: "The example is ready" }).waitFor();
  await owner.getByText("3 boxes on the page").waitFor();
  assert.ok(await checkedBox.isChecked(), "nothing on the example is private");
  await builtTest.waitFor();
  await owner.locator(".job-map").waitFor();
  await owner.getByText("Asked for and not found on your page").waitFor();
  assert.equal(await owner.getByRole("button", { name: "Create the test" }).count(), 2, "above the steps and below them");
  assert.equal(await owner.locator(".split .test-terms__row").count(), 12, "7 terms on the page, 5 not");
  await picture(owner, "example-test", true);

  // A file of one's own takes the place of the example, and its posting goes too.
  await owner.setInputFiles("input[type=file]", {
    name: "resume.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await postingText.waitFor();
  assert.equal(await postingText.inputValue(), "", "the made-up posting is gone");
  await owner.getByText("Using resume.pdf").waitFor();
  await owner.waitForTimeout(500);
  // Adding cover boxes twice staggers them so they never stack invisibly at the same y.
  const coversBefore = await owner.locator(".cover-surface .cover").count();
  await owner.getByRole("button", { name: "Add a box" }).click();
  await owner.getByRole("button", { name: "Add a box" }).click();
  const firstAdded = await owner.locator(".cover-surface .cover").nth(coversBefore).boundingBox();
  const secondAdded = await owner.locator(".cover-surface .cover").nth(coversBefore + 1).boundingBox();
  assert.ok(
    firstAdded !== null && secondAdded !== null && Math.abs(secondAdded.y - firstAdded.y) >= 5,
    "added cover boxes stagger vertically",
  );
  await owner.getByRole("button", { name: "Delete this box" }).click();
  await owner.getByRole("button", { name: "Delete this box" }).click();
  await picture(owner, "owner-covered", true);
  await checkedBox.check();
  await postingText.fill(POSTING);
  await owner.getByRole("button", { name: "Use this text" }).click();
  await builtTest.waitFor();
  await picture(owner, "owner-test", true);
  // On the page and not tested. The owner takes all of them out, puts them back, and takes one out.
  const untestedHeading = "Also on your page, not tested";
  const untested = owner.getByRole("list", { name: untestedHeading });
  await owner.getByText(/more terms from your page are sent but not tested/).click();
  const removeButtons = untested.getByRole("button", { name: /^Remove/ });
  const untestedCount = await removeButtons.count();
  assert.ok(untestedCount >= 2, "terms that are not tested are listed before they are sent");
  for (let left = untestedCount; left > 0; left -= 1) await removeButtons.first().click();
  await owner.getByText("none will be sent").waitFor();
  assert.equal(
    await owner.evaluate(() => document.activeElement?.textContent),
    untestedHeading,
    "the heading has the focus once its list is gone",
  );
  await owner.getByRole("button", { name: "Put back removed terms" }).click();
  assert.equal(await removeButtons.count(), untestedCount);
  await removeButtons.last().click();
  assert.equal(await removeButtons.count(), untestedCount - 1);
  // The friend names the first one.
  const named = (await removeButtons.first().getAttribute("aria-label"))?.replace("Remove ", "");
  await owner.getByRole("button", { name: "Create the test" }).click();
  await owner.getByRole("heading", { name: "Your page is ready" }).waitFor();
  await picture(owner, "owner-links");
  assert.equal(await owner.getByText("Or be the first reader yourself").count(), 0, "only for the made-up resume");
  const links = await owner.locator(".new-link").allTextContents();
  const [reviewLink, resultsLink] = links;
  assert.ok(reviewLink !== undefined && resultsLink !== undefined, "both links are shown");
  await owner.reload();
  await owner.getByRole("heading", { name: "Your page is ready" }).waitFor();
  assert.deepEqual(await owner.locator(".new-link").allTextContents(), links, "a reload keeps the links");

  await owner.goto(resultsLink);
  await owner.waitForTimeout(1_500);
  await picture(owner, "owner-waiting", true);
  const copyLink = owner.getByRole("button", { name: "Copy link" });
  const copyLinkAt = await copyLink.boundingBox();

  const friend = await open(browser, "friend", {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  await friend.goto(reviewLink);
  await friend.getByRole("button", { name: "Show me the resume" }).waitFor();
  await picture(friend, "friend-start");
  await noSidewaysScroll(friend, "the friend's start");
  const words = `Something with month-end and ${named}`;
  const seeItLive = async () => {
    await owner.getByRole("heading", { name: "Someone is remembering your page" }).waitFor();
    await owner.locator(".live-sheet").getByText(named ?? "", { exact: true }).waitFor();
    await owner.waitForTimeout(700);
    await picture(owner, "owner-live");
    assert.deepEqual(await copyLink.boundingBox(), copyLinkAt, "the link stays where it was");
  };
  await look(friend, "friend", words, 4, { mustPick: "ACCA", unpicked: "month-end close", whileWriting: seeItLive });
  await friend.getByRole("link", { name: /Test your own/ }).first().waitFor();
  await friend.getByText("named without help:").waitFor();
  assert.equal(await friend.locator(".ticket-receipt").count(), 0, "user pages never show a server receipt");
  await picture(friend, "friend-thanks", true);

  // No reload: the answer has to arrive by itself.
  await owner.getByText(words).waitFor();
  await owner.getByRole("heading", { name: "Named without help" }).waitFor();
  assert.deepEqual(await copyLink.boundingBox(), copyLinkAt, "the link stays when the answer is in");
  // Half named, so the row says so and the headline does not say that nobody named it.
  const halfNamedRow = owner.locator(".results-term").filter({ hasText: /month-end close/i });
  await halfNamedRow.getByText("1 named part of it").waitFor();
  assert.doesNotMatch((await owner.getByRole("heading", { name: /1 person has looked/ }).textContent()) ?? "", /month-end/i);
  await halfNamedRow.scrollIntoViewIfNeeded();
  await picture(owner, "owner-half-named");
  await blankResults(owner);

  await friend.goto(reviewLink);
  await friend.waitForTimeout(1_500);
  await picture(friend, "friend-again");

  await newVersion(owner, friend, changedPdf);
  await owner.goto(resultsLink);
  await room(owner, named ?? "");
  // The first version still works without the second.
  await owner.goto(resultsLink);
  await owner.getByText(words).waitFor();
  await owner.getByRole("button", { name: /Delete/ }).first().click();
  await owner.getByRole("button", { name: /Delete/ }).first().click();
  await owner.waitForTimeout(2_000);
  await picture(owner, "owner-deleted");
  const stranger = await open(browser, "stranger");
  await stranger.goto(reviewLink);
  await stranger.waitForTimeout(1_500);
  assert.equal(await stranger.getByRole("button", { name: "Show me the resume" }).count(), 0);
  await picture(stranger, "stranger-after-delete");
  console.log("own page: created, looked at on a phone, answer arrived live, deleted");
}

/** Two phones look at the page at the same moment, and the big screen fills in. */
async function room(screen: Page, named: string): Promise<void> {
  await screen.getByRole("button", { name: "Show it to a whole room" }).click();
  await screen.getByText("Nobody is in yet.").waitFor();
  assert.ok(await screen.getByRole("button", { name: "Start for everyone" }).isDisabled());
  const address = `${new URL(site as string).origin}/r/${await screen.locator(".room-code b").textContent()}`;
  const phones = await Promise.all(
    ["room-one", "room-two"].map((name) =>
      open(browser, name, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }),
    ),
  );
  for (const phone of phones) {
    await phone.goto(address);
    await phone.getByRole("heading", { name: "You are in." }).waitFor();
  }
  await screen.getByText("2 people in the room.").waitFor();
  await picture(screen, "room-open");
  assert.equal(await screen.getByRole("link", { name: "Join on this device" }).getAttribute("href"), address);
  await picture(phones[0]!, "room-phone-waiting");
  // On a laptop the whole waiting paper is in view, with its button for those who come late.
  const seat = phones[0]!;
  await seat.setViewportSize({ width: 1280, height: 720 });
  const paper = await seat.locator(".look-paper").boundingBox();
  assert.ok(paper !== null && paper.y + paper.height <= 720, "the waiting paper fits a laptop");
  await seat.setViewportSize({ width: 390, height: 844 });

  await screen.getByRole("button", { name: "Start for everyone" }).click();
  const shownAt = await Promise.all(
    phones.map(async (phone) => {
      await phone.locator("main img").first().waitFor();
      return Date.now();
    }),
  );
  const apart = Math.abs(shownAt[0]! - shownAt[1]!) / 1000;
  assert.ok(apart < 3, `the two phones began ${apart} s apart`);
  await screen.getByText("Six seconds. Look at your own screen.").waitFor();
  await Promise.all(
    phones.map((phone, index) => phone.getByLabel("What do you remember?").fill(index === 0 ? named : `Excel, ${named}`)),
  );
  await screen.getByText("2 remembering").waitFor();
  assert.equal(await screen.locator(".highlight").count(), 0, "a guess is not confirmed while it is typed");
  await answerRest(phones[0]!, "room-one", 2);
  await screen.locator(".highlight").first().waitFor();
  await picture(screen, "room-marks");
  await screen.getByText("1 done").waitFor();
  assert.equal(await screen.getByText(named, { exact: true }).count(), 0, "the words wait for everybody");
  await answerRest(phones[1]!, "room-two", 2);
  await screen.getByRole("heading", { name: "This is what stuck." }).waitFor();
  await screen.locator(".room .tally__row").filter({ hasText: named }).getByText("2 of 2").waitFor();
  await screen.waitForTimeout(3_000);
  await picture(screen, "room-words");
  await checkLabels(screen, ".room .sheet", "on the big screen");
  await savedPicture(screen, "room-card");
  await screen.getByRole("switch", { name: "Show the whole page" }).check();
  await screen.waitForTimeout(1_000);
  await picture(screen, "room-whole");
  await screen.getByRole("button", { name: "Close the room" }).click();
  await screen.getByRole("heading", { name: "This room is closed." }).waitFor();
  // Who has answered keeps their result. Anybody else is told, also while they wait for a start.
  await phones[0]!.reload();
  await phones[0]!.getByText("named without help:").waitFor();
  const late = await open(browser, "room-late", { viewport: { width: 390, height: 844 } });
  await late.goto(address);
  await late.getByRole("heading", { name: "This room is closed." }).waitFor();
  await screen.getByRole("button", { name: /^Open a room/ }).first().click();
  await late.goto(`${new URL(address).origin}/r/${await screen.locator(".room-code b").textContent()}`);
  await late.getByRole("heading", { name: "You are in." }).waitFor();
  await screen.getByRole("button", { name: "Close the room" }).click();
  await late.getByRole("heading", { name: "This room is closed." }).waitFor();
  console.log(`room: two phones saw the page ${apart.toFixed(1)} s apart, the words waited for both, closed`);
}

/** A host who is alone fills a room with made-up readers. They take no look, so nothing is left behind. */
async function practiceRoom(): Promise<void> {
  const screen = await open(browser, "practice room");
  await screen.goto(`${site}/room`);
  await screen.getByRole("button", { name: /^Open a room/ }).first().click();
  await screen.getByText("Nobody is in yet.").waitFor();
  const send = screen.getByRole("button", { name: "Send in five practice readers" });
  await send.click();
  const note = screen.getByText("5 practice readers, made up.");
  await note.waitFor();
  assert.equal(await send.count(), 0, "they come once");
  await picture(screen, "practice-open");
  await screen.getByRole("button", { name: "Start for everyone" }).click();
  await screen.locator(".room .highlight").first().waitFor();
  await note.waitFor();
  assert.equal(await screen.locator(".room .stuck-label").count(), 0, "the words wait for everybody");
  await picture(screen, "practice-marks");
  await screen.getByRole("heading", { name: "This is what stuck." }).waitFor();
  await screen.locator(".room .stuck-label").first().waitFor();
  await screen.locator(".room .tally__row mark").first().waitFor();
  await note.waitFor();
  await savedPicture(screen, "practice-card");
  await picture(screen, "practice-words");
  await screen.getByRole("button", { name: "Close the room" }).click();
  await screen.getByRole("heading", { name: "This room is closed." }).waitFor();
  console.log("practice room: five made-up readers went through it and their words landed, closed");
}

/** The owner's page after one answer: blank except for what stuck, then whole. */
async function blankResults(owner: Page): Promise<void> {
  const written = owner.locator(".results-page .stuck-label");
  const missed = owner.locator(".results-page .highlight--unmarked");
  const spots = owner.locator(".results-page .results-spot");
  await owner.locator(".results-page .results-blank").waitFor();
  await owner.waitForTimeout(3_000);
  await picture(owner, "owner-results", true);
  assert.equal(await missed.count(), 0, "the blank page shows no forgotten term");
  assert.ok((await written.count()) > 0, "what the friend named is written on it");
  assert.ok((await owner.locator(".results-page .mark--picked").count()) >= 1, "list-only picks stand apart on owner results");
  const memorySwitch = owner.getByRole("switch", { name: "Named from memory only" });
  await memorySwitch.check();
  assert.equal(await owner.locator(".results-page .mark--picked").count(), 0, "memory-only hides list-only picks");
  await owner.getByRole("heading", { name: "Named from memory" }).waitFor();
  await memorySwitch.uncheck();
  assert.equal(await written.getByRole("button").count(), await written.count(), "each term is a button");
  assert.equal(await spots.count(), 0, "no button lies over the blank");
  await checkLabels(owner, ".results-page .sheet", "on the blank results at 1440 px");
  assert.equal(await owner.getByRole("switch", { name: /looked first/ }).count(), 0);

  // The choices come in a random order and the friend picks the first four, so look for a term with no pick.
  const forgotten = owner.locator(".meter__count", { hasText: /^0 of/ });
  await owner.locator("ol.results-terms .results-term").filter({ has: forgotten }).last().hover();
  await owner.getByText("The outline shows where it is on the page.").waitFor();
  assert.equal(await missed.count(), 1, "the selected term is outlined on the blank page");
  await owner.waitForTimeout(1_000);
  await picture(owner, "owner-results-selected");
  await owner.mouse.move(0, 0);

  await owner.emulateMedia({ colorScheme: "dark" });
  await owner.setViewportSize({ width: 320, height: 640 });
  await owner.waitForTimeout(1_000);
  await picture(owner, "owner-results-dark-phone", true);
  await noSidewaysScroll(owner, "the blank results at 320 px");
  await checkLabels(owner, ".results-page .sheet", "on the blank results at 320 px");
  await owner.emulateMedia({ colorScheme: null });
  await owner.setViewportSize({ width: 1440, height: 900 });

  await owner.getByRole("switch", { name: "Show the whole page" }).check();
  await missed.first().waitFor();
  await owner.getByRole("switch", { name: /looked first/ }).check();
  await owner.locator(".results-page .glance__dot").waitFor();
  await owner.waitForTimeout(1_000);
  await picture(owner, "owner-results-whole");
}

/** The two blank sheets have no picture of a page, only labels. */
async function checkSheets(owner: Page, where: string): Promise<void> {
  assert.equal(await owner.locator(".results-sheets .sheet").count(), 2);
  assert.equal(await owner.locator(".results-sheets img").count(), 0, "no page image on the sheets");
  await checkLabels(owner, ".results-sheets .sheet", where);
}

/** The terms written on blank paper are large enough to read, none over another or cut off. */
async function checkLabels(page: Page, sheetSelector: string, where: string): Promise<void> {
  const faults = await page.locator(sheetSelector).evaluateAll((sheets) =>
    sheets.flatMap((sheet) => {
      const page = sheet.getBoundingClientRect();
      const labels = [...sheet.querySelectorAll(".stuck-label")];
      // A count hangs beside its label and takes room too.
      const places = labels.map((label) => {
        const parts = [label, ...label.querySelectorAll(".highlight__label")].map((part) => part.getBoundingClientRect());
        return {
          left: Math.min(...parts.map(({ left }) => left)),
          right: Math.max(...parts.map(({ right }) => right)),
          top: Math.min(...parts.map(({ top }) => top)),
          bottom: Math.max(...parts.map(({ bottom }) => bottom)),
        };
      });
      return labels.flatMap((label, index) => {
        const one = places[index]!;
        const size = Number.parseFloat(getComputedStyle(label).fontSize);
        const isCut = one.right > page.right || one.bottom > page.bottom + 1;
        const overlaps = places
          .slice(index + 1)
          .some(
            (other) =>
              one.left < other.right - 1 &&
              other.left < one.right - 1 &&
              one.top < other.bottom - 1 &&
              other.top < one.bottom - 1,
          );
        return size < 11 || isCut || overlaps ? [`${label.textContent} at ${size} px`] : [];
      });
    }),
  );
  assert.deepEqual(faults, [], `labels ${where}`);
}

/** From the results of the first version. The friend has seen that one, so someone new has to look. */
async function newVersion(owner: Page, friend: Page, changedPdf: Buffer): Promise<void> {
  await owner.getByRole("link", { name: "Test a new version" }).click();
  await owner.getByText("We kept the job posting and the job title.").waitFor();
  const example = owner.getByRole("button", { name: "Try it with a made-up resume" });
  assert.equal(await example.count(), 0, "a made-up resume is no new version of a real one");
  await owner.setInputFiles("input[type=file]", {
    name: "resume.pdf",
    mimeType: "application/pdf",
    buffer: changedPdf,
  });
  await owner.getByLabel(/I checked the page/).check();
  // By lot, the first test may or may not have had it among its absent terms.
  await owner.getByText(/(?:Absent before, on your page now|New in this test): .*Power BI/).waitFor();
  assert.equal(await owner.getByLabel("Job title").inputValue(), "Management Accountant");
  await picture(owner, "version-test", true);
  await owner.getByRole("button", { name: "Create the test" }).click();
  await owner.getByRole("heading", { name: "Send this link to three new people" }).waitFor();
  const [reviewLink, resultsLink] = await owner.locator(".new-link").allTextContents();
  assert.ok(reviewLink !== undefined && resultsLink !== undefined, "the new version has its links");

  // The browser logs a refusal as an error, so this page is not watched.
  const friendAgain = await friend.context().newPage();
  await friendAgain.goto(reviewLink);
  await friendAgain.getByRole("button", { name: "Show me the resume" }).click();
  await friendAgain.getByText("You saw an earlier version of this page").waitFor();
  await picture(friendAgain, "version-refused");
  await friendAgain.close();

  await owner.goto(resultsLink);
  await owner.getByText("1 person answered the version before.").waitFor();
  const newcomer = await open(browser, "newcomer");
  await newcomer.goto(reviewLink);
  await look(newcomer, "newcomer", "Excel and Power BI", 3);

  // No reload here either.
  await owner.getByRole("row", { name: "People who answered 1 1" }).waitFor();
  const nowSheet = owner.locator(".results-sheets .sheet").nth(1);
  await nowSheet.getByText("Power BI", { exact: true }).waitFor();
  await checkSheets(owner, "at 1440 px");
  const [before, now] = await owner
    .locator(".results-sheets .sheet")
    .evaluateAll((sheets) => sheets.map((sheet) => sheet.getBoundingClientRect().left));
  assert.ok(before !== undefined && now !== undefined && before < now, "the sheets are side by side");
  await owner.locator(".results-sheets").scrollIntoViewIfNeeded();
  // The page beside them takes 1.6 s to turn blank.
  await owner.waitForTimeout(1_700);
  await picture(owner, "version-sheets");
  await owner.getByText("Every tested term, before and now").click();
  await owner.getByRole("row", { name: /^Power BI (?:\d\sof\s1 picked it|not tested) 1\sof\s1$/ }).waitFor();
  await picture(owner, "version-results", true);
  await owner.emulateMedia({ colorScheme: "dark" });
  await owner.setViewportSize({ width: 360, height: 740 });
  await picture(owner, "version-results-dark-phone", true);
  await noSidewaysScroll(owner, "the comparison at 360 px");
  await checkSheets(owner, "at 360 px");
  await owner.setViewportSize({ width: 320, height: 640 });
  await noSidewaysScroll(owner, "the comparison at 320 px");
  await checkSheets(owner, "at 320 px");
  await owner.emulateMedia({ colorScheme: null });
  await owner.setViewportSize({ width: 1440, height: 900 });

  await owner.getByRole("button", { name: /Delete/ }).first().click();
  await owner.getByRole("button", { name: /Delete/ }).first().click();
  await owner.getByRole("heading", { name: "Your page is deleted" }).waitFor();
  console.log("new version: refused to the first friend, compared with the version before, deleted");
}

async function otherScreens(): Promise<void> {
  const page = await open(browser, "dark phone", {
    viewport: { width: 360, height: 740 },
    colorScheme: "dark",
    isMobile: true,
    deviceScaleFactor: 2,
  });
  for (const [name, path] of [
    ["start", "/"],
    ["new", "/new"],
    ["how", "/how"],
    ["judges", "/judges"],
    ["both", "/both"],
    ["room", "/room"],
    ["example", "/results/demo/demo-3"],
    ["before-and-after", "/before-and-after"],
    ["not-found", "/nothing/here"],
  ] as const) {
    await page.goto(`${site}${path}`);
    await page.waitForTimeout(1_500);
    await picture(page, `dark-${name}`, true);
    await noSidewaysScroll(page, path);
  }
  console.log("other screens: no sideways scrolling at 360 px");
}

// One after the other: both use the robot's key, and a new look replaces an unanswered one.
const outcomes = await Promise.allSettled([
  demo().finally(bothSides),
  ownPage(),
  practiceRoom(),
  otherScreens(),
]);
await browser.close();
await chromiumBrowser.close();
for (const outcome of outcomes) if (outcome.status === "rejected") console.error(outcome.reason);
if (problems.length > 0) {
  console.error(`Browser errors:\n${[...new Set(problems)].join("\n")}\nDownloads that stopped:\n${[...new Set(lostFiles)].join("\n")}`);
}
if (problems.length > 0 || outcomes.some((outcome) => outcome.status === "rejected")) process.exit(1);
