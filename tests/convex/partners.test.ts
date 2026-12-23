/// <reference types="vite/client" />
// Firecrawl, AssemblyAI and Hedra are stubs here: no request leaves the machine, and every
// answer below is written by hand from their published API descriptions.
import aggregateTest from "@convex-dev/aggregate/test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import workpoolTest from "@convex-dev/workpool/test";
import { convexTest } from "convex-test";
import type { TestConvex } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import schema from "../../convex/schema.ts";

const modules = import.meta.glob("../../convex/**/*.*s");

const DAY = 24 * 60 * 60 * 1000;
const LINK = "https://jobs.fictional-board.com/platform-engineer";
const SITE_REFUSES = "That site does not let us read the page. Paste the text instead.";
const CANNOT_READ = "We cannot read links right now. Paste the text instead.";
const NOT_OPENED = "We could not open that page. Check the link, or paste the text instead.";

type Backend = TestConvex<typeof schema>;
type Sent = { method: string; url: string; body: string; headers: Headers };

let t: Backend;

function stubFetch(answer: (sent: Sent) => Response): Sent[] {
  const requests: Sent[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const sent = {
      method: init.method ?? "GET",
      url,
      body: typeof init.body === "string" ? init.body : "",
      headers: new Headers(init.headers),
    };
    requests.push(sent);
    return answer(sent);
  });
  return requests;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

async function runScheduled(): Promise<void> {
  await t.finishAllScheduledFunctions(vi.runAllTimers);
}

// Small steps: running every timer at once would fire the give-up timers before the work is done.
async function runInSteps(): Promise<void> {
  await t.finishAllScheduledFunctions(() => vi.advanceTimersByTime(2_000), 1_000);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-23T12:00:00Z"));
  vi.stubEnv("FIRECRAWL_API_KEY", "stub-firecrawl-key");
  vi.stubEnv("ASSEMBLYAI_API_KEY", "stub-assemblyai-key");
  vi.stubEnv("HEDRA_API_KEY", "stub-hedra-key");
  t = convexTest(schema, modules);
  aggregateTest.register(t);
  rateLimiterTest.register(t);
  workpoolTest.register(t, "postingPool");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("postings, with a stubbed Firecrawl", () => {
  // What a closed job often leads to: the employer's list of jobs.
const LIST =
  "<html><h1>Jobs</h1><h3>Requirements</h3><ul><li>Kubernetes</li><li>Terraform</li><li>Python</li></ul></html>";
const PAGE = `<html><script type="application/ld+json">${JSON.stringify({
    "@type": "JobPosting",
    title: "Platform Engineer",
    hiringOrganization: { "@type": "Organization", name: "Fictional Freight" },
    description: "<h3>Requirements</h3><ul><li>Kubernetes</li><li>Terraform</li><li>Python</li></ul>",
  })}</script></html>`;

  const stubPage = () =>
    json({ success: true, data: { rawHtml: PAGE, markdown: "", metadata: { statusCode: 200 } } });

  const requestLink = (url: string, guestKey = "guest") =>
    t.mutation(api.postings.request, { guestKey, url });

  test("a stubbed page is read into a title, an employer and terms, and is not stored", async () => {
    const requests = stubFetch(stubPage);
    const { postingId } = await requestLink(LINK);
    expect(await t.query(api.postings.get, { postingId })).toMatchObject({ status: "reading" });
    await runScheduled();

    const posting = await t.query(api.postings.get, { postingId });
    expect(posting).toMatchObject({
      status: "ready",
      title: "Platform Engineer",
      employer: "Fictional Freight",
      source: "jsonld",
      error: null,
    });
    expect(posting?.terms).toEqual(expect.arrayContaining(["Kubernetes", "Terraform", "Python"]));
    expect(requests).toHaveLength(1);
    expect(JSON.parse(requests[0]?.body ?? "")).toMatchObject({
      url: LINK,
      formats: ["rawHtml", "markdown"],
    });
    const row = await t.run(async (ctx) => await ctx.db.get("postings", postingId));
    expect(JSON.stringify(row)).not.toContain("<");
  });

  test("the same link is read once in seven days, whoever asks and however it is spelled", async () => {
    const requests = stubFetch(stubPage);
    const first = await requestLink(LINK, "one guest");
    await runScheduled();
    const again = await requestLink(`${LINK}/?utm_source=mail&gh_src=abc#apply`, "another guest");
    expect(again).toEqual(first);
    expect(requests).toHaveLength(1);

    vi.setSystemTime(Date.now() + 8 * DAY);
    expect(await requestLink(LINK)).not.toEqual(first);
    await runScheduled();
    expect(requests).toHaveLength(2);
  });

  test("a query parameter that names the job is part of the link", async () => {
    stubFetch(stubPage);
    const one = await requestLink(`${LINK}?job=1`);
    const two = await requestLink(`${LINK}?job=2`);
    expect(one).not.toEqual(two);
  });

  test.each([
    { status: 403, body: { success: false, error: "stub: site not supported" }, error: SITE_REFUSES },
    { status: 402, body: { success: false, code: "insufficient_credits" }, error: CANNOT_READ },
    { status: 500, body: { success: false, code: "SCRAPE_ALL_ENGINES_FAILED" }, error: NOT_OPENED },
    { status: 500, body: { success: false, code: "SCRAPE_SITE_ERROR" }, error: NOT_OPENED },
    { status: 200, body: { success: false, code: "SCRAPE_DNS_RESOLUTION_ERROR" }, error: NOT_OPENED },
  ])("a stubbed $status is final and is not tried again", async ({ status, body, error }) => {
    const requests = stubFetch(() => json(body, status));
    const { postingId } = await requestLink(LINK);
    await runScheduled();
    expect(await t.query(api.postings.get, { postingId })).toMatchObject({ status: "failed", error });
    expect(requests).toHaveLength(1);
  });

  test("a stubbed page that blocks the reader fails with the same advice", async () => {
    stubFetch(() => json({ data: { rawHtml: PAGE, metadata: { statusCode: 403 } } }));
    const { postingId } = await requestLink(LINK);
    await runScheduled();
    expect(await t.query(api.postings.get, { postingId })).toMatchObject({ error: SITE_REFUSES });
  });

  test.each([
    { landed: "https://jobs.fictional-board.com/?error=true", html: LIST, status: "failed" },
    { landed: "https://careers.fictional-board.com/role/8412250", html: LIST, status: "ready" },
    { landed: "https://jobs.fictional-board.com/platform-engineer", html: PAGE, status: "ready" },
    { landed: undefined, html: LIST, status: "ready" },
  ])("a link that lands on $landed is $status", async ({ landed, html, status }) => {
    stubFetch(() => json({ data: { rawHtml: html, metadata: { statusCode: 200, url: landed } } }));
    const { postingId } = await requestLink("https://jobs.fictional-board.com/jobs/8412250");
    await runScheduled();
    expect(await t.query(api.postings.get, { postingId })).toMatchObject({ status });
  });

  test("a link with http is read over https", async () => {
    const requests = stubFetch(stubPage);
    await requestLink("http://jobs.fictional-board.com/1");
    await runScheduled();
    expect(JSON.parse(requests[0]?.body ?? "").url).toBe("https://jobs.fictional-board.com/1");
  });

  test("a stubbed outage is tried again, three times at most", async () => {
    let failures = 2;
    const requests = stubFetch(() => (failures-- > 0 ? json({}, 503) : stubPage()));
    const { postingId } = await requestLink(LINK);
    await runScheduled();
    expect(await t.query(api.postings.get, { postingId })).toMatchObject({ status: "ready" });
    expect(requests).toHaveLength(3);

    const refused = stubFetch(() => json({}, 503));
    const other = await requestLink(`${LINK}-two`);
    await runScheduled();
    expect(await t.query(api.postings.get, other)).toMatchObject({
      status: "failed",
      error: CANNOT_READ,
    });
    expect(refused).toHaveLength(3);
  });

  test("without a key nothing is sent and the visitor is told to paste", async () => {
    vi.stubEnv("FIRECRAWL_API_KEY", undefined);
    const requests = stubFetch(stubPage);
    expect(await t.query(api.postings.enabled, {})).toBe(false);
    await expect(requestLink(LINK)).rejects.toThrow(CANNOT_READ);
    expect(requests).toHaveLength(0);
  });

  test.each([
    "platform engineer",
    "ftp://jobs.fictional-board.com/1",
    "https://someone:secret@jobs.fictional-board.com/1",
    "https://jobs.fictional-board.com:8443/1",
    "https://localhost/1",
    "https://intranet/jobs",
    "https://jobs.internal/1",
    "https://127.0.0.1/1",
    "https://0x7f000001/1",
    "https://169.254.169.254/latest/meta-data",
    "https://[::1]/1",
    "https://www.linkedin.com/jobs/view/1",
  ])("%s is refused before anything is sent", async (link) => {
    const requests = stubFetch(stubPage);
    await expect(requestLink(link)).rejects.toThrow();
    await runScheduled();
    expect(requests).toHaveLength(0);
  });

  test("the site stops at twenty-five pages a day", async () => {
    stubFetch(stubPage);
    for (let page = 0; page < 25; page++) await requestLink(`${LINK}-${page}`, `guest ${page}`);
    await expect(requestLink(`${LINK}-26`, "guest 26")).rejects.toThrow(CANNOT_READ);
  });

  test("when no page can be read any more, an old reading of the same link is used again", async () => {
    stubFetch(stubPage);
    const old = await requestLink(LINK, "one guest");
    await runScheduled();
    vi.setSystemTime(Date.now() + 8 * DAY);
    for (let page = 0; page < 25; page++) await requestLink(`${LINK}-${page}`, `guest ${page}`);
    expect(await requestLink(LINK, "a judge")).toEqual(old);
  });

  test("a guest who has read many links is told to paste the text", async () => {
    stubFetch(stubPage);
    for (let page = 0; page < 15; page++) await requestLink(`${LINK}-${page}`, "one guest");
    await expect(requestLink(`${LINK}-16`, "one guest")).rejects.toThrow("Paste the text instead.");
    await expect(requestLink(`${LINK}-16`, "one guest")).rejects.toThrow("from this network today");
  });

  test("pasted text becomes terms, and the text itself is not stored", async () => {
    const requests = stubFetch(stubPage);
    const { postingId } = await t.mutation(api.postings.paste, {
      guestKey: "guest",
      text: "Platform Engineer\n\nRequirements:\nKubernetes\nTerraform\nA sentence only the paste has.",
    });
    const row = await t.run(async (ctx) => await ctx.db.get("postings", postingId));
    expect(row).toMatchObject({ status: "ready", source: "pasted", title: "Platform Engineer" });
    expect(row?.terms).toEqual(expect.arrayContaining(["Kubernetes", "Terraform"]));
    expect(JSON.stringify(row)).not.toContain("only the paste has");
    expect(requests).toHaveLength(0);
    await expect(t.mutation(api.postings.paste, { guestKey: "guest", text: "hello" })).rejects.toThrow(
      "Paste the whole posting.",
    );
  });
});

async function insertPage(ownerKey: string): Promise<Id<"resumes">> {
  return await t.run(async (ctx) => {
    const pageStorageId = await ctx.storage.store(new Blob(["page"], { type: "image/webp" }));
    return await ctx.db.insert("resumes", {
      kind: "user",
      slug: `slug-${ownerKey}`,
      ownerKey,
      guestKey: "guest",
      roleOptions: ["Platform Engineer", "Nurse", "Accountant", "Chef"],
      roleAnswer: 0,
      pageStorageId,
      pageWidth: 1240,
      pageHeight: 1754,
      blurDataUrl: "data:image/webp;base64,UklGRg==",
      missingTerms: [],
      expiresAt: Date.now() + 30 * DAY,
    });
  });
}

describe("speech, with a stubbed AssemblyAI", () => {
  const TICKET = "ticket-of-the-look";

  async function insertLook(state: "open" | "closed" | "answered"): Promise<void> {
    const resumeId = await insertPage("owner");
    await t.run(async (ctx) => {
      await ctx.db.insert("looks", {
        resumeId,
        ticket: TICKET,
        reviewerKey: "reviewer",
        state,
        chipOrder: [],
        ...(state === "open" ? {} : { closesAt: Date.now() }),
      });
    });
  }

  const start = (agreed = true) => t.action(api.assemblyai.start, { ticket: TICKET, agreed });
  const token = () => json({ token: "stub-token", expires_in_seconds: 15 });

  test("a closed look gets one token, for the EU servers, and our key stays here", async () => {
    await insertLook("closed");
    const requests = stubFetch(token);
    expect(await start()).toEqual({ token: "stub-token" });
    expect(requests).toHaveLength(1);
    expect(requests[0]?.url).toBe("https://token.eu.assemblyai.com/v1/token");
    // The session ends by itself, so a tab left open costs a minute and not three hours.
    expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
      product: "streaming",
      expires_in_seconds: 15,
      max_session_duration_seconds: 60,
    });
    await expect(start()).rejects.toThrow("You have already spoken once.");
    expect(requests).toHaveLength(1);
  });

  test("without agreement nothing is asked for, and agreeing afterwards still works", async () => {
    await insertLook("closed");
    const requests = stubFetch(token);
    await expect(start(false)).rejects.toThrow("Agree to send your voice");
    expect(requests).toHaveLength(0);
    expect(await start()).toEqual({ token: "stub-token" });
  });

  test.each(["open", "answered"] as const)("an %s look gets no token", async (state) => {
    await insertLook(state);
    const requests = stubFetch(token);
    await expect(start()).rejects.toThrow("only after the look");
    expect(requests).toHaveLength(0);
  });

  test("neither does one whose first answer is in, or one that is over", async () => {
    await insertLook("closed");
    const requests = stubFetch(token);
    vi.setSystemTime(Date.now() + 16 * 60_000);
    await expect(start()).rejects.toThrow("This look is over");
    vi.setSystemTime(Date.now() - 16 * 60_000);
    await t.mutation(api.looks.recall, { ticket: TICKET, remembered: "Python" });
    await expect(start()).rejects.toThrow("before the first answer is in");
    expect(requests).toHaveLength(0);
  });

  test("when the stubbed AssemblyAI refuses, the reviewer is asked to type and may try again", async () => {
    await insertLook("closed");
    let isRefusing = true;
    stubFetch(() => (isRefusing ? json({ error: "Too many requests" }, 429) : token()));
    await expect(start()).rejects.toThrow("Type what you remember instead.");
    isRefusing = false;
    expect(await start()).toEqual({ token: "stub-token" });
  });

  test("without a key speech is off", async () => {
    expect(await t.query(api.assemblyai.enabled, {})).toBe(true);
    vi.stubEnv("ASSEMBLYAI_API_KEY", undefined);
    expect(await t.query(api.assemblyai.enabled, {})).toBe(false);
  });
});

describe("verdicts, with a stubbed Hedra", () => {
  const OWNER = "owner";
  const HEDRA = "https://api.hedra.com/v3";
  const VIDEO_LINK = "https://storage.stub.example/film.mp4?signature=stub";

  async function insertAnsweredPage(answers: number, ownerKey = OWNER): Promise<void> {
    const resumeId = await insertPage(ownerKey);
    await t.run(async (ctx) => {
      const termId = await ctx.db.insert("terms", {
        resumeId,
        label: "Kubernetes",
        kind: "target",
        asked: true,
      });
      for (let index = 0; index < answers; index++) {
        await ctx.db.insert("answers", {
          resumeId,
          isSample: false,
          roleChoice: 0,
          recalledTermIds: [],
          tappedTermIds: [termId],
          glance: { x: 0.5, y: 0.5 },
          call: "yes",
          score: 1,
        });
      }
    });
  }

  function stubHedra(wallet: { balance: number; speech?: number; film?: number }): Sent[] {
    return stubFetch((sent) => {
      if (sent.url === VIDEO_LINK) return new Response("stub video bytes");
      const path = sent.url.slice(HEDRA.length);
      if (path === "/balance") return json({ balance: wallet.balance, currency: "USD" });
      if (path === "/files") return json({ url: "https://storage.stub.example/presenter" }, 201);
      if (path === "/models/hedra-avatar/estimate") return json({ cost: wallet.film ?? 0.5 });
      if (path.endsWith("/estimate")) return json({ cost: wallet.speech ?? 0.02 });
      if (path === "/jobs/job_speech") {
        return json({ status: "COMPLETED", outputs: [{ asset_id: "asset_speech", url: null }] });
      }
      if (path === "/jobs/job_film") {
        return json({ status: "COMPLETED", outputs: [{ asset_id: null, url: VIDEO_LINK }] });
      }
      return json({ job_id: path.endsWith("hedra-avatar") ? "job_film" : "job_speech" }, 202);
    });
  }

  const generations = (requests: readonly Sent[]) =>
    requests.filter((sent) => /\/models\/[^/]+$/.test(sent.url));

  test("available reads the key, the page and the stubbed wallet", async () => {
    await insertAnsweredPage(3);
    expect(await t.query(api.verdicts.enabled, {})).toBe(true);
    stubHedra({ balance: 0 });
    expect(await t.action(api.verdicts.available, { ownerKey: OWNER })).toEqual({ state: "empty" });
    const requests = stubHedra({ balance: 5 });
    expect(await t.action(api.verdicts.available, { ownerKey: OWNER })).toEqual({ state: "ready" });
    expect(requests.map((sent) => `${sent.method} ${sent.url}`)).toEqual([`GET ${HEDRA}/balance`]);

    expect(await t.action(api.verdicts.available, { ownerKey: "nobody" })).toEqual({ state: "off" });
    vi.stubEnv("HEDRA_API_KEY", undefined);
    expect(await t.action(api.verdicts.available, { ownerKey: OWNER })).toEqual({ state: "off" });
    expect(await t.query(api.verdicts.enabled, {})).toBe(false);
    await expect(t.action(api.verdicts.render, { ownerKey: OWNER })).rejects.toThrow(
      "Films are not available.",
    );
    expect(requests).toHaveLength(1);
  });

  test("on a stubbed empty wallet only the balance is read, and the owner is told", async () => {
    await insertAnsweredPage(3);
    const requests = stubHedra({ balance: 0 });
    await expect(t.action(api.verdicts.render, { ownerKey: OWNER })).rejects.toThrow(
      "cannot pay for a film",
    );
    expect(requests.map((sent) => `${sent.method} ${sent.url}`)).toEqual([`GET ${HEDRA}/balance`]);
    expect(await t.query(api.verdicts.get, { ownerKey: OWNER })).toBeNull();
  });

  test("a stubbed Hedra that is down leaves the page its film", async () => {
    await insertAnsweredPage(3);
    stubFetch(() => json({}, 503));
    await expect(t.action(api.verdicts.render, { ownerKey: OWNER })).rejects.toThrow(
      "Hedra did not answer.",
    );
    expect(await t.query(api.verdicts.get, { ownerKey: OWNER })).toBeNull();
  });

  test.each([
    { name: "speech", costs: { speech: 0.2 }, sent: 0 },
    { name: "film", costs: { film: 0.8 }, sent: 1 },
  ])("a stubbed $name estimate above its budget is not bought", async ({ costs, sent }) => {
    await insertAnsweredPage(3);
    const requests = stubHedra({ balance: 100, ...costs });
    await t.action(api.verdicts.render, { ownerKey: OWNER });
    await runInSteps();
    expect(generations(requests)).toHaveLength(sent);
    expect(await t.query(api.verdicts.get, { ownerKey: OWNER })).toMatchObject({ status: "failed" });
  });

  test("the site stops at three films a day", async () => {
    stubHedra({ balance: 100 });
    for (let page = 0; page < 4; page++) await insertAnsweredPage(3, `owner-${page}`);
    for (let page = 0; page < 3; page++) {
      await t.action(api.verdicts.render, { ownerKey: `owner-${page}` });
    }
    await expect(t.action(api.verdicts.render, { ownerKey: "owner-3" })).rejects.toThrow(
      "Try again in 13 hours.",
    );
    expect(await t.query(api.verdicts.get, { ownerKey: "owner-3" })).toBeNull();
  });

  test("a funded stub speaks, films, keeps the video, and does so once", async () => {
    await insertAnsweredPage(3);
    const requests = stubHedra({ balance: 5 });
    await t.action(api.verdicts.render, { ownerKey: OWNER });
    await runInSteps();

    const film = await t.query(api.verdicts.get, { ownerKey: OWNER });
    expect(film).toMatchObject({ status: "ready", error: null });
    expect(film?.videoUrl).toMatch(/^https:/);
    const [speech, video, ...others] = generations(requests);
    expect(others).toHaveLength(0);
    expect(JSON.parse(speech?.body ?? "").input.text).toContain("3 people saw your page");
    expect(JSON.parse(video?.body ?? "").input).toMatchObject({
      resolution: "540p",
      audio: { source: "asset", asset_id: "asset_speech" },
    });
    const download = requests.find((sent) => sent.url === VIDEO_LINK);
    expect(download?.headers.has("Authorization")).toBe(false);

    await expect(t.action(api.verdicts.render, { ownerKey: OWNER })).rejects.toThrow(
      "This page has already had its one film.",
    );
  });

  test("no film is bought for a page deleted while the stub speaks", async () => {
    await insertAnsweredPage(3);
    const requests = stubHedra({ balance: 5 });
    await t.action(api.verdicts.render, { ownerKey: OWNER });
    await t.mutation(api.resumes.remove, { ownerKey: OWNER });
    await runInSteps();
    expect(generations(requests)).toHaveLength(1);
    expect(requests.filter((sent) => /\/jobs\/|hedra-avatar/.test(sent.url))).toHaveLength(0);
  });

  test("two people are too few for a film", async () => {
    await insertAnsweredPage(2);
    const requests = stubHedra({ balance: 5 });
    await expect(t.action(api.verdicts.render, { ownerKey: OWNER })).rejects.toThrow(
      "three real people",
    );
    expect(requests).toHaveLength(0);
  });
});
