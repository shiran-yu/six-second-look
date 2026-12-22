/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as crons from "../crons.js";
import type * as demo_pages from "../demo/pages.js";
import type * as demo_types from "../demo/types.js";
import type * as http from "../http.js";
import type * as limits from "../limits.js";
import type * as looks from "../looks.js";
import type * as postings from "../postings.js";
import type * as results from "../results.js";
import type * as resumes from "../resumes.js";
import type * as seed from "../seed.js";
import type * as speech from "../speech.js";
import type * as verdicts from "../verdicts.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  crons: typeof crons;
  "demo/pages": typeof demo_pages;
  "demo/types": typeof demo_types;
  http: typeof http;
  limits: typeof limits;
  looks: typeof looks;
  postings: typeof postings;
  results: typeof results;
  resumes: typeof resumes;
  seed: typeof seed;
  speech: typeof speech;
  verdicts: typeof verdicts;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  aggregate: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"aggregate">;
  postingPool: import("@convex-dev/workpool/_generated/component.js").ComponentApi<"postingPool">;
};
