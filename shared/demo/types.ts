import type { Infer } from "convex/values";
import type { boxValidator, callValidator } from "../../convex/schema.ts";
import type { TermKind } from "../score.ts";

export type DemoPage = {
  slug: string;
  title: string;
  fingerprint: string; // changes when anything else in the page does
  width: number;
  height: number;
  svg: string;
  blurDataUrl: string;
  roleOptions: string[];
  roleAnswer: number;
  posting: { title: string; employer: string; terms: string[] };
  missingTerms: string[];
  terms: {
    label: string;
    kind: TermKind;
    asked: boolean;
    box?: Infer<typeof boxValidator>;
  }[];
  samples: {
    roleChoice: number;
    remembered?: string; // matched against the terms, never stored
    tapped: number[]; // indexes into terms
    glance: { x: number; y: number };
    call: Infer<typeof callValidator>;
  }[];
};
