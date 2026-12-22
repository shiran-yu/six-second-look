import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { httpAction } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";

// convex.config.ts mounts these routes under /api.
const http = httpRouter();

const baseHeaders = {
  "Access-Control-Allow-Origin": "*",
  "X-Content-Type-Options": "nosniff",
  // Opened on its own, an SVG page is a document: it may style itself and nothing else.
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; sandbox",
};

function refusal(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: {
      ...baseHeaders,
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}

async function image(
  ctx: ActionCtx,
  storageId: Id<"_storage">,
  cacheControl: string,
): Promise<Response> {
  const blob = await ctx.storage.get(storageId);
  if (blob === null) return refusal(404, "This page is no longer available.");
  return new Response(blob, {
    headers: { ...baseHeaders, "Cache-Control": cacheControl, "Content-Type": blob.type },
  });
}

http.route({
  path: "/glimpse",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const ticket = new URL(request.url).searchParams.get("ticket") ?? "";
    const page = await ctx.runMutation(internal.looks.open, { ticket });
    if (page === null) return refusal(410, "This look is over.");
    return await image(ctx, page.storageId, "no-store");
  }),
});

http.route({
  path: "/page",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const parameters = new URL(request.url).searchParams;
    for (const by of ["owner", "demo", "ticket"] as const) {
      const key = parameters.get(by);
      if (key === null) continue;
      const storageId = await ctx.runQuery(internal.resumes.pageImage, { by, key });
      if (storageId === null) break;
      return await image(ctx, storageId, by === "owner" ? "no-store" : "public, max-age=300");
    }
    return refusal(404, "This page is no longer available.");
  }),
});

export default http;
