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
    "http://jobs.fictional-board.com/1",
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

  test("the site stops at thirty pages a day", async () => {
    stubFetch(stubPage);
    for (let page = 0; page < 30; page++) await requestLink(`${LINK}-${page}`, `guest ${page}`);
    await expect(requestLink(`${LINK}-31`, "guest 31")).rejects.toThrow(CANNOT_READ);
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

  const sendNote = (type = "audio/webm;codecs=opus", size = 2_000, consent = "&agreed=yes") =>
    t.fetch(`/voice?ticket=${TICKET}${consent}`, {
      method: "POST",
      headers: { "Content-Type": type },
      body: new Uint8Array(size),
    });

  const refusalOf = async (response: Response) => {
    expect(response.status).toBe(400);
    return ((await response.json()) as { error: string }).error;
  };

  // The page image is stored too, so only recordings are counted.
  const recordingsLeft = () =>
    t.run(async (ctx) => {
      const files = await ctx.db.system.query("_storage").take(10);
      return files.filter((file) => file.contentType !== "image/webp").length;
    });

  const stubTranscript = (fields: object) => (sent: Sent) => {
    if (sent.method === "POST") return json({ id: "stub-transcript", status: "queued" });
    return json({ id: "stub-transcript", audio_duration: 6, text: null, ...fields });
  };

  test("a note for a look that is over is neither stored nor sent", async () => {
    await insertLook("closed");
    const requests = stubFetch(stubTranscript({ status: "completed", text: "Python" }));
    vi.setSystemTime(Date.now() + 16 * 60_000);
    expect(await refusalOf(await sendNote())).toContain("This look is over");
    expect(await recordingsLeft()).toBe(0);
    expect(requests).toHaveLength(0);
  });

  test("stubbed words are kept; the audio and the remote transcript are deleted", async () => {
    await insertLook("closed");
    let polls = 0;
    const requests = stubFetch((sent) => {
      const isDone = sent.method === "GET" && ++polls > 1;
      return stubTranscript(
        isDone ? { status: "completed", text: "Python, and a bank" } : { status: "processing" },
      )(sent);
    });
    const sent = await sendNote();
    expect(sent.status).toBe(200);
    expect(await sent.json()).toEqual({});
    expect(await t.query(api.speech.get, { ticket: TICKET })).toMatchObject({
      status: "transcribing",
    });
    expect(await recordingsLeft()).toBe(1);
    await runInSteps();

    expect(await t.query(api.speech.get, { ticket: TICKET })).toEqual({
      status: "ready",
      transcript: "Python, and a bank",
      error: null,
    });
    expect(await recordingsLeft()).toBe(0);
    await runScheduled(); // two minutes on, past where the small steps stop
    expect(requests.map(({ method }) => method)).toEqual(["POST", "GET", "GET", "DELETE"]);
    // Only what is transcribed is billed.
    expect(JSON.parse(requests[0]?.body ?? "")).toMatchObject({ audio_end_at: 21_000 });
    expect(requests.at(-1)?.url).toBe("https://api.assemblyai.com/v2/transcript/stub-transcript");
  });

  test.each([
    { name: "a stubbed error", fields: { status: "error" } },
    { name: "stubbed silence", fields: { status: "completed", text: "" } },
    { name: "a stubbed long note", fields: { status: "completed", text: "words", audio_duration: 90 } },
    { name: "a stubbed job that never ends", fields: { status: "processing" } },
  ])("$name fails the note and still deletes the audio", async ({ fields }) => {
    await insertLook("closed");
    const requests = stubFetch(stubTranscript(fields));
    expect((await sendNote()).status).toBe(200);
    await runInSteps();
    expect(await t.query(api.speech.get, { ticket: TICKET })).toMatchObject({
      status: "failed",
      transcript: null,
    });
    expect(await recordingsLeft()).toBe(0);
    await runScheduled();
    expect(requests.map(({ method }) => method)).toContain("DELETE");
  });

  test("when the polling breaks off, the audio and the stubbed transcript still go", async () => {
    await insertLook("closed");
    const requests = stubFetch((sent) =>
      sent.method === "GET" ? new Response("not JSON") : stubTranscript({})(sent),
    );
    expect((await sendNote()).status).toBe(200);
    await runInSteps();
    await runScheduled();
    expect(await t.query(api.speech.get, { ticket: TICKET })).toMatchObject({ status: "failed" });
    expect(await recordingsLeft()).toBe(0);
    expect(requests.map(({ method }) => method)).toEqual(["POST", "GET", "DELETE"]);
  });

  test.each(["open", "answered"] as const)("an %s look takes no note", async (state) => {
    await insertLook(state);
    expect(await refusalOf(await sendNote())).toContain("only after the look");
    expect(await recordingsLeft()).toBe(0);
  });

  test.each(["", "&agreed=", "&agreed=no"])(
    "a recording sent with '%s' in place of consent is neither stored nor sent",
    async (consent) => {
      await insertLook("closed");
      const requests = stubFetch(stubTranscript({ status: "completed", text: "Python" }));
      expect(await refusalOf(await sendNote("audio/webm", 2_000, consent))).toContain("Agree to send");
      await runInSteps();
      expect(await t.query(api.speech.get, { ticket: TICKET })).toBeNull();
      expect(await recordingsLeft()).toBe(0);
      expect(requests).toHaveLength(0);
      expect((await sendNote()).status).toBe(200); // agreeing afterwards still works
    },
  );

  test("a look takes one note", async () => {
    await insertLook("closed");
    stubFetch(stubTranscript({ status: "completed", text: "Python" }));
    expect((await sendNote()).status).toBe(200);
    expect(await refusalOf(await sendNote())).toContain("You have already recorded once.");
    await runInSteps();
    expect(await refusalOf(await sendNote())).toContain("You have already recorded once.");
    expect(await recordingsLeft()).toBe(0);
  });

  test.each([
    { name: "a file that is not audio", type: "video/webm", size: 2_000, error: "could not hear" },
    { name: "a file over one megabyte", type: "audio/webm", size: 1_000_001, error: "too long" },
  ])("$name is neither stored nor sent", async ({ type, size, error }) => {
    await insertLook("closed");
    const requests = stubFetch(stubTranscript({ status: "completed" }));
    expect(await refusalOf(await sendNote(type, size))).toContain(error);
    await runInSteps();
    expect(await t.query(api.speech.get, { ticket: TICKET })).toBeNull();
    expect(await recordingsLeft()).toBe(0);
    expect(requests).toHaveLength(0);
  });

  test("without a key speech is off", async () => {
    expect(await t.query(api.speech.enabled, {})).toBe(true);
    vi.stubEnv("ASSEMBLYAI_API_KEY", undefined);
    expect(await t.query(api.speech.enabled, {})).toBe(false);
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
