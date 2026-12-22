// Job postings, read from a link by Firecrawl or pasted as text. Only the title, the employer
// and the terms are stored, never the page or the pasted text.

import { DAY, RateLimiter } from "@convex-dev/rate-limiter";
import { Workpool, vOnCompleteArgs } from "@convex-dev/workpool";
import { ConvexError, v } from "convex/values";
import { parsePastedPosting, parsePosting } from "../shared/posting.ts";
import { components, internal } from "./_generated/api";
import { env, internalAction, internalMutation, mutation, query } from "./_generated/server";
import { enforceLimit } from "./limits.ts";

const CANNOT_READ = "We cannot read links right now. Paste the text instead.";
const SITE_REFUSES = "That site does not let us read the page. Paste the text instead.";
const PAGE_MISSING = "There is no page at that link any more. Check it, or paste the text instead.";
const NO_JOB_FOUND = "We could not find a job on that page. Paste the text instead.";
const NOT_A_LINK = "Enter the full link to the posting, starting with https://.";
const NOT_PUBLIC = "That link is not a public page. Paste the text instead.";

const WEEK_IN_MS = 7 * DAY;
const RETRY_AFTER_MS = 10 * 60 * 1000;
const LONGEST_LINK = 2_000;
const LONGEST_PASTE = 100_000;

// Firecrawl's free plan has 1,000 credits a month and a page costs one: 31 days x 30 = 930.
// Days start at midnight UTC, because limits.ts deletes all counters just after it.
const firecrawlBudget = new RateLimiter(components.rateLimiter, {
  firecrawlPages: { kind: "fixed window", rate: 30, period: DAY, start: 0 },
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

type ScrapeAnswer = {
  data?: {
    rawHtml?: string | null;
    markdown?: string | null;
    metadata?: { statusCode?: number };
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
    if (TRANSIENT_STATUSES.has(response.status)) {
      throw new Error(`Firecrawl answered ${response.status}`);
    }
    if (!response.ok) {
      console.error(`Firecrawl answered ${response.status}`);
      return { error: response.status === 403 ? SITE_REFUSES : CANNOT_READ };
    }

    const { data } = (await response.json()) as ScrapeAnswer;
    const pageStatus = data?.metadata?.statusCode ?? 200;
    if (pageStatus === 404 || pageStatus === 410) return { error: PAGE_MISSING };
    if (pageStatus >= 400) return { error: SITE_REFUSES };
    const posting = parsePosting({ html: data?.rawHtml, markdown: data?.markdown, url: args.url });
    return posting.terms.length === 0 ? { error: NO_JOB_FOUND } : posting;
  },
});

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

    await enforceLimit(ctx, "readPosting", args.guestKey);
    const budget = await firecrawlBudget.limit(ctx, "firecrawlPages");
    if (!budget.ok) throw new ConvexError(CANNOT_READ);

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
      url: v.union(v.string(), v.null()),
      terms: v.array(v.string()),
      source: v.union(sourceValidator, v.null()),
      error: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, args) => {
    const posting = await ctx.db.get("postings", args.postingId);
    if (posting === null) return null;
    return {
      status: posting.status,
      title: posting.title ?? null,
      employer: posting.employer ?? null,
      url: posting.url ?? null,
      terms: posting.terms,
      source: posting.source ?? null,
      error: posting.error ?? null,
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
  if (address.protocol !== "https:") throw new ConvexError(NOT_A_LINK);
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
