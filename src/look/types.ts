import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";

export type QuestionSet = NonNullable<FunctionReturnType<typeof api.looks.questions>>;
export type Reveal = NonNullable<FunctionReturnType<typeof api.looks.reveal>>;
