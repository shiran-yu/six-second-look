import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";

/** What the owner's page and a demo page show. The two queries return the same shape. */
export type Results = NonNullable<FunctionReturnType<typeof api.results.forOwner>>;
export type TermResult = Results["terms"][number];
export type AnswerRow = Results["answers"][number];
