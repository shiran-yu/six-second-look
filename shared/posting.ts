// Reads a job posting into a title, an employer and the terms it asks for.
// The input comes from the open web or a paste box: every length is capped, markup is
// stripped, and every regular expression here runs in time proportional to its input.

import { fieldsOfStudy, hiringWords, ignoredAcronyms, neverAskedFor, registeredTitles, softSkills } from "./lexicon.ts";
import { candidateTerms, inWordLists, isName, matchTerms, oneOf, withoutRepeats } from "./terms.ts";
import type { CandidateTerm } from "./terms.ts";
import { isOrdinaryWord, phrasesIn, startsWithDuty } from "./phrases.ts";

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
const MAX_SOFT_SKILLS = 2;
const ENOUGH_TERMS = 6; // with this many requirements, single words from the rest are left out
const FILL_UP_TO = 10; // terms from the rest are added up to this many
const FEW_TERMS = 5; // with fewer than this, what the employer says of itself is read too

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

const INLINE_TAGS = new Set(["span", "b", "strong", "i", "em", "u", "a", "font"]);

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
    // "P<span>ython</span>" is one word.
    const isInsideWord = name !== undefined && INLINE_TAGS.has(name) && /\p{L}$/u.test(text.slice(-2)) && /^\p{Ll}/u.test(html.slice(close + 1, close + 3));
    text += name !== undefined && BLOCK_TAGS.has(name) ? "\n" : isInsideWord ? "" : " ";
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
    .replace(/[\u2120\u2122\u00a9\u00ae]/g, "") // NFKC would make letters of the trademark sign
    .normalize("NFKC")
    .replace(UNWANTED_CHARACTERS, "")
    // "a related fieldPrevious experience": a list that lost its line breaks
    .replace(/(?<!\S)\p{Ll}{4,}(?=\p{Lu}\p{Ll}{2})/gu, "$&\n")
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
  /\b(requirements?|required(?! field)|qualifications?|skills|experience|knowledge|what (?:will |do )?you(?:'ll| will)? (?:need|bring|have)|what we(?:'d| would|'re| are)? (?:need|require|value|want|expect|love|look|looking)|looking for|ideal candidate|who you are|about you|you (?:have|should have|must have|bring|also have)|you(?:'ll| will) (?:need|have|bring)|must[- ]haves?|nice[- ]to[- ]haves?|essential|desirable|preferred(?! (?:first|last|name))|responsibilit(?:y|ies)|duties|(?:what|the work) (?:will )?you(?:'ll| will| would| get)? (?:be |get to |to )?(?:do|doing|work(?:ing)? on|own|spend your time)|(?:the|your) role|(?:succeed|be successful) in (?:this|the) role|role involve|person specification|criteria|your profile|competenc(?:y|ies)|key tasks|need to (?:have|do)|tech(?:nology)? stack|your expertise|difference you(?:'ll| will) make|success in (?:this|the) role|typical day|day[- ]to[- ]day|hear from you if|you(?:'ll| will) play|you should|you(?:'re| are) (?:someone|a )|(?:things|work) you(?:'ll| will))\b|^profile:?$|^the .{3,60} role:?$/;

const DOES_NOT_ASK =
  /\b(our (?:values|culture|commitment)|benefits|perks|rewards|what we offer|we offer|on offer|job offer|inclusi(?:on|vity)|hybrid working|ready to apply|what you(?:'ll| will)? get|what(?:'s| is) in it for you|in return|compensation|salary|pay|equal (?:employment )?opportunit(?:y|ies)|diversity|how to apply|apply (?:now|today|here)|why (?:join|work|apply|should you|consider|choose)|(?:why|what|everything) you(?:'ll| will) love|training (?:and|&) development|life at|location|contact|privacy|cookies?|share this|(?:other|legal) notices?|disclosure|sponsorship|employer details|support(?:ing)? (?:documents|links)|referral|next steps|(?:hiring|interview) process|interviewing with|work(?:ing)? (?:conditions|environment))\b|^why [\w&' -]{2,30}\?$/;

// "Salary: 30,000" is one fact, not the start of a section to leave out.
const ONE_FACT =
  /^(?:job )?(?:locations?|salary|pay|contact|contract|hours|working pattern|closing date|reference)(?: (?:type|details|number))? ?(?::|$)/;

// Conditions of the post, which say "requirements" and name no skill.
const CONDITIONS =
  /\b(?:physical|itar|visa|office|travel|citizenship|relocation|application|vaccination) (?:requirements?|demands)\b|^(?:important|more|further) information\b/;

const ABOUT_THE_EMPLOYER =
  /\b(?:about us|about the (?:company|organi[sz]ation|employer|client|school|practice)|(?:company|organi[sz]ation) (?:overview|details)|client details|your company|who we are|our (?:story|mission))\b/;

// "About Acme", but not "About the role" or "About you"
const ABOUT_A_NAME = /^About (?!You\b|The\b|This\b|Your\b)\p{Lu}[^.:]{1,40}:?$/u;

// "About the Tidewell Foundation", but not "About the Role"
const ABOUT_THE_NAME =
  /^About the (?!(?:Role|Job|Team|Position|Work|Opportunity|Candidate|Department|Project|Vacancy|Programme|Program|Company)\b)\p{Lu}[^.:]{1,60}:?$/u;

const ABOUT_THE_JOB =
  /\b(?:(?:job|role) (?:description|summary|details|overview|purpose)|overview|summary|the (?:job|team|position|opportunity))\b|^description:?$/;

// "Perks: free tutoring, a learning budget": one line of offers under any heading.
const OFFERS = /^(?:perks|benefits(?: include)?|we (?:also )?offer|what you(?:'ll| will)? get)\b/;

// A check is needed for the job even when it is listed as something the employer pays for.
const CHECK_NEEDED = /\b(?:enhanced )?dbs\b/;

// The application form and the list of other jobs come after the posting.
const POSTING_ENDS =
  /^(?:apply for this (?:job|role|position)|submit (?:your |an )?application|create (?:a |an )?(?:job )?alerts?|voluntary self-identification|(?:similar|related|recommended|more|other) (?:jobs|roles|vacancies))\b/;

// Paragraphs that every posting of an employer repeats.
const LEGAL_TEXT =
  /\b(?:equal (?:employment )?opportunit(?:y|ies)|reasonable (?:accommodation|adjustment)s?|regardless of (?:race|age|gender|sex|background|colou?r)|protected veterans?|rehabilitation of offenders|recruit(?:ing|ment) scams?|(?:use|accept|analytics|our) cookies|privacy (?:notice|policy))\b/;

// Who may be hired. "Experience with export control" is about the work, so a sentence that asks is kept.
const ELIGIBILITY =
  /\b(?:without regard to|discriminat(?:e|es|ion) (?:on|against|and)|(?:arrest|conviction|criminal) (?:histor(?:y|ies)|(?:or conviction |and conviction )?records?)|e-verify|export (?:control|regulation)s?|(?:lawful )?permanent residents?|work authori[sz]ation|visa sponsorship)\b/;

// The same as one item among others: "CSCS card, driving licence and the right to work in the UK".
const ELIGIBILITY_ITEM =
  /\b(?:right to work in|authori[sz]ed to work|eligib(?:le|ility) to work|(?:clear|clean|no) (?:criminal|police) (?:record|history))\b/;

// Pay and perks under a heading no rule knows. They end the requirements until the next heading that asks.
// "Check dental insurance" is a duty, so insurance counts only in a list of covers.
const PAY_OR_PERKS =
  /\b(?:401\(?k|restricted stock units?|stock appreciation rights|components? (?:to|of) (?:the |your )?compensation|(?:health|medical|dental|vision|life)(?:,| and| &|, and) (?:dental|vision|life|disability)|paid (?:time off|holidays?|vacation|parental|maternity|sick|family|leave)|parental leave|\d+ days(?:'|\u2019)? (?:of )?(?:paid |annual )?(?:holiday|leave|vacation)|\d+% (?:off|(?:staff )?discount)|cycle to work|stock options|commuter benefits|gym membership|employee (?:assistance|discount|stock)|(?:base|starting) (?:salary|pay|wage)|(?:salary|pay|wage|compensation) range|(?:total )?compensation package|benefits package|hourly rate|(?:tuition|wellness|fitness|relocation|commuter|phone|internet|education) (?:reimbursement|stipend|assistance|allowance)s?|competitive (?:salary|pay|compensation|equity|benefits)|eligible for .{0,60}(?:bonus(?:es)?|equity|benefits|commission))\b/;

// What a page says to a browser without scripts.
const NEEDS_SCRIPTS = /\b(?:enable|turn on|activate|requires?) javascript\b|\bjavascript (?:is|must be|to be) (?:enabled|disabled|required|turned)\b/;

// How the pay is set and how to apply. These sentences speak of experience and training, and ask for none.
const ABOUT_APPLYING =
  /\b(?:pay|salary|salaries|compensation|wages?) (?:[a-z]+ ){0,3}(?:determined|based on|depends?|dependent|var(?:y|ies)|commensurate)\b|\b(?:submit|send|email|upload|attach) (?:us )?(?:your|an?) (?:[a-z]+ )?(?:r[e\u00e9]sum[e\u00e9]|cv|cover letter|application)\b|\breq(?:uisition)?\.? ?(?:#|id\b|no\b|number\b)|\b(?:need|require|request|requesting|specific) (?:an? )?(?:[a-z]+ )?accommodations?\b|\b(?:not|never) (?:charge|ask|request)\b.{0,80}\b(?:fees?|payments?|money)\b|\b(?:visit|check out|explore) our\b.{0,60}\b(?:page|website|site|blog)\b|\((?:nyse|nasdaq|lse|asx|tsx)\b/;

// "Experience running a pension scheme" is still a requirement.
const ASKS_IN_LINE = /\b(?:experience|knowledge|understanding|proficien\w{1,4}|administer|process|familiar\w{0,4})\b/;

// "You will build flows": after pay named early, the job goes on. "You will get" is more of the offer.
const BACK_TO_THE_JOB =
  /\b(?:you(?:'ll| will| must| should| can| need|'re| are)(?! (?:also )?(?:get|receive|enjoy|earn|be (?:paid|offered|eligible|entitled)|eligible|entitled))|must (?:have|be|hold)|looking for|duties|responsib\w{1,8}|requirements?)\b/;

// A stop inside "Node.js" or after "e.g." ends no sentence.
const SENTENCES = /(?:[^.!?;\n]|[.!?;](?=\S)|(?<=\b(?:Inc|Ltd|Corp|e\.g|i\.e))\.)+/g;

// "Not required: a degree", "experience in retail is not needed". "Helpful but not required" is still a wish.
const NOT_NEEDED =
  /(?<!\b(?:but|though|although|while|if) )(?:\b(?:is|are) not|\b(?:is|are)n['\u2019]t|\bnot) (?:strictly |necessarily |a )?(?:required|needed|necessary|essential|expected|requirement|must)\b/i;
const NONE_NEEDED = /\bno (?:[\p{L}/-]+ ){1,6}(?:(?:is|are) )?(?:required|needed|necessary|expected)\b/giu;
// Up to the end of the bracket or of the thought.
const LEFT_OUT = /\b(?:(?:does|do|will)(?: not|n['\u2019]t)|won['\u2019]t) (?:require|need|expect|include)\b(?:(?! but )[^)])*/gi;

// Noise, dust and cold at the place of work.
const PHYSICAL_CONDITIONS =
  /\bexpos(?:ed|ure) to\b.{0,80}\b(?:noise|dust|fumes|heat|cold|temperatures?|weather|vibrations?|moving (?:mechanical )?parts)\b/;

// "We have a long history of ...": the employer about itself, under any heading but the requirements.
const EMPLOYER_HISTORY =
  /\b(?:award[- ]winning|long history|heritage|(?:founded|established) in|since (?:19|20)\d\d|(?:one of|among) the (?:uk|world|country|largest|leading|top|best))\b/;

// Whom to call and when the interviews are: names and dates, not requirements.
const WHOM_TO_ASK =
  /\b(?:please (?:contact|call|email|get in touch)|for (?:further|more) (?:information|details)|informal (?:chat|discussion|visit|enquir(?:y|ies))|interview date|closing date)\b/;

const MAX_HEADING_LENGTH = 120;

function lowerCase(line: string): string {
  return line.toLowerCase().replace(/[\u2018\u2019]/g, "'");
}

function looksLikeHeading(written: string): boolean {
  // A leading emoji is decoration, and "We'd love to hear from you if..." leads into a list.
  const line = written.replace(/^\p{Extended_Pictographic}[\ufe0f\s]*/u, "").replace(/(?:\.{3}|\u2026)$/, ":");
  if (/^(?:what(?:['\u2019]s| is) in it for you|what we offer|benefits|about (?:us|you))\.$/i.test(line)) return true;
  // "Key Responsibilities - you will ...": the heading and its text on one line.
  if (/^(?:(?:key |main )?(?:duties|responsibilities|requirements)|(?:essential|desirable) (?:skills|criteria)) ?[:\u2013-] /i.test(line)) return true;
  if (line.length > 80 || /^[-*\u2022\d]/.test(line) || /[.!]$/.test(line)) return false;
  const words = line.split(" ").length;
  if (line.endsWith(":")) return words <= 14;
  const opensASection =
    /^(?:benefits|perks|compensation|what|why|how|about|your role|the (?:role|work|job)|(?:key |main )?(?:duties|responsibilities|requirements)|(?:key )?skills (?:and|&)|our commitment)\b/i.test(line);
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

const ORGANISATION_NAME = "\\p{Lu}[\\p{L}\\p{N}]{1,29}(?: \\p{Lu}[\\p{L}\\p{N}]{1,29}){0,2}";
// "At Corvane, we", "join Corvane"
const PLACE_OF_WORK = new RegExp(`\\b(?:[Aa]t|[Jj]oin(?:ing)?|[Aa]bout) (${ORGANISATION_NAME})`, "gu");
// "Corvane is a", "Corvane's mission"
const SPEAKS_OF_ITSELF = new RegExp(
  `(?:^|[.!?] )(${ORGANISATION_NAME})(?:['\u2019]s? | (?:is|was|are|has|have|offers|provides|values|believes|participates|celebrates|welcomes|does|will) )`,
  "gmu",
);

// The names the employer goes by, read from how the posting speaks of itself: named so twice or more.
function ownNames(text: string): Set<string> {
  const counts = new Map<string, number>();
  for (const match of [...text.matchAll(PLACE_OF_WORK), ...text.matchAll(SPEAKS_OF_ITSELF)]) {
    const name = match[1]!.split(" ")[0]!;
    // "Safeguarding is everyone's job" speaks of the work.
    const isWork = isOrdinaryWord(name) || (inWordLists(name) && !isName(name));
    if (!isWork) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, count]) => count >= 2).map(([name]) => name));
}

type Sections = {
  asked: string; // under a heading such as "Requirements"
  rest: string; // context
  employer: string; // what the employer says of itself
  unrelated: string; // benefits, how to apply
  names: ReadonlySet<string>; // what the employer calls itself
};

type Section = Exclude<keyof Sections, "names">;

// The section that a heading opens, or null when no rule knows it.
function sectionUnder(heading: string): Section | null {
  const lower = lowerCase(heading);
  if (ONE_FACT.test(lower)) return "rest";
  if (ABOUT_A_NAME.test(heading) || ABOUT_THE_NAME.test(heading)) return "employer";
  if (CONDITIONS.test(lower)) return "unrelated";
  if (ASKS.test(lower)) return "asked";
  if (ABOUT_THE_EMPLOYER.test(lower)) return "employer";
  if (DOES_NOT_ASK.test(lower)) return "unrelated";
  return ABOUT_THE_JOB.test(lower) ? "rest" : null;
}

// A sentence without what it says is not needed.
function withoutDenied(sentence: string): string {
  const text = sentence.replace(NONE_NEEDED, ";").replace(LEFT_OUT, ";");
  const denial = NOT_NEEDED.exec(text);
  if (denial === null) return text;
  const before = text.slice(0, denial.index);
  // "Not required: a degree or a car"
  if (!/[\p{L}\p{N}]/u.test(before)) return "";
  return `${before.slice(0, before.lastIndexOf(" but ") + 1)};${text.slice(denial.index + denial[0].length)}`;
}

function needsCheck(sentence: string): boolean {
  const lower = lowerCase(sentence);
  return CHECK_NEEDED.test(lower) && !LEGAL_TEXT.test(lower);
}

function isPerk(sentence: string): boolean {
  return PAY_OR_PERKS.test(lowerCase(sentence)) && !startsWithDuty(sentence);
}

// The sentences of a line that may ask for something. A posting pasted as one paragraph is one line,
// so a sentence about pay or the law must not take the others with it.
function sentencesThatAsk(line: string): string {
  let isClosing = false; // what follows the legal text and the perks is more of the same, until the job is back
  return line.replace(SENTENCES, (written) => {
    const sentence = ELIGIBILITY_ITEM.test(lowerCase(written))
      ? written.split(/,|\band\b/).filter((item) => !ELIGIBILITY_ITEM.test(lowerCase(item))).join(",")
      : written;
    const lower = lowerCase(sentence);
    const asks = ASKS_IN_LINE.test(lower);
    const isBack = BACK_TO_THE_JOB.test(lower) || startsWithDuty(sentence.trim());
    if (LEGAL_TEXT.test(lower) || (!asks && (ELIGIBILITY.test(lower) || isPerk(sentence)))) isClosing = true;
    else if (asks || isBack) isClosing = false;
    if (isClosing || NEEDS_SCRIPTS.test(lower) || ABOUT_APPLYING.test(lower) || PHYSICAL_CONDITIONS.test(lower)) return "";
    return !asks && WHOM_TO_ASK.test(lower) ? "" : withoutDenied(sentence);
  });
}

function splitByHeading(lines: readonly PostingLine[]): Sections {
  const parts: Record<Section, string[]> = { asked: [], rest: [], employer: [], unrelated: [] };
  let current: Section = "rest";
  for (const line of lines) {
    const lower = lowerCase(line.text);
    const opened = line.heading ? sectionUnder(line.text) : null;
    if (line.heading && parts.asked.length > 0 && POSTING_ENDS.test(lower)) break;
    if (opened !== null) current = opened;
    const checks = (line.text.match(SENTENCES) ?? []).filter(needsCheck).join("; ");
    if (checks !== "") parts[current === "asked" ? "asked" : "rest"].push(checks);
    const isOffer = !line.heading && OFFERS.test(lower);
    const isHistory = current === "rest" && EMPLOYER_HISTORY.test(lower);
    parts[isOffer ? "unrelated" : isHistory ? "employer" : current].push(sentencesThatAsk(line.text));
    // A short line that opens nothing is text: "Paid holidays".
    const isText = !line.marked && opened === null;
    if (isText && current === "asked" && !ASKS_IN_LINE.test(lower) && isPerk(line.text)) current = "unrelated";
  }
  return {
    asked: parts.asked.join("\n"),
    rest: parts.rest.join("\n"),
    employer: parts.employer.join("\n"),
    unrelated: parts.unrelated.join("\n"),
    names: ownNames(lines.map((line) => line.text).join("\n")),
  };
}

const isSoftSkill = oneOf(softSkills);
const isHiringWord = oneOf(hiringWords);
const isDutyInHiring = oneOf(["Recruitment", "Recruiting", "Interviewing"]);
const isNeverAskedFor = oneOf(neverAskedFor);
const isRegisteredTitle = oneOf(registeredTitles);
const isFieldOfStudy = oneOf(fieldsOfStudy);

const PEOPLE_JOB = /\b(?:HR|human resources|recruit\w{0,6}|talent|resourc\w{1,4}|people (?:partner|team|operations|manager|advis[eo]r))\b/i;

// "our recruitment process", "we are recruiting": the vacancy itself, not the work.
const HIRING_TALK =
  /\b(?:(?:recruitment|recruiting|hiring|interview|application|selection|talent acquisition) (?:process(?:es)?|teams?|agency|agencies|business|consultanc(?:y|ies)|consultants?|specialists?|partners?|support|privacy|policy|journey|event|days?)|(?:is|are|we're|currently|now|actively) (?:currently |actively |now )?recruiting)\b/gi;

// "You may use AI tools for your application": advice on applying, not a requirement.
const ON_APPLYING = /\b(?:your application|their application|application form|applicants may)\b/i;

// "We do not use AI in shortlisting": the employer's own hiring, not a skill.
const HIRING_STEP = "\\b(?:job applications?|applicants?|shortlist\\w{0,4}|recruitment process|(?:your|their) CVs?)\\b";
const AI_IN_HIRING = new RegExp(`\\bAI\\b.{0,200}${HIRING_STEP}|${HIRING_STEP}.{0,200}\\bAI\\b`);

// "Follow us on social media", "we check your social media accounts": not a duty.
const INVITATION =
  /\b(?:(?:follow|find|like|join|visit) us on\b[^.!?;\n]{0,80}|your social media (?:activity|accounts?|profiles?|presence))/gi;

// "No disciplinary action", "Excel in this role", "Go above and beyond": an ordinary word that a sentence starts with.
const WORD_AT_START =
  /\b(?:Excel (?=in |at |as )|Agile (?=in an? )|[Dd]isciplinary (?=action)|Go (?=to |above |the |beyond |further |home )|React (?=to |quickly )|Word (?=of )|Outreach (?=to )|Square (?=feet|foot|met)|[Pp]icking (?=the |a |up )|[Ss]orting (?=out )|[Rr]eporting (?=on |to |into |directly ))/g;

// "on a rota basis", "a 7-day roster": the hours, not the planning of them.
const WORKING_HOURS = /\b(?:on an? (?:[\w-]{1,15} ){0,2}(?:rota|roster)|(?:rota'?d?|rostered|rota-based) (?:basis|shifts?|weekends?)|(?:day|week) (?:rota|roster))\b|^rota:?$/gim;

// Text with the phrases taken out that would be misread as requirements.
function withoutTalk(text: string, isPeopleJob: boolean): string {
  return tidyText(
    (isPeopleJob
      ? text
      : text
          .replace(/[^.!?;\n]+/g, (sentence) => (AI_IN_HIRING.test(sentence.slice(0, 1_000)) ? "" : sentence))
          .replace(HIRING_TALK, ";")
    )
      .replace(WORD_AT_START, "; ")
      .replace(WORKING_HOURS, ";")
      .replace(INVITATION, ";")
      .replace(/(?<=\p{L})\((e?s)\)/gu, "$1") // "licence(s)"
      .replace(/[^.!?;\n]+/g, (sentence) => (ON_APPLYING.test(sentence) ? "" : sentence))
      .replace(/\bA Level(?= \d)/g, "a level")
      .replace(/\bable to drive(?=[.;,]?(?:\n|$))/gi, "driving licence")
      .replace(/\bEnglish(?: Language)?(?:,| and| &|\/) ?Math(?:s|ematics)?\b/gi, "Maths")
      .replace(/\bB\.S\.? ?(?=\d{3,5}\b)/g, "BS ")
      .replace(/\bBS (?=(?:EN|ISO)\b)/g, ""),
  );
}

const DEGREE_NEARBY = /\b(?:degree|graduate|diploma|qualifi\w{1,8}|b\.?sc|b\.?a|m\.?sc|a[- ]levels?|gcses?|stud(?:y|ied|ying))\b/i;

function lineAround(text: string, offset: number): string {
  const end = text.indexOf("\n", offset);
  return text.slice(text.lastIndexOf("\n", offset - 1) + 1, end < 0 ? text.length : end).slice(0, 2_000);
}

// Whether a known term is only a piece of something longer, or a label in front of a colon.
function isPiece(text: string, { label, offset }: CandidateTerm): boolean {
  const before = text.slice(Math.max(0, offset - 40), offset);
  const after = text.slice(offset + label.length, offset + label.length + 12);
  // "people-related", "cross-disciplinary". "Machine learning-based" still asks for machine learning.
  if (/^\p{Ll}/u.test(label) && (/^-(?!based|driven|powered)\p{L}/u.test(after) || /\p{L}-$/u.test(before))) return true;
  // "AWS D1.1" is a standard for welders.
  if (/^\p{Lu}+$/u.test(label) && /^ \p{Lu}\d+\.\d/u.test(after)) return true;
  if (label.includes(" ") || (label.length > 1 && isName(label))) return false;
  // "Renewal: after twelve months"
  if (after.startsWith(":") && /(?:^|\n)(?:[-*\u2022\u2013] )?$/.test(before)) return true;
  // "Hepatitis C", "Model R", "Lamont Literacy": the word before is part of the name.
  const previous = /(?:^|[^\p{L}\p{N}])([\p{L}\p{N}]+) $/u.exec(before)?.[1] ?? "";
  const isUnknown = previous !== "" && !isOrdinaryWord(previous) && !inWordLists(previous);
  return isUnknown && (label.length === 1 || (/^\p{Lu}/u.test(label) && /^\p{Lu}/u.test(previous)));
}

// Whether an unknown name reads as a tool or a qualification: "QuickSight", or an acronym that is
// a list item of its own. "(MARS)", "the ICB" and "#MoreThanACareer" are something else.
function standsAlone(text: string, term: CandidateTerm): boolean {
  const before = text.slice(Math.max(0, term.offset - 24), term.offset);
  if (before.endsWith("#")) return false;
  const after = text.slice(term.offset + term.label.length, term.offset + term.label.length + 12);
  // The heading "PLUSES", but not IDEA, the audit tool, in a list.
  if (isOrdinaryWord(term.label) && lineAround(text, term.offset) === term.label) return false;
  // "WeCare" and "the BrightHomes scheme" are the employer's own.
  if (/^(?:We|My|Our|You)[A-Z]/.test(term.label) || /^ (?:scheme|group|communit|team|store|branch)/i.test(after)) return false;
  if (/[a-z][A-Z]/.test(term.label)) return true;
  // "Experience of SMCR in a bank": after such an opening the sentence may go on.
  if (/\b(?:know|using|(?:knowledge|experience|use) (?:of|in|with)) $/i.test(before)) {
    return /^ ?(?:$|[\n,;./()]|(?:and|or|in|at|for|within|on|to|is)\b)/i.test(after);
  }
  const starts = /(?:(?:^|\n)[-*\u2022\u2013]?|[,;:/]|\b(?:and|or|including)) ?$/i.test(before);
  return starts && /^(?:['\u2019]s)? ?(?:$|[\n,;./)]|(?:and|or)\b)/i.test(after); // "HMI's" is a plural
}

// "You will work with the Community Nursing and Marketing teams" and "the Administration Manager"
// ask for none of these.
function isOnlyATeam(text: string, label: string): boolean {
  const parts = text.split(label).slice(1);
  return parts.length > 0 && parts.every((after) => /^ (?:teams|departments?|colleagues|managers?|officers?|company)\b/i.test(after));
}

// "Minimum Qualifications" is a heading, and "Teaching Qualification" is not.
const HEADING_NOT_CERTIFICATE =
  /\b(?:minimum|basic|required|desired|desirable|preferred|bonus|essential|additional|key|core|general|other|specific|ideal|these|your|our|the|and|&) (?:eligibility |education(?:al)? )?(?:qualification|certification|license|licence|accreditation)s?$/i;

// "Current Cosmetology License", "State Nursing License": the word in front is not part of the name.
function withBareCertificate(term: CandidateTerm): CandidateTerm {
  if (term.category !== "certificate" || inWordLists(term.label)) return term;
  const label = term.label.replace(/^(?:(?:Current|Valid|Active|State) )+(?=\S+ )/, "");
  return { ...term, label, offset: term.offset + term.label.length - label.length };
}

type Requirement = CandidateTerm & {
  confidence: 0 | 1 | 2 | 3; // of a phrase that only the grammar found; 0 for a term of `candidateTerms`
};

function specificity({ category, generic, label, confidence }: Requirement): number {
  if (confidence > 0) return category === "name" ? 4 : 2 + confidence / 2;
  if (category === "certificate") return 6;
  if (category === "skill") {
    if (generic) return 1;
    return label.includes(" ") ? 5 : 4;
  }
  if (category === "name") return 4;
  if (category === "degree" || category === "language") return 3;
  return 2;
}

// The words after the job in "Kitchen Manager, FreshDash" name a team or a product of the employer.
function namesInTitle(title: string | null): Set<string> {
  const rest = /(?:[,|\u2013]| - )(.*)/.exec(title ?? "")?.[1] ?? "";
  return new Set(rest.split(/[^\p{L}\p{N}]+/u).filter((word) => /^\p{Lu}/u.test(word) && !inWordLists(word)));
}

// Terms from the asked text rank above terms from the rest, then by how specific they are.
// The employer's name and job titles are not requirements. What the employer says of itself is read
// only when little else is found, and the unrelated text only when nothing is.
function requirementTerms(sections: Sections, title: string | null, employer: string | null): string[] {
  const read = (asked: string, rest: string): string[] => termsAskedIn(asked, rest, title, employer, sections.names);
  // A posting without headings: the lines that ask are told by their words.
  const asked =
    sections.asked.trim() !== ""
      ? sections.asked
      : sections.rest.split("\n").filter((line) => ASKS_IN_LINE.test(lowerCase(line))).join("\n");
  const terms = read(asked, sections.rest);
  if (terms.length === 0) return read("", `${sections.employer}\n${sections.unrelated}`);
  const hard = terms.filter((term) => !isSoftSkill(term));
  if (hard.length >= FEW_TERMS) return terms;
  const more = read("", sections.employer).filter(
    (term) => term.includes(" ") && !isSoftSkill(term) && matchTerms([term], terms.join("; ")).length === 0,
  );
  return withoutRepeats([...hard, ...more.slice(0, FEW_TERMS - hard.length), ...terms.filter(isSoftSkill)]);
}

// When there are too many, what the word lists know stays before what only the grammar found, and the
// named tools stay first of all: "Xero" says more than "financial planning".
function mostCertain(labels: readonly string[], confidence: ReadonlyMap<string, number>, limit: number): string[] {
  const order = (label: string): number => {
    const found = confidence.get(label) ?? 0;
    if (/^\p{Lu}\S*$/u.test(label) && found !== 1) return 0;
    return found === 0 ? 1 : 5 - found;
  };
  const kept = new Set(labels.toSorted((a, b) => order(a) - order(b)).slice(0, limit));
  return labels.filter((label) => kept.has(label));
}

// Text without the known terms that hold a small word, which the grammar would cut in two: "health and
// safety legislation" does not ask for "safety legislation", nor "first aid" for aid. Offsets stay the same.
function withoutJoined(text: string, terms: readonly CandidateTerm[]): string {
  const joined = terms.map((term) => term.label).filter((label) => /[ &](?:and|&|of|to|or) |&|^first /i.test(label));
  if (joined.length === 0) return text;
  const escaped = joined.map((label) => label.replace(/[^\p{L}\p{N} ]/gu, "\\$&"));
  return text.replace(new RegExp(escaped.join("|"), "gi"), (found) => ",".padEnd(found.length));
}

// The noun phrases that the asked lines name and `read` does not. `kept` are the terms of `read` that count.
function requirementsByGrammar(
  askedText: string,
  read: readonly CandidateTerm[],
  kept: readonly CandidateTerm[],
): Requirement[] {
  const isRead = oneOf(read.map((term) => term.label));
  const isKept = oneOf(kept.map((term) => term.label));
  // Unknown names that did not stand alone: the FCA in "knowledge of FCA regulations".
  const isLeftName = oneOf(read.filter((term) => term.category === "name" && !kept.includes(term)).map((term) => term.label));
  const found: Requirement[] = [];
  for (const { label, offset, kind, confidence } of phrasesIn(withoutJoined(askedText, read), inWordLists)) {
    const words = label.split(" ");
    const head = words.slice(0, -1).join(" ");
    const last = words.at(-1)!;
    if (isRead(label) || ignoredAcronyms.has(label) || isNeverAskedFor(label)) continue;
    // "C# .NET" and "PHR/SPHR" are two things each.
    if (/[ /]/.test(label) && label.split(/[ /]/).every(isKept)) continue;
    // "UK driving licence" is the driving licence.
    if (kind === "certificate" && words.some((_, index) => index > 0 && isKept(words.slice(index).join(" ")))) continue;
    // "Kafka pipelines" asks for Kafka.
    const isNameAndMore = kind !== "certificate" && /^\p{Lu}/u.test(label) && isOrdinaryWord(last);
    if (isNameAndMore && isLeftName(head) && /^\p{Ll}/u.test(last)) {
      if (confidence > 1 && !isNeverAskedFor(head)) found.push({ label: head, offset, confidence, category: "name", generic: false });
    } else if (!isNameAndMore || !isRead(head) || isLeftName(head)) {
      const category = kind === "plain" ? "skill" : kind;
      // A certificate is as sure as one from the word lists.
      found.push({ label, offset, confidence: kind === "certificate" ? 0 : confidence, category, generic: false });
    }
  }
  return found;
}

function termsAskedIn(
  asked: string,
  rest: string,
  title: string | null,
  employer: string | null,
  names: ReadonlySet<string>,
): string[] {
  const isPeopleJob = PEOPLE_JOB.test(title ?? "");
  const askedText = withoutTalk(asked, isPeopleJob);
  const text = `${askedText}\n\n${withoutTalk(rest, isPeopleJob)}`;
  const isAsked = (term: CandidateTerm): boolean => askedText === "" || term.offset < askedText.length;
  const inTitle = namesInTitle(title);
  const isOwnName = (label: string): boolean => names.has(label) || inTitle.has(label) || names.has(label.split(" ")[0] ?? "");
  const canBeAsked = (term: CandidateTerm): boolean => {
    const { label, category } = term;
    // "Spanish-language communications" are not the soft skill.
    if (label === "communications") return false;
    // "Your team's work" is not teamwork.
    if (isSoftSkill(label) && /['\u2019]s\b/.test(label)) return false;
    if (isNeverAskedFor(label) || isOwnName(label) || isOnlyATeam(text, label) || isPiece(text, term)) return false;
    // "Interpersonal" lacks its noun.
    if (/^\S+al$/i.test(label) && isSoftSkill(label)) return false;
    if (isHiringWord(label) && !isPeopleJob) return isAsked(term) && isDutyInHiring(label);
    if (isSoftSkill(label) || category === "language") return isAsked(term);
    if (category === "organisation") return false;
    // Other titles are colleagues, or another name for this job.
    if (category === "title") return isAsked(term) && isRegisteredTitle(label);
    if (category === "name") return isAsked(term) && standsAlone(text, term);
    // "Relevant Qualification" and "Advanced Certificate" say nothing by themselves.
    if (category === "certificate") {
      if (HEADING_NOT_CERTIFICATE.test(label)) return false;
      return inWordLists(label) || !/^(?:(?:Registered|Accredited|Work|Birth) |(?:Advanced|Higher|Professional|Relevant|Recognised|Valid|Full|Current|National) \S+$)/i.test(label);
    }
    // "Finance" and "Marketing" are departments unless a degree is asked for.
    if (isFieldOfStudy(label) && !label.includes(" ")) return DEGREE_NEARBY.test(lineAround(text, term.offset));
    return true;
  };
  const read = candidateTerms(text, "posting").map(withBareCertificate);
  const kept = read.filter(canBeAsked);
  const candidates: Requirement[] = [
    ...kept.map((term): Requirement => ({ ...term, confidence: 0 })),
    ...requirementsByGrammar(askedText, read, kept).filter(({ label }) => !isOwnName(label)),
  ];
  const inEmployer = new Set(matchTerms(candidates.map((term) => term.label), employer ?? ""));
  const isEnough = candidates.filter((term) => isAsked(term) && !isSoftSkill(term.label)).length >= ENOUGH_TERMS;
  // Outside the requirements, one lower-case word is usually just a word:
  // "we are recruiting" does not ask for recruiting.
  const isJustAWord = (term: CandidateTerm): boolean =>
    !isAsked(term) && !term.label.includes(" ") && (isEnough || !/^\p{Lu}/u.test(term.label));
  const labels = withoutRepeats(
    candidates
      .filter((term) => !inEmployer.has(term.label) && !isJustAWord(term))
      .map((term) => ({
        label: term.label,
        offset: term.offset,
        rank: specificity(term) + (isAsked(term) ? 10 : 0),
      }))
      .sort((a, b) => b.rank - a.rank || a.offset - b.offset)
      .map((term) => term.label),
  );
  // A licence or a registration counts wherever it is written.
  const always = new Set(
    candidates.filter((term) => isAsked(term) || term.category === "certificate").map((term) => term.label),
  );
  const hard = labels.filter((label, index) => !isSoftSkill(label) && (always.has(label) || index < FILL_UP_TO));
  const confidence = new Map(candidates.map((term) => [term.label, term.confidence]));
  const chosen = mostCertain(hard, confidence, MAX_TERMS);
  return [...chosen, ...labels.filter(isSoftSkill).slice(0, Math.min(MAX_SOFT_SKILLS, MAX_TERMS - chosen.length))];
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

// "<title>Job Application for Analyst at Acme</title>"
const PAGE_TITLE = /<title\b[^>]{0,200}>([^<]{1,300})/i;
const PAGE_TITLE_EMPLOYER = /\bat (\p{Lu}[^|\u2013\u2014]{1,60}?)(?: [-|\u2013\u2014] .{0,100})?$/u;

// "As a Senior Analyst at Acme, you will ..."
const ROLE_AT_EMPLOYER = /\bAs an? [\p{L} ,/&-]{3,60} at (\p{Lu}[\p{L}\p{N}&' -]{1,40}), you/u;

const NOT_A_TITLE =
  /^(?:(?:full )?job (?:advert|ad|description|posting|details|summary)|vacancy(?: details)?|careers?|jobs?|menu|search|sign in|log in|session expired|(?:back|skip) to .*|apply.*|cookies.*|about .*)$/i;

const BEFORE_A_TITLE = /^(?:job application for|apply for|vacancy:|now hiring:?|we['\u2019]re hiring:?)\s+/i;

function couldBeTitle(text: string): boolean {
  return text !== "" && text.length <= 90 && !/[.!?]$/.test(text) && !NOT_A_TITLE.test(text);
}

function namesAJob(text: string): boolean {
  // "Barista certificate" is asked for.
  if (!couldBeTitle(text) || /[:@]|\b(?:licen[cs]e|licensure|certificat(?:e|ion)|qualification)$/i.test(text)) return false;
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
  // "Night Porter - 4 shifts a week, free meals, live-in available - Ambleside"
  const beforeDash = opening.length > 90 && opening.length <= 200 ? opening.split(/ [-\u2013|] /)[0]! : "";
  if (namesAJob(beforeDash)) return beforeDash;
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
    const named =
      POSTED_BY.exec(line.text) ??
      (line.heading ? HEADING_WITH_EMPLOYER.exec(line.text) : ROLE_AT_EMPLOYER.exec(line.text.slice(0, 300)));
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
  html = "",
): ParsedPosting {
  const head = headOf(lines, firstHeading);
  const { title, start } = head;
  const pageTitle = tidyLine(PAGE_TITLE.exec(html)?.[1] ?? "", 300);
  const employer = head.employer ?? PAGE_TITLE_EMPLOYER.exec(pageTitle)?.[1] ?? null;
  const sections = splitByHeading(lines.slice(start));
  return { title, employer, terms: requirementTerms(sections, title, employer), source };
}

// What a page is called when it holds no job, though the site may answer 200.
const NO_JOB_HERE =
  /\b(?:(?:page|job|position|posting|vacancy) (?:was |is |could )?not (?:be )?found|error 40[34]|40[34] (?:error|not found|forbidden)|request could not be satisfied|access denied|just a moment|attention required|(?:job|position|posting|vacancy|role) (?:is|has been) (?:no longer|closed|filled|expired)|no longer (?:available|accepting|open))\b|^40[34]$/i;

const SHARED_TITLE = /<meta\b[^>]{0,200}\bproperty=["']og:title["'][^>]{0,200}>/i;

// The title a site gives for sharing. It counts only when the page shows the same line, because
// some sites give their own name there.
function sharedTitle(html: string, pageTitle: string, lines: readonly PostingLine[]): string | null {
  const content = /\bcontent=(?:"([^"]{1,300})"|'([^']{1,300})')/i.exec(SHARED_TITLE.exec(html)?.[0] ?? "");
  const title = tidyLine(plainText(content?.[1] ?? content?.[2] ?? ""), MAX_TITLE_LENGTH);
  // The name of the browser tab is among the lines too, often with the site's name after the job.
  if (title === "" || title === pageTitle || NOT_A_TITLE.test(title)) return null;
  return lines.some((line) => tidyLine(line.text, MAX_TITLE_LENGTH) === title) ? title : null;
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
  const pageTitle = tidyLine(PAGE_TITLE.exec(html)?.[1] ?? "", 300);
  if (NO_JOB_HERE.test(pageTitle) || NO_JOB_HERE.test(topHeading ?? "")) {
    return { title: null, employer: null, terms: [], source: "markdown" };
  }
  const byRule = fromLines(lines, sharedTitle(html, pageTitle, lines) ?? topHeading, "markdown", html);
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
