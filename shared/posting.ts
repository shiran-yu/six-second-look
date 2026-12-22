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

type PostingLine = {
  text: string;
  heading: boolean;
  marked: boolean; // a heading because the page marks it as one
};

// Private-use character put before a heading while markup becomes plain text.
const HEADING_MARK = "\ue000";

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
    if (name !== undefined && !closesItself) {
      if (/^h[1-6]$/.test(name)) text += HEADING_MARK;
      if (name === "li") text += "\u2022 ";
    }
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
  return tidyText(text.slice(0, MAX_TEXT_LENGTH).replace(/\ue000\s+/g, HEADING_MARK));
}

// One line of plain text with no brackets left, or "" when nothing readable remains.
function tidyLine(text: string, maxLength: number): string {
  const line = plainText(text)
    .replace(/[<>\n\u2022\ue000]/g, " ")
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
  /\b(requirements?|required(?! field)|qualifications?|skills|experience|knowledge|what you(?:'ll| will)? (?:need|bring|have)|what we(?:'d| would|'re| are)? (?:need|require|value|want|expect|love|look|looking)|looking for|ideal candidate|who you are|about you|you (?:have|should have|must have|bring|also have)|you(?:'ll| will) (?:need|have|bring)|must[- ]haves?|nice[- ]to[- ]haves?|essential|desirable|preferred(?! (?:first|last|name))|responsibilit(?:y|ies)|duties|what (?:will )?you(?:'ll| will)? (?:be )?(?:do|doing|spend your time)|the role|person specification|criteria|your profile|competenc(?:y|ies)|key tasks)\b/;

const DOES_NOT_ASK =
  /\b(about us|about the company|who we are|our (?:story|mission|values|culture|commitment)|benefits|perks|rewards|what we offer|we offer|what you(?:'ll| will)? get|what's in it for you|in return|compensation|salary|pay|equal (?:employment )?opportunit(?:y|ies)|diversity|how to apply|apply (?:now|today|here)|why (?:join|work|you'll love)|life at|location|contact|privacy|cookies?|share this|(?:other|legal) notices?|disclosure|sponsorship|employer details|support(?:ing)? (?:documents|links)|referral)\b/;

// "Salary: 30,000" is one fact, not the start of a section to leave out.
const ONE_FACT =
  /^(?:job )?(?:locations?|salary|pay|contact|contract|hours|working pattern|closing date|reference)(?: (?:type|details|number))?(?::|$)/;

const ABOUT_THE_JOB = /\b(?:job (?:description|summary|details|overview)|overview|summary|about the (?:job|team|position))\b/;

// The application form and the list of other jobs come after the posting.
const POSTING_ENDS =
  /^(?:apply for this (?:job|role|position)|submit (?:your |an )?application|create (?:a |an )?(?:job )?alerts?|voluntary self-identification|(?:similar|related|recommended|more|other) (?:jobs|roles|vacancies))\b/;

// Paragraphs that every posting of an employer repeats.
const LEGAL_TEXT =
  /\b(?:equal (?:employment )?opportunit(?:y|ies)|reasonable (?:accommodation|adjustment)s?|regardless of (?:race|age|gender|sex|background|colou?r)|protected veterans?|rehabilitation of offenders|recruit(?:ing|ment) scams?|(?:use|accept|analytics|our) cookies|privacy (?:notice|policy))\b/;

const MAX_HEADING_LENGTH = 120;

function lowerCase(line: string): string {
  return line.toLowerCase().replace(/[\u2018\u2019]/g, "'");
}

function looksLikeHeading(line: string): boolean {
  if (line.length > 80 || /^[-*\u2022\d]/.test(line) || /[.!]$/.test(line)) return false;
  const words = line.split(" ").length;
  if (line.endsWith(":")) return words <= 14;
  const opensASection = /^(?:benefits|perks|compensation|what|why|how|about)\b/i.test(line);
  return words <= (opensASection || line.endsWith("?") ? 8 : 5);
}

function plainLines(text: string): PostingLine[] {
  return text.split("\n").map((line) => {
    const marked = line.startsWith(HEADING_MARK) && line.length <= MAX_HEADING_LENGTH;
    const bare = line.replaceAll(HEADING_MARK, "");
    return {
      text: bare.replace(/^\u2022\s*/, ""),
      heading: marked || looksLikeHeading(bare),
      marked,
    };
  });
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
    const isListItem = /^\s{0,10}(?:[-*+]|\d{1,3}[.)])\s/.test(raw);
    return { text, heading: marked || (!isListItem && looksLikeHeading(text)), marked };
  });
}

type Sections = {
  asked: string; // under a heading such as "Requirements"
  rest: string; // context
  unrelated: string; // benefits, the employer, how to apply
};

function splitByHeading(lines: readonly PostingLine[]): Sections {
  const parts = { asked: [] as string[], rest: [] as string[], unrelated: [] as string[] };
  let current: keyof Sections = "rest";
  for (const line of lines) {
    const lower = lowerCase(line.text);
    if (line.heading) {
      if (parts.asked.length > 0 && POSTING_ENDS.test(lower)) break;
      if (ONE_FACT.test(lower)) current = "rest";
      else if (ASKS.test(lower)) current = "asked";
      else if (DOES_NOT_ASK.test(lower)) current = "unrelated";
      else if (ABOUT_THE_JOB.test(lower)) current = "rest";
    }
    if (!LEGAL_TEXT.test(lower)) parts[current].push(line.text);
  }
  return {
    asked: parts.asked.join("\n"),
    rest: parts.rest.join("\n"),
    unrelated: parts.unrelated.join("\n"),
  };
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
// The employer's name and the job named in the title are not requirements. Unrelated text is read
// only when the posting would otherwise ask for nothing.
function requirementTerms(sections: Sections, title: string | null, employer: string | null): string[] {
  const terms = termsAskedIn(sections.asked, sections.rest, title, employer);
  return terms.length > 0 ? terms : termsAskedIn("", sections.unrelated, title, employer);
}

function termsAskedIn(
  asked: string,
  rest: string,
  title: string | null,
  employer: string | null,
): string[] {
  const askedText = tidyText(asked);
  const candidates = candidateTerms(`${askedText}\n\n${tidyText(rest)}`, "posting").filter(
    // A job in lower case is a colleague: "you will work with a designer".
    (term) => term.category !== "organisation" && !(term.category === "title" && /^\p{Ll}/u.test(term.label)),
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
  const sections = { ...description, asked: `${stated}\n${description.asked}` };
  return {
    title,
    employer,
    terms: requirementTerms(sections, title, employer),
    source: "jsonld",
  };
}

const LABELLED_LINE =
  /^(job title|position|role|title|company|employer|organi[sz]ation)\s{0,3}[:\u2013-]\s{0,3}(\S.{0,150})$/i;

// "Employer name" on one line, the name on the next.
const EMPLOYER_LABEL = /^(?:employer(?: name)?|(?:company|organi[sz]ation) name|hiring organi[sz]ation):?$/i;

// "12 December by Acme", "Posted today by Acme"
const POSTED_BY = /^(?:(?:Posted|Today|Yesterday|\d{1,2})\b.{0,30} )?by (\p{Lu}.{1,60})$/u;

// "What you'll do at Acme:", "Life at Acme"
const HEADING_WITH_EMPLOYER =
  /^(?:life|careers|jobs|your role|what you['\u2019]ll (?:do|be doing)) at (\p{Lu}[^:?]{1,40}?):?$/iu;

const NOT_A_TITLE =
  /^(?:(?:full )?job (?:advert|ad|description|posting|details|summary)|vacancy(?: details)?|careers?|jobs?|menu|search|sign in|log in|session expired|(?:back|skip) to .*|apply.*|cookies.*|about .*)$/i;

const BEFORE_A_TITLE = /^(?:job application for|apply for|vacancy:|now hiring:?|we['\u2019]re hiring:?)\s+/i;

function couldBeTitle(text: string): boolean {
  return text !== "" && text.length <= 90 && !/[.!?]$/.test(text) && !NOT_A_TITLE.test(text);
}

function namesAJob(text: string): boolean {
  if (!couldBeTitle(text) || /[:@]/.test(text)) return false;
  return candidateTerms(text, "posting").some((term) => term.category === "title" && /^\p{Lu}/u.test(term.label));
}

// The line that holds the title: the top heading, a heading that names a job, a line near the
// top that names one, or else the first line.
function titleLine(lines: readonly PostingLine[], firstHeading: string | null): string | null {
  if (firstHeading !== null && !NOT_A_TITLE.test(firstHeading)) return firstHeading;
  const top = lines.slice(0, 80);
  const marked = top.find((line) => line.marked && namesAJob(line.text));
  if (marked !== undefined) return marked.text;
  const opening = lines.find((line) => line.text !== "")?.text ?? "";
  if (namesAJob(opening)) return opening;
  const jobs = top.map((line) => line.text).filter(namesAJob);
  // A copied page often says the title twice, and other jobs in its menu once.
  const repeated = jobs.find((text, index) => jobs.indexOf(text) !== index);
  if (repeated !== undefined) return repeated;
  if (!couldBeTitle(opening)) return jobs[0] ?? null;
  return top.slice(0, 12).find((line) => jobs.includes(line.text))?.text ?? opening;
}

// The title and the employer, from labelled lines, the title line, and "Title at Employer".
// `start` is the line of the title: what stands above it is the site's menu.
function headOf(lines: readonly PostingLine[], firstHeading: string | null): {
  title: string | null;
  employer: string | null;
  start: number;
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
  const nameLine = lines.findIndex((line) => EMPLOYER_LABEL.test(line.text)) + 1;
  if (employer === null && nameLine > 0) {
    const name = lines.slice(nameLine, nameLine + 3).find((line) => line.text !== "")?.text ?? "";
    if (name !== "" && name.length <= MAX_EMPLOYER_LENGTH) employer = name;
  }
  let start = 0;
  if (title === null) {
    title = titleLine(lines, firstHeading);
    start = Math.max(0, lines.findIndex((line) => line.text === title));
    title = title?.replace(BEFORE_A_TITLE, "") ?? null;
  }
  const placed = title === null ? null : /^(.{2,80}?)\s+at\s+(\p{Lu}.{1,60})$/u.exec(title);
  if (placed !== null) {
    title = placed[1] ?? title;
    employer ??= placed[2] ?? null;
  }
  for (const line of employer === null ? lines : []) {
    const named = POSTED_BY.exec(line.text) ?? (line.heading ? HEADING_WITH_EMPLOYER.exec(line.text) : null);
    if (named === null) continue;
    employer = named[1] ?? null;
    break;
  }
  return {
    title: title === null ? null : tidyLine(title, MAX_TITLE_LENGTH) || null,
    employer: employer === null ? null : tidyLine(employer, MAX_EMPLOYER_LENGTH) || null,
    start,
  };
}

function fromLines(
  lines: readonly PostingLine[],
  firstHeading: string | null,
  source: PostingSource,
): ParsedPosting {
  const { title, employer, start } = headOf(lines, firstHeading);
  const sections = splitByHeading(lines.slice(start));
  return { title, employer, terms: requirementTerms(sections, title, employer), source };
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
