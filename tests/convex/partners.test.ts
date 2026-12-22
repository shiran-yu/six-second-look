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
      url: LINK,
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
      });
    });
  }

  async function storeFile(type = "audio/webm;codecs=opus", size = 2_000): Promise<Id<"_storage">> {
    return await t.run(
      async (ctx) => await ctx.storage.store(new Blob([new Uint8Array(size)], { type })),
    );
  }

  const isStored = (storageId: Id<"_storage">) =>
    t.run(async (ctx) => (await ctx.db.system.get("_storage", storageId)) !== null);

  const stubTranscript = (fields: object) => (sent: Sent) => {
    if (sent.method === "POST") return json({ id: "stub-transcript", status: "queued" });
    return json({ id: "stub-transcript", audio_duration: 6, text: null, ...fields });
  };

  test("stubbed words are kept; the audio and the remote transcript are deleted", async () => {
    await insertLook("closed");
    const storageId = await storeFile();
    let polls = 0;
    const requests = stubFetch((sent) => {
      const isDone = sent.method === "GET" && ++polls > 1;
      return stubTranscript(
        isDone ? { status: "completed", text: "Python, and a bank" } : { status: "processing" },
      )(sent);
    });
    await t.mutation(api.speech.transcribe, { ticket: TICKET, storageId });
    expect(await t.query(api.speech.get, { ticket: TICKET })).toMatchObject({
      status: "transcribing",
    });
    await runScheduled();

    expect(await t.query(api.speech.get, { ticket: TICKET })).toEqual({
      status: "ready",
      transcript: "Python, and a bank",
      error: null,
    });
    expect(await isStored(storageId)).toBe(false);
    expect(requests.map((sent) => sent.method)).toEqual(["POST", "GET", "GET", "DELETE"]);
    expect(requests.at(-1)?.url).toBe("https://api.assemblyai.com/v2/transcript/stub-transcript");
  });

  test.each([
    { name: "a stubbed error", fields: { status: "error" } },
    { name: "stubbed silence", fields: { status: "completed", text: "" } },
    { name: "a stubbed long note", fields: { status: "completed", text: "words", audio_duration: 90 } },
    { name: "a stubbed job that never ends", fields: { status: "processing" } },
  ])("$name fails the note and still deletes the audio", async ({ fields }) => {
    await insertLook("closed");
    const storageId = await storeFile();
    const requests = stubFetch(stubTranscript(fields));
    await t.mutation(api.speech.transcribe, { ticket: TICKET, storageId });
    await runScheduled();
    expect(await t.query(api.speech.get, { ticket: TICKET })).toMatchObject({
      status: "failed",
      transcript: null,
    });
    expect(await isStored(storageId)).toBe(false);
    expect(requests.at(-1)?.method).toBe("DELETE");
  });

  test.each(["open", "answered"] as const)("an %s look takes no note", async (state) => {
    await insertLook(state);
    await expect(t.mutation(api.speech.uploadUrl, { ticket: TICKET })).rejects.toThrow();
  });

  test("a look takes one note", async () => {
    await insertLook("closed");
    stubFetch(stubTranscript({ status: "completed", text: "Python" }));
    await t.mutation(api.speech.transcribe, { ticket: TICKET, storageId: await storeFile() });
    await runScheduled();
    await expect(
      t.mutation(api.speech.transcribe, { ticket: TICKET, storageId: await storeFile() }),
    ).rejects.toThrow("You have already recorded once.");
  });

  test("a file that is not audio is refused and left alone", async () => {
    await insertLook("closed");
    const storageId = await storeFile("image/webp");
    await expect(
      t.mutation(api.speech.transcribe, { ticket: TICKET, storageId }),
    ).rejects.toThrow();
    expect(await isStored(storageId)).toBe(true);
  });

  test("a file over one megabyte is deleted and never sent", async () => {
    await insertLook("closed");
    const storageId = await storeFile("audio/webm", 1_000_001);
    const requests = stubFetch(stubTranscript({ status: "completed" }));
    await t.mutation(api.speech.transcribe, { ticket: TICKET, storageId });
    await runScheduled();
    expect(await t.query(api.speech.get, { ticket: TICKET })).toMatchObject({ status: "failed" });
    expect(await isStored(storageId)).toBe(false);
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

  async function insertAnsweredPage(answers: number): Promise<void> {
    const resumeId = await insertPage(OWNER);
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

  function stubHedra(wallet: { balance: number; estimate: number }): Sent[] {
    return stubFetch((sent) => {
      if (sent.url === VIDEO_LINK) return new Response("stub video bytes");
      const path = sent.url.slice(HEDRA.length);
      if (path === "/balance") return json({ balance: wallet.balance, currency: "USD" });
      if (path === "/files") return json({ url: "https://storage.stub.example/presenter" }, 201);
      if (path.endsWith("/estimate")) return json({ cost: wallet.estimate, currency: "USD" });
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
    stubHedra({ balance: 0, estimate: 0.02 });
    expect(await t.action(api.verdicts.available, { ownerKey: OWNER })).toEqual({ state: "empty" });
    const requests = stubHedra({ balance: 5, estimate: 0.02 });
    expect(await t.action(api.verdicts.available, { ownerKey: OWNER })).toEqual({ state: "ready" });
    expect(requests.map((sent) => `${sent.method} ${sent.url}`)).toEqual([`GET ${HEDRA}/balance`]);

    expect(await t.action(api.verdicts.available, { ownerKey: "nobody" })).toEqual({ state: "off" });
    vi.stubEnv("HEDRA_API_KEY", undefined);
    expect(await t.action(api.verdicts.available, { ownerKey: OWNER })).toEqual({ state: "off" });
    expect(requests).toHaveLength(1);
  });

  test("on a stubbed empty wallet only the balance is read, and no film appears", async () => {
    await insertAnsweredPage(3);
    const requests = stubHedra({ balance: 0, estimate: 0.02 });
    await t.mutation(api.verdicts.render, { ownerKey: OWNER });
    await runScheduled();
    expect(requests.map((sent) => `${sent.method} ${sent.url}`)).toEqual([`GET ${HEDRA}/balance`]);
    expect(await t.query(api.verdicts.get, { ownerKey: OWNER })).toBeNull();
  });

  test("a stubbed estimate above the balance sends no generation request", async () => {
    await insertAnsweredPage(3);
    const requests = stubHedra({ balance: 1, estimate: 2 });
    await t.mutation(api.verdicts.render, { ownerKey: OWNER });
    await runScheduled();
    expect(generations(requests)).toHaveLength(0);
    expect(await t.query(api.verdicts.get, { ownerKey: OWNER })).toMatchObject({ status: "failed" });
  });

  test("a funded stub speaks, films, keeps the video, and does so once", async () => {
    await insertAnsweredPage(3);
    const requests = stubHedra({ balance: 5, estimate: 0.5 });
    await t.mutation(api.verdicts.render, { ownerKey: OWNER });
    await runScheduled();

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

    await expect(t.mutation(api.verdicts.render, { ownerKey: OWNER })).rejects.toThrow(
      "This page has already had its one film.",
    );
  });

  test("two people are too few for a film", async () => {
    await insertAnsweredPage(2);
    const requests = stubHedra({ balance: 5, estimate: 0.5 });
    await expect(t.mutation(api.verdicts.render, { ownerKey: OWNER })).rejects.toThrow(
      "three real people",
    );
    expect(requests).toHaveLength(0);
  });
});
