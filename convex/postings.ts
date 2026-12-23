// Job postings, read from a link by Firecrawl or pasted as text. Only the title, the employer
// and the terms are stored, never the page or the pasted text.

import { DAY, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { Workpool, vOnCompleteArgs } from "@convex-dev/workpool";
import { ConvexError, v } from "convex/values";
import { parsePastedPosting, parsePosting } from "../shared/posting.ts";
import { components, internal } from "./_generated/api";
import { env, internalAction, internalMutation, mutation, query } from "./_generated/server";
import { enforceLimit } from "./limits.ts";

const CANNOT_READ = "We cannot read links right now. Paste the text instead.";
const SITE_REFUSES = "That site does not let us read the page. Paste the text instead.";
const PAGE_MISSING = "There is no page at that link any more. Check it, or paste the text instead.";
const NOT_OPENED = "We could not open that page. Check the link, or paste the text instead.";
const NO_JOB_FOUND = "We could not find a job on that page. Paste the text instead.";
const NOT_A_LINK = "Enter the full link to the posting, starting with https://.";
const NOT_PUBLIC = "That link is not a public page. Paste the text instead.";

const WEEK_IN_MS = 7 * DAY;
const RETRY_AFTER_MS = 10 * 60 * 1000;
const LONGEST_LINK = 2_000;
const LONGEST_PASTE = 100_000;

// Firecrawl's free plan has 1,000 credits a month and a page costs one: 31 days x 25 = 775,
// which leaves room for our own tests.
// Days start at 00:01 UTC, when limits.ts deletes all counters.
const firecrawlBudget = new RateLimiter(components.rateLimiter, {
  firecrawlPages: { kind: "fixed window", rate: 25, period: DAY, start: MINUTE },
});

const postingPool = new Workpool(components.postingPool, {
  maxParallelism: 2, // the free plan runs two pages at a time
  // Slow enough to outlast Firecrawl's limit of ten requests a minute.
  defaultRetryBehavior: { maxAttempts: 3, initialBackoffMs: 10_000, base: 2 },
  retryActionsByDefault: true,
});

const sourceValidator = v.union(v.literal("jsonld"), v.literal("markdown"), v.literal("pasted"));

const readResultValidator = v.union(
  v.object({ error: v.string() }),
  v.object({
    title: v.union(v.string(), v.null()),
    employer: v.union(v.string(), v.null()),
    terms: v.array(v.string()),
    source: sourceValidator,
  }),
);

const TRANSIENT_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

// The page's own fault, whatever the status says. Asking again would not help.
const SITE_FAULTS = new Set([
  "SCRAPE_ALL_ENGINES_FAILED",
  "SCRAPE_SITE_ERROR",
  "SCRAPE_SSL_ERROR",
  "SCRAPE_DNS_RESOLUTION_ERROR",
]);

type ScrapeAnswer = {
  success?: boolean;
  code?: string;
  data?: {
    rawHtml?: string | null;
    markdown?: string | null;
    metadata?: { statusCode?: number; url?: string };
  };
};

// Throws only when trying again can help. Everything final comes back as `error`.
export const read = internalAction({
  args: { url: v.string() },
  returns: readResultValidator,
  handler: async (_ctx, args) => {
    const response = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.FIRECRAWL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        url: args.url,
        formats: ["rawHtml", "markdown"],
        maxAge: WEEK_IN_MS,
        timeout: 30_000,
        parsers: [{ type: "pdf", maxPages: 1 }], // each PDF page costs a credit
      }),
    });
    const answer = (await response.json().catch(() => null)) as ScrapeAnswer | null;
    const outcome = `Firecrawl answered ${response.status} ${answer?.code ?? ""}`.trimEnd();
    if (answer?.code !== undefined && SITE_FAULTS.has(answer.code)) {
      console.error(outcome);
      return { error: NOT_OPENED };
    }
    if (TRANSIENT_STATUSES.has(response.status) || (response.ok && answer === null)) {
      throw new Error(outcome);
    }
    if (!response.ok || answer?.success === false) {
      console.error(outcome);
      return { error: response.status === 403 ? SITE_REFUSES : CANNOT_READ };
    }

    const data = answer?.data;
    const pageStatus = data?.metadata?.statusCode ?? 200;
    if (pageStatus === 404 || pageStatus === 410) return { error: PAGE_MISSING };
    if (pageStatus >= 400) return { error: SITE_REFUSES };
    const posting = parsePosting({ html: data?.rawHtml, markdown: data?.markdown, url: args.url });
    // A page that describes one job in its data is a job, wherever the link landed.
    if (posting.source !== "jsonld" && landedElsewhere(args.url, data?.metadata?.url)) {
      return { error: PAGE_MISSING };
    }
    return posting.terms.length === 0 ? { error: NO_JOB_FOUND } : posting;
  },
});

/** A closed job often redirects to the employer's list of jobs, where the job's number is gone. */
function landedElsewhere(asked: string, landed: string | undefined): boolean {
  const jobIds = asked.toLowerCase().match(/[0-9a-f]{8}-[0-9a-f-]{27}|\d{6,}/g) ?? [];
  const address = landed?.toLowerCase();
  return address !== undefined && jobIds.length > 0 && !jobIds.some((id) => address.includes(id));
}

/** Whether links can be read here. Without a key only pasted text works. */
export const enabled = query({
  args: {},
  returns: v.boolean(),
  handler: async () => Boolean(env.FIRECRAWL_API_KEY),
});

export const request = mutation({
  args: { guestKey: v.string(), url: v.string() },
  returns: v.object({ postingId: v.id("postings") }),
  handler: async (ctx, args) => {
    const { url, urlKey } = publicAddress(args.url);
    if (!env.FIRECRAWL_API_KEY) throw new ConvexError(CANNOT_READ);

    const latest = await ctx.db
      .query("postings")
      .withIndex("by_urlKey", (range) => range.eq("urlKey", urlKey))
      .order("desc")
      .first();
    if (latest !== null) {
      const age = Date.now() - (latest.fetchedAt ?? latest._creationTime);
      if (age < (latest.status === "ready" ? WEEK_IN_MS : RETRY_AFTER_MS)) {
        return { postingId: latest._id };
      }
    }

    try {
      await enforceLimit(ctx, "readPosting", args.guestKey);
      const budget = await firecrawlBudget.limit(ctx, "firecrawlPages");
      if (!budget.ok) throw new ConvexError(CANNOT_READ);
    } catch (refusal) {
      // An older reading is better than none, and the page says when it was read.
      const older = await ctx.db
        .query("postings")
        .withIndex("by_urlKey", (range) => range.eq("urlKey", urlKey))
        .order("desc")
        .filter((q) => q.eq(q.field("status"), "ready"))
        .first();
      if (older === null) throw refusal;
      return { postingId: older._id };
    }

    const postingId = await ctx.db.insert("postings", { urlKey, url, status: "reading", terms: [] });
    await postingPool.enqueueAction(
      ctx,
      internal.postings.read,
      { url },
      { onComplete: internal.postings.finish, context: { postingId } },
    );
    return { postingId };
  },
});

export const paste = mutation({
  args: { guestKey: v.string(), text: v.string() },
  returns: v.object({ postingId: v.id("postings") }),
  handler: async (ctx, args) => {
    if (args.text.length > LONGEST_PASTE) {
      throw new ConvexError("That text is too long. Paste only the job posting.");
    }
    await enforceLimit(ctx, "pastePosting", args.guestKey);

    const posting = parsePastedPosting(args.text);
    if (posting.terms.length === 0) {
      throw new ConvexError("We could not find what the job asks for. Paste the whole posting.");
    }
    const postingId = await ctx.db.insert("postings", {
      urlKey: "pasted", // never matches a link
      status: "ready",
      source: "pasted",
      title: posting.title ?? undefined,
      employer: posting.employer ?? undefined,
      terms: posting.terms,
      fetchedAt: Date.now(),
    });
    await ctx.scheduler.runAfter(DAY, internal.resumes.clearUnusedPosting, { postingId });
    return { postingId };
  },
});

export const get = query({
  args: { postingId: v.id("postings") },
  returns: v.union(
    v.null(),
    v.object({
      status: v.union(v.literal("reading"), v.literal("ready"), v.literal("failed")),
      title: v.union(v.string(), v.null()),
      employer: v.union(v.string(), v.null()),
      terms: v.array(v.string()),
      source: v.union(sourceValidator, v.null()),
      error: v.union(v.string(), v.null()),
      /** Null for a pasted posting. */
      url: v.union(v.string(), v.null()),
      fetchedAt: v.union(v.number(), v.null()),
    }),
  ),
  handler: async (ctx, args) => {
    const posting = await ctx.db.get("postings", args.postingId);
    if (posting === null) return null;
    return {
      status: posting.status,
      title: posting.title ?? null,
      employer: posting.employer ?? null,
      terms: posting.terms,
      source: posting.source ?? null,
      error: posting.error ?? null,
      url: posting.url ?? null,
      fetchedAt: posting.fetchedAt ?? null,
    };
  },
});

export const finish = internalMutation({
  args: vOnCompleteArgs(v.object({ postingId: v.id("postings") }), readResultValidator),
  returns: v.null(),
  handler: async (ctx, { context, result }) => {
    if ((await ctx.db.get("postings", context.postingId)) === null) return null;
    const posting = result.kind === "success" ? result.returnValue : { error: CANNOT_READ };
    if ("error" in posting) {
      await ctx.db.patch("postings", context.postingId, {
        status: "failed",
        error: posting.error,
        fetchedAt: Date.now(),
      });
      return null;
    }
    await ctx.db.patch("postings", context.postingId, {
      status: "ready",
      source: posting.source,
      title: posting.title ?? undefined,
      employer: posting.employer ?? undefined,
      terms: posting.terms,
      fetchedAt: Date.now(),
    });
    return null;
  },
});

const PRIVATE_SUFFIX = /\.(localhost|local|internal|intranet|lan|home|corp|arpa|test|example|invalid|onion)$/;
const TRACKING_PARAMETER = /^(utm_[^=]*|gclid|fbclid|msclkid|gh_src|lever-source)(=|$)/i;

// The address to read, and a key that is the same for every spelling of it.
function publicAddress(link: string): { url: string; urlKey: string } {
  const text = link.trim();
  if (text.length > LONGEST_LINK || !URL.canParse(text)) throw new ConvexError(NOT_A_LINK);
  const address = new URL(text);
  // A link with http is read over https.
  if (address.protocol !== "https:" && address.protocol !== "http:") throw new ConvexError(NOT_A_LINK);
  if (address.username !== "" || address.password !== "") {
    throw new ConvexError("That link contains a password. Use the public link to the posting.");
  }

  // The URL parser has already turned every spelling of an IPv4 address into dotted digits.
  const host = address.hostname.replace(/\.$/, "");
  const isAddressOnly = host.startsWith("[") || /^[\d.]+$/.test(host);
  if (address.port !== "" || isAddressOnly || !host.includes(".") || PRIVATE_SUFFIX.test(host)) {
    throw new ConvexError(NOT_PUBLIC);
  }
  // Firecrawl refuses LinkedIn, so asking would only make the visitor wait.
  if (/(^|\.)(linkedin\.com|lnkd\.in)$/.test(host)) {
    throw new ConvexError("LinkedIn does not let us read its pages. Paste the text instead.");
  }

  const parameters = address.search
    .slice(1)
    .split("&")
    .filter((parameter) => parameter !== "" && !TRACKING_PARAMETER.test(parameter));
  // Some job boards keep the job in a route after the "#"; any other fragment is a scroll position.
  const route = /^#!?\//.test(address.hash) ? address.hash : "";
  const withQuery = (path: string, query: string[]): string =>
    `https://${host}${path}${query.length === 0 ? "" : `?${query.join("&")}`}${route}`;
  return {
    url: withQuery(address.pathname, parameters),
    urlKey: withQuery(address.pathname.replace(/\/+$/, ""), parameters.toSorted()),
  };
}
