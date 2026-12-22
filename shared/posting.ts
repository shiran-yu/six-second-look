// Reads a job posting into a title, an employer and the terms it asks for.
// The input comes from the open web or a paste box: every length is capped, markup is
// stripped, and every regular expression here runs in time proportional to its input.

import { candidateTerms, matchTerms } from "./terms.ts";
import type { CandidateTerm } from "./terms.ts";

export type PostingSource = "jsonld" | "markdown" | "pasted";

export type ParsedPosting = {
  title: string | null;
  employer: string | null;
  terms: string[]; // what the posting asks for, most specific first, at most 24
  source: PostingSource;
};

const MAX_HTML_LENGTH = 1_500_000;
const MAX_TEXT_LENGTH = 200_000;
const MAX_JSON_LENGTH = 300_000;
const MAX_SCRIPT_TAGS = 400;
const MAX_JSON_NODES = 5_000;
const MAX_LIST_ITEMS = 200;
const MAX_TITLE_LENGTH = 120;
const MAX_EMPLOYER_LENGTH = 80;
const MAX_TERMS = 24;

type PostingLine = { text: string; heading: boolean };

const BLOCK_TAGS = new Set([
  "p", "div", "br", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "table", "section",
  "article", "header", "footer", "hr", "dt", "dd", "blockquote",
]);

const NAMED_ENTITIES = new Map<string, string>([
  ["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", '"'], ["apos", "'"], ["nbsp", " "], ["ndash", "-"],
  ["mdash", " - "], ["rsquo", "'"], ["lsquo", "'"], ["ldquo", '"'], ["rdquo", '"'], ["bull", "\n"],
  ["middot", "\n"], ["hellip", "..."], ["eacute", "é"], ["trade", ""], ["reg", ""], ["copy", ""],
]);

const UNWANTED_CHARACTERS =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;

// Removes tags in one pass. Text inside script and style elements goes with them.
function withoutTags(html: string): string {
  let text = "";
  let index = 0;
  while (index < html.length) {
    const open = html.indexOf("<", index);
    if (open < 0) {
      text += html.slice(index);
      break;
    }
    text += html.slice(index, open);
    const close = html.indexOf(">", open + 1);
    if (close < 0) {
      // No tag can close after this point, so the rest is text with stray brackets.
      text += html.slice(open).replaceAll("<", " ");
      break;
    }
    const name = /^\/?([a-z][a-z0-9]{0,15})/i.exec(html.slice(open + 1, open + 18))?.[1]?.toLowerCase();
    const closesItself = html.charAt(open + 1) === "/";
    if ((name === "script" || name === "style") && !closesItself) {
      const end = new RegExp(`</${name}`, "gi");
      end.lastIndex = close + 1;
      const match = end.exec(html);
      if (match === null) break;
      index = match.index;
      continue;
    }
    text += name !== undefined && BLOCK_TAGS.has(name) ? "\n" : " ";
    index = close + 1;
  }
  return text;
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,10});/gi, (whole, body: string) => {
    if (!body.startsWith("#")) return NAMED_ENTITIES.get(body.toLowerCase()) ?? whole;
    const isHex = body.charAt(1) === "x" || body.charAt(1) === "X";
    const code = isHex ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
    const valid = code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff);
    return valid ? String.fromCodePoint(code) : "";
  });
}

function tidyText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(UNWANTED_CHARACTERS, "")
    .replace(/[ \t\r]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Markup to plain text. Job boards often escape the description twice, so this runs twice.
function plainText(markup: string): string {
  let text = markup.slice(0, MAX_HTML_LENGTH);
  for (let round = 0; round < 2 && /[<&]/.test(text); round++) {
    text = decodeEntities(withoutTags(text));
  }
  return tidyText(text.slice(0, MAX_TEXT_LENGTH));
}

// One line of plain text with no brackets left, or "" when nothing readable remains.
function tidyLine(text: string, maxLength: number): string {
  const line = plainText(text)
    .replace(/[<>\n]/g, " ")
    .replace(/ {2,}/g, " ")
    .trim()
    .slice(0, maxLength)
    .trim();
  return /[\p{L}\p{N}]/u.test(line) ? line : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The contents of every JSON-LD script element.
function jsonLdBlocks(html: string): string[] {
  const blocks: string[] = [];
  const opening = /<script\b[^>]{0,500}>/gi;
  const closing = /<\/script/gi;
  for (let seen = 0; seen < MAX_SCRIPT_TAGS; seen++) {
    const open = opening.exec(html);
    if (open === null) break;
    const start = open.index + open[0].length;
    closing.lastIndex = start;
    const close = closing.exec(html);
    if (close === null) break;
    if (/ld\+json/i.test(open[0])) blocks.push(html.slice(start, Math.min(close.index, start + MAX_JSON_LENGTH)));
    opening.lastIndex = close.index;
  }
  return blocks;
}

// JSON.parse, then one repair for the usual damage: raw line breaks inside strings,
// trailing commas, and comment or CDATA wrappers.
function parseLoosely(source: string): unknown {
  const unwrapped = source
    .replace(/^\s{0,200}(?:<!--|\/\/\s{0,5}<!\[CDATA\[|<!\[CDATA\[)/, "")
    .replace(/(?:-->|\/\/\s{0,5}\]\]>|\]\]>)\s{0,200}$/, "");
  try {
    return JSON.parse(unwrapped);
  } catch {
    const repaired = unwrapped.replace(/[\u0000-\u001f]+/g, " ").replace(/,\s*([}\]])/g, "$1");
    try {
      return JSON.parse(repaired);
    } catch {
      return undefined;
    }
  }
}

function isJobPostingType(type: unknown): boolean {
  const names = Array.isArray(type) ? type.slice(0, 10) : [type];
  return names.some((name) => typeof name === "string" && /(^|\/)JobPosting$/.test(name));
}

// JobPosting nodes at the top level, inside arrays, and inside @graph and list wrappers.
function jobPostingsIn(root: unknown): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = [];
  const queue: unknown[] = [root];
  for (let index = 0; index < queue.length && index < MAX_JSON_NODES; index++) {
    const node = queue[index];
    if (Array.isArray(node)) {
      queue.push(...node.slice(0, MAX_LIST_ITEMS));
    } else if (isRecord(node)) {
      if (isJobPostingType(node["@type"])) found.push(node);
      else queue.push(node["@graph"], node["mainEntity"], node["itemListElement"], node["item"]);
    }
  }
  return found;
}

// Text from a schema.org value: a string, a list, or an object with a name or a description.
function textOf(value: unknown, depth = 0): string {
  if (typeof value === "string") return plainText(value);
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (depth >= 3) return "";
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_LIST_ITEMS)
      .map((item) => textOf(item, depth + 1))
      .filter((text) => text !== "")
      .join("\n");
  }
  if (isRecord(value)) {
    return [value["name"], value["description"], value["credentialCategory"]]
      .map((item) => textOf(item, depth + 1))
      .filter((text) => text !== "")
      .join("\n");
  }
  return "";
}

function nameOf(value: unknown): string {
  if (isRecord(value)) return typeof value["name"] === "string" ? value["name"] : "";
  return typeof value === "string" ? value : "";
}

function sameAddress(one: string, other: string): boolean {
  const bare = (address: string): string =>
    address
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\/(www\.)?/, "")
      .replace(/[?#].*$/, "")
      .replace(/\/+$/, "");
  return bare(one) !== "" && bare(one) === bare(other);
}

const ASKS =
  /\b(requirements?|required|qualifications?|skills|experience|knowledge|what you(?:'ll| will)? (?:need|bring|have)|what we need|looking for|ideal candidate|who you are|about you|you (?:have|should have|must have|bring)|you(?:'ll| will) (?:need|have|bring)|must[- ]haves?|nice[- ]to[- ]haves?|essential|desirable|preferred|responsibilit(?:y|ies)|duties|what you(?:'ll| will) do|the role|person specification|criteria|your profile|competenc(?:y|ies)|key tasks)\b/;

const DOES_NOT_ASK =
  /\b(about us|about the company|who we are|our story|our mission|benefits|perks|rewards|what we offer|we offer|what you(?:'ll| will)? get|in return|compensation|salary|pay|equal opportunit(?:y|ies)|diversity|how to apply|apply now|our values|why join|why work|location|contact|privacy|cookies?|similar jobs|related jobs|share this)\b/;

function looksLikeHeading(line: string): boolean {
  if (line.length > 60 || /^[-*\u2022\d]/.test(line) || /[.!?]$/.test(line)) return false;
  const words = line.split(" ").length;
  return line.endsWith(":") ? words <= 8 : words <= 5;
}

function plainLines(text: string): PostingLine[] {
  return text.split("\n").map((line) => ({ text: line, heading: looksLikeHeading(line) }));
}

// Markdown to lines of plain text, keeping track of which lines were headings.
function markdownLines(markdown: string): PostingLine[] {
  return markdown.split("\n").map((raw) => {
    const marked = /^\s{0,3}#{1,6}\s/.test(raw) || /^\s{0,3}(\*\*|__)[^*_]{1,80}(\*\*|__):?\s{0,5}$/.test(raw);
    const text = raw
      .replace(/!\[[^\]]{0,300}\]\([^)]{0,1000}\)/g, " ")
      .replace(/\[([^\]]{0,300})\]\([^)]{0,1000}\)/g, "$1")
      .replace(/^\s{0,10}(?:#{1,6}|>{1,5}|[-*+]|\d{1,3}[.)])\s+/, "")
      .replace(/[*`~]+|__/g, "")
      .trim();
    return { text, heading: marked || looksLikeHeading(text) };
  });
}

// Lines under a heading such as "Requirements" are what the posting asks for; the rest is context.
function splitByHeading(lines: readonly PostingLine[]): { asked: string; rest: string } {
  const asked: string[] = [];
  const rest: string[] = [];
  let asking = false;
  for (const line of lines) {
    if (line.heading) {
      const lower = line.text.toLowerCase();
      if (ASKS.test(lower)) asking = true;
      else if (DOES_NOT_ASK.test(lower)) asking = false;
    }
    (asking ? asked : rest).push(line.text);
  }
  return { asked: asked.join("\n"), rest: rest.join("\n") };
}

function specificity(term: CandidateTerm): number {
  if (term.category === "certificate") return 6;
  if (term.category === "skill") {
    if (term.generic) return 1;
    return term.label.includes(" ") ? 5 : 4;
  }
  if (term.category === "name") return 4;
  if (term.category === "degree" || term.category === "language") return 3;
  return 2;
}

// Terms from the asked text rank above terms from the rest, then by how specific they are.
// The employer's name and the job named in the title are not requirements.
function requirementTerms(
  asked: string,
  rest: string,
  title: string | null,
  employer: string | null,
): string[] {
  const askedText = tidyText(asked);
  const candidates = candidateTerms(`${askedText}\n\n${tidyText(rest)}`, "posting").filter(
    (term) => term.category !== "organisation",
  );
  const labels = candidates.map((term) => term.label);
  const inTitle = new Set(matchTerms(labels, title ?? ""));
  const inEmployer = new Set(matchTerms(labels, employer ?? ""));
  const isAsked = (term: CandidateTerm): boolean => term.offset < askedText.length;
  // Outside the requirements, one lower-case word is usually just a word:
  // "we are recruiting" does not ask for recruiting.
  const isJustAWord = (term: CandidateTerm): boolean =>
    askedText !== "" && !isAsked(term) && !term.label.includes(" ") && !/^\p{Lu}/u.test(term.label);
  return candidates
    .filter((term) => !inEmployer.has(term.label) && !(term.category === "title" && inTitle.has(term.label)))
    .filter((term) => !isJustAWord(term))
    .map((term) => ({
      label: term.label,
      offset: term.offset,
      rank: specificity(term) + (isAsked(term) ? 10 : 0),
    }))
    .sort((a, b) => b.rank - a.rank || a.offset - b.offset)
    .slice(0, MAX_TERMS)
    .map((term) => term.label);
}

function fromJsonLd(html: string, url: string | null): ParsedPosting | null {
  const postings = jsonLdBlocks(html).flatMap((block) => jobPostingsIn(parseLoosely(block)));
  const first = postings[0];
  if (first === undefined) return null;
  const node =
    url === null ? first : (postings.find((posting) => sameAddress(nameOf(posting["url"]), url)) ?? first);
  const title = tidyLine(nameOf(node["title"]) || nameOf(node["name"]), MAX_TITLE_LENGTH) || null;
  const employer = tidyLine(nameOf(node["hiringOrganization"]), MAX_EMPLOYER_LENGTH) || null;
  const stated = [
    node["skills"],
    node["qualifications"],
    node["experienceRequirements"],
    node["educationRequirements"],
    node["responsibilities"],
  ]
    .map((value) => textOf(value))
    .join("\n");
  const description = splitByHeading(plainLines(textOf(node["description"])));
  return {
    title,
    employer,
    terms: requirementTerms(`${stated}\n${description.asked}`, description.rest, title, employer),
    source: "jsonld",
  };
}

const LABELLED_LINE =
  /^(job title|position|role|title|company|employer|organi[sz]ation)\s{0,3}[:\u2013-]\s{0,3}(\S.{0,150})$/i;

// The title and the employer, from labelled lines, the first heading, and "Title at Employer".
function headOf(lines: readonly PostingLine[], firstHeading: string | null): {
  title: string | null;
  employer: string | null;
} {
  let title: string | null = null;
  let employer: string | null = null;
  for (const line of lines.slice(0, 80)) {
    const labelled = LABELLED_LINE.exec(line.text);
    if (labelled !== null) {
      const isEmployer = /^(company|employer|organi)/i.test(labelled[1] ?? "");
      if (isEmployer) employer ??= labelled[2] ?? null;
      else title ??= labelled[2] ?? null;
      continue;
    }
    const about = /^[Aa]bout\s+(\p{Lu}.{1,40})$/u.exec(line.text.replace(/:$/, ""));
    if (line.heading && about !== null && !/^(us|you|the|this|our|your)\b/i.test(about[1] ?? "")) {
      employer ??= about[1] ?? null;
    }
  }
  const opening = lines.find((line) => line.text !== "");
  if (title === null && firstHeading !== null) title = firstHeading;
  if (title === null && opening !== undefined && opening.text.length <= 90 && !/[.!?]$/.test(opening.text)) {
    title = opening.text;
  }
  const placed = title === null ? null : /^(.{2,80}?)\s+at\s+(\p{Lu}.{1,60})$/u.exec(title);
  if (placed !== null) {
    title = placed[1] ?? title;
    employer ??= placed[2] ?? null;
  }
  return {
    title: title === null ? null : tidyLine(title, MAX_TITLE_LENGTH) || null,
    employer: employer === null ? null : tidyLine(employer, MAX_EMPLOYER_LENGTH) || null,
  };
}

function fromLines(
  lines: readonly PostingLine[],
  firstHeading: string | null,
  source: PostingSource,
): ParsedPosting {
  const { title, employer } = headOf(lines, firstHeading);
  const { asked, rest } = splitByHeading(lines);
  return { title, employer, terms: requirementTerms(asked, rest, title, employer), source };
}

// Reads a fetched posting. A schema.org JobPosting in the page's JSON-LD is preferred, since the
// site wrote it for machines; otherwise the markdown is read by rule. `terms` is empty when
// nothing could be read.
export function parsePosting(input: {
  html?: string | null;
  markdown?: string | null;
  url?: string | null;
}): ParsedPosting {
  const html = (input.html ?? "").slice(0, MAX_HTML_LENGTH);
  const structured = html === "" ? null : fromJsonLd(html, input.url ?? null);
  if (structured !== null && structured.terms.length > 0) return structured;

  const markdown = (input.markdown ?? "").slice(0, MAX_TEXT_LENGTH);
  const topHeading = /^[ \t]{0,3}#[ \t]{1,5}(\S.{0,200})$/m.exec(markdown)?.[1] ?? null;
  const lines = markdown.trim() === "" ? plainLines(plainText(html)) : markdownLines(tidyText(markdown));
  const byRule = fromLines(lines, topHeading, "markdown");
  if (structured === null) return byRule;
  return {
    ...byRule,
    title: structured.title ?? byRule.title,
    employer: structured.employer ?? byRule.employer,
  };
}

// Reads a posting the person pasted as plain text.
export function parsePastedPosting(text: string): ParsedPosting {
  return fromLines(plainLines(tidyText(text.slice(0, MAX_TEXT_LENGTH))), null, "pasted");
}
