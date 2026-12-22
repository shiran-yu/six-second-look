import { httpRouter } from "convex/server";
import { ConvexError } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { httpAction } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";
import { enforceLimit } from "./limits.ts";
import {
  checkImageBytes,
  checkImageType,
  IMAGE_TOO_LARGE,
  MOST_IMAGE_BYTES,
} from "./resumes.ts";
import { checkAudioType, MOST_NOTE_BYTES, NOTE_TOO_LONG } from "./speech.ts";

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
    for (const by of ["demo", "ticket"] as const) {
      const key = parameters.get(by);
      if (key === null) continue;
      const storageId = await ctx.runQuery(internal.resumes.pageImage, { by, key });
      if (storageId === null) break;
      return await image(ctx, storageId, "public, max-age=300");
    }
    return refusal(404, "This page is no longer available.");
  }),
});

function json(status: number, body: object): Response {
  return Response.json(body, { status, headers: { ...baseHeaders, "Cache-Control": "no-store" } });
}

// The request body as a file, or a sentence for the visitor when it is empty or too large.
async function bodyOf(request: Request, mostBytes: number, tooLarge: string): Promise<Blob> {
  if (Number(request.headers.get("Content-Length") ?? 0) > mostBytes) {
    throw new ConvexError(tooLarge);
  }
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > mostBytes) throw new ConvexError(tooLarge);
  if (bytes.byteLength === 0) throw new ConvexError("The upload was empty. Try again.");
  return new Blob([bytes], { type: typeOf(request) });
}

function typeOf(request: Request): string {
  return request.headers.get("Content-Type") ?? "";
}

function acceptUpload(
  path: string,
  receive: (ctx: ActionCtx, request: Request, parameters: URLSearchParams) => Promise<object>,
): void {
  http.route({
    path,
    method: "POST",
    handler: httpAction(async (ctx, request) => {
      try {
        return json(200, await receive(ctx, request, new URL(request.url).searchParams));
      } catch (error) {
        if (error instanceof ConvexError) return json(400, { error: String(error.data) });
        throw error;
      }
    }),
  });
  // The dev server is another origin, so browsers ask first.
  http.route({
    path,
    method: "OPTIONS",
    handler: httpAction(async () => {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
        },
      });
    }),
  });
}

acceptUpload("/upload", async (ctx, request, parameters) => {
  checkImageType(typeOf(request));
  await enforceLimit(ctx, "uploadPage", parameters.get("guestKey") ?? "");
  const page = await bodyOf(request, MOST_IMAGE_BYTES, IMAGE_TOO_LARGE);
  checkImageBytes(new Uint8Array(await page.arrayBuffer()));
  return { storageId: await ctx.storage.store(page) };
});

// AssemblyAI may use recordings to improve its service, so nothing is read before the person agrees.
acceptUpload("/voice", async (ctx, request, parameters) => {
  if (parameters.get("agreed") !== "yes") {
    throw new ConvexError("Agree to send your recording to AssemblyAI, or type what you remember.");
  }
  const ticket = parameters.get("ticket") ?? "";
  checkAudioType(typeOf(request));
  await ctx.runMutation(internal.speech.admit, { ticket });
  const storageId = await ctx.storage.store(await bodyOf(request, MOST_NOTE_BYTES, NOTE_TOO_LONG));
  try {
    await ctx.runMutation(internal.speech.transcribe, { ticket, storageId });
  } catch (error) {
    await ctx.storage.delete(storageId);
    throw error;
  }
  return {};
});

export default http;
