// Reads resume and posting text into short terms, and builds the first-look test from them.
// Runs in the browser, in Convex and in Node: no imports beyond the word lists.

import {
  americanNames,
  britishNames,
  certificateLeads,
  certificateWords,
  companyForms,
  compoundWords,
  degrees,
  fieldsOfStudy,
  generalSkills,
  ignoredAcronyms,
  impliedSkills,
  languages,
  levelWords,
  nameConnectors,
  notOrganisations,
  occupations,
  organisationWords,
  plainCertificates,
  sameThing,
  seniorityWords,
  smallWords,
  spellings,
  standardsBodies,
  studyWords,
  unchangedPlurals,
  vagueSkills,
  writtenWithCapitals,
} from "./lexicon.ts";
import { personNouns } from "./grammar.ts";
import { alike, americanTitles, anyEarlierJobs, anyEmployers, familyNames, jobFamilies, placeNames, schools } from "./jobs.ts";
import type { JobFamily } from "./jobs.ts";
import { isOrdinaryWord } from "./phrases.ts";
import {
  closeTerms,
  everydayWords,
  irregularForms,
  looseWords,
  productFamilies,
  suggestions,
} from "./related.ts";

export type TermCategory =
  | "title"
  | "organisation"
  | "certificate"
  | "degree"
  | "language"
  | "skill"
  | "name";

export type CandidateTerm = {
  label: string; // as the text writes it
  category: TermCategory;
  generic: boolean; // a skill any job could ask for
  offset: number; // where the text first says it
};

export type TestTerm = {
  label: string;
  kind: "target" | "decoy";
  asked: boolean; // the job posting asks for it
};

// On the page but not tested, so that a reviewer who names it is recognised.
export type ExtraTerm = {
  label: string;
  asked: boolean; // the job posting asks for it
};

// A term on the page that a decoy should look like.
export type TermToMatch = Pick<CandidateTerm, "label" | "category">;

export type TestPosting = {
  title: string | null;
  terms: readonly string[];
};

// The test of the version before, so that the next one can ask about the same things.
export type EarlierTest = {
  roleOptions: readonly string[];
  terms: readonly { label: string; kind: "target" | "decoy" }[];
  missingTerms: readonly string[]; // what the posting asked for and that page did not say
};

export type BuiltTest =
  | {
      ok: true;
      roleOptions: string[];
      roleAnswer: number; // index into roleOptions
      terms: TestTerm[]; // targets first, then decoys
      missingTerms: string[]; // the posting asks, the page neither says nor suggests
      closeTerms: string[]; // the posting asks, the page only says something like it
      unjudgedDegrees: string[]; // "Degree in ..." the posting asks, when the page names any degree
      extras: ExtraTerm[]; // best evidence first
    }
  | { ok: false; error: string };

const MAX_TEXT_LENGTH = 40_000;
const MAX_TERM_LENGTH = 200;
const MAX_SPAN_TOKENS = 6;
const MAX_LABEL_WORDS = 4;
const MAX_LABEL_LENGTH = 48;
const MAX_ROLE_LENGTH = 60;
const MAX_POSTING_TERMS = 48;
const TARGETS_WANTED = 7;
const MOST_ADDED_TARGETS = 2; // places kept for what a new version added to the page
const FEWEST_TARGETS = 4;
const MOST_DECOYS = 5;
const FEWEST_DECOYS = 3;
export const MOST_EXTRAS = 12;
const HEADER_LINES = 5; // where a resume gives its contact details
const LENGTH_CHOICES = 10; // how many fair decoys to choose from when matching a target's length
const NEARBY_WORDS = 8; // how far apart the words of one idea may stand
const FEWEST_LETTERS_IN_RUN = 6; // shorter words written together can mean something else
const MOST_TERMS_OF_TELLING_WORD = 2; // a word of more known terms than this, as "food", tells none of them

// How far the capital-letter rule reaches, by the length of the matched word.
const GUARD_ALL = Number.POSITIVE_INFINITY;
const GUARD_SHORT = 2;
const GUARD_NONE = 0;

const INVISIBLE_CHARACTERS =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;

type Token = {
  raw: string;
  word: string; // lower case, singular, one spelling
  start: number;
  end: number;
  segment: number; // words between two hard breaks share a segment
  line: number;
  glued: boolean; // joined to the word before by a hyphen or an ampersand
};

type Span = { start: number; length: number };

type Page = {
  text: string;
  tokens: Token[];
  words: Set<string>;
  spans: Map<string, Span[]>; // every run of one to six words, by its key
  running: Page | null; // the same text with its line breaks read as spaces
};

function isWordCharacter(char: string): boolean {
  if (char === "") return false;
  const code = char.charCodeAt(0);
  if (code < 128) {
    return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
  }
  return /[\p{L}\p{N}\p{M}]/u.test(char);
}

function isApostrophe(char: string): boolean {
  return char === "'" || char === "\u2019";
}

function isHyphen(char: string): boolean {
  return char === "-" || char === "\u2010" || char === "\u2011";
}

// "driver's": the 's is not part of the word.
function isPossessive(text: string, at: number): boolean {
  const letter = text.charAt(at + 1);
  return (
    isApostrophe(text.charAt(at)) &&
    (letter === "s" || letter === "S") &&
    !isWordCharacter(text.charAt(at + 2))
  );
}

function singularOf(word: string): string {
  if (word.length <= 3 || unchangedPlurals.has(word)) return word;
  if (word.endsWith("ies") && word.length > 4) return `${word.slice(0, -3)}y`;
  if (/(ch|sh|x|z|ss)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith("s") && !/(ss|us|sis|tis)$/.test(word)) return word.slice(0, -1);
  return word;
}

function normaliseWord(raw: string): string {
  const lower = raw.toLowerCase().replace(/['\u2019]/g, "");
  if (/[+#.]/.test(lower)) return lower;
  const singular = singularOf(lower);
  const respelled = spellings.get(singular);
  if (respelled !== undefined) return respelled;
  return singular.length >= 7 ? singular.replace(/is(e|ed|ing|er|ation|ational)$/, "iz$1") : singular;
}

const compounds = new Map<string, string>(compoundWords);

function tokenise(text: string): Token[] {
  const tokens: Token[] = [];
  let segment = 0;
  let line = 0;
  let glued = false;
  let index = 0;
  while (index < text.length) {
    const char = text.charAt(index);
    const before = text.charAt(index - 1);
    const after = text.charAt(index + 1);
    // ".NET" starts with its dot.
    const startsWithDot =
      char === "." && isWordCharacter(after) && (before === "" || /[\s(,\/]/.test(before));
    if (isWordCharacter(char) || startsWithDot) {
      let end = index + 1;
      while (end < text.length) {
        const inner = text.charAt(end);
        const following = text.charAt(end + 1);
        if (isWordCharacter(inner)) end++;
        else if ((inner === "+" || inner === "#") && !isWordCharacter(following)) end++;
        // "C+E", the lorry licence
        else if (inner === "+" && end === index + 1 && !isWordCharacter(text.charAt(end + 2))) end++;
        else if (inner === "." && isWordCharacter(following)) end++;
        else if (isApostrophe(inner) && isWordCharacter(following) && !isPossessive(text, end)) end++;
        else break;
      }
      const raw = text.slice(index, end);
      const word = normaliseWord(raw);
      const previous = tokens[tokens.length - 1];
      // "how our team works" is not teamwork.
      const isVerb = raw.toLowerCase() === "works";
      const joined =
        previous !== undefined && previous.segment === segment && !isVerb
          ? compounds.get(`${previous.word} ${word}`)
          : undefined;
      if (previous !== undefined && joined !== undefined) {
        previous.raw = text.slice(previous.start, end);
        previous.word = joined;
        previous.end = end;
      } else {
        tokens.push({ raw, word, start: index, end, segment, line, glued });
      }
      glued = false;
      index = isPossessive(text, end) ? end + 2 : end;
      continue;
    }
    if (char === "\n") {
      line++;
      segment++;
      glued = false;
    } else if (char === "&") {
      tokens.push({
        raw: "&",
        word: "and",
        start: index,
        end: index + 1,
        segment,
        line,
        glued: isWordCharacter(before),
      });
      glued = isWordCharacter(after);
    } else if (isHyphen(char) && isWordCharacter(before) && isWordCharacter(after)) {
      glued = true;
    } else if (char === "." && tokens[tokens.length - 1]?.raw === "St") {
      glued = false; // "St. Mary's Hospital" is one name
    } else if (char !== " " && char !== "\r" && char !== "/" && !isApostrophe(char)) {
      segment++;
      glued = false;
    }
    index++;
  }
  return tokens;
}

// A run of words has one key, or two when a hyphen can also be read as no space.
function keysOf(tokens: readonly Token[], start: number, length: number): string[] {
  let spaced = tokens[start]!.word;
  let closed = spaced;
  let hasGlue = false;
  for (let offset = 1; offset < length; offset++) {
    const token = tokens[start + offset]!;
    spaced += ` ${token.word}`;
    closed += token.glued ? token.word : ` ${token.word}`;
    hasGlue ||= token.glued;
  }
  return hasGlue ? [spaced, closed] : [spaced];
}

function tidy(text: string, maxLength: number): string {
  return text.slice(0, maxLength).normalize("NFKC").replace(INVISIBLE_CHARACTERS, "");
}

function ownKeys(term: string): string[] {
  const tokens = tokenise(tidy(term, MAX_TERM_LENGTH));
  if (tokens.length === 0 || tokens.length > MAX_SPAN_TOKENS) return [];
  return keysOf(tokens, 0, tokens.length);
}

type LexiconEntry = {
  category: TermCategory;
  generic: boolean;
  occupations: string[];
};

type RoleGroup = { occupation: string; names: readonly string[] };

// Built on first use: every server function loads this file, and few of them need the lists.
function once<Value>(build: () => Value): () => Value {
  let built: { value: Value } | null = null;
  return () => (built ??= { value: build() }).value;
}

const equivalentKeys = new Map<string, string[]>();
const sameThingKey = new Map<string, string>();
const capitalFirstWords = new Map<string, string>();

for (const group of sameThing) {
  const keys = group.flatMap(ownKeys);
  const first = keys[0];
  if (first === undefined) continue;
  for (const key of keys) {
    equivalentKeys.set(key, keys);
    sameThingKey.set(key, first);
  }
}

for (const term of writtenWithCapitals) {
  const firstWord = tokenise(term)[0]?.raw;
  if (firstWord === undefined) continue;
  for (const key of ownKeys(term)) capitalFirstWords.set(key, firstWord);
}

const wordLists = once(() => {
  const lexicon = new Map<string, LexiconEntry>();
  const roleGroupsByKey = new Map<string, RoleGroup[]>();
  const titleSpellings = new Map<string, string>();

  const add = (
    term: string,
    category: TermCategory,
    occupation: string | null,
    generic: boolean,
  ): void => {
    for (const key of ownKeys(term)) {
      const entry = lexicon.get(key);
      if (entry === undefined) {
        lexicon.set(key, { category, generic, occupations: occupation === null ? [] : [occupation] });
      } else if (occupation !== null && !entry.occupations.includes(occupation)) {
        entry.occupations.push(occupation);
      }
    }
  };

  // When two lists hold the same term, the first to add it wins: titles, then certificates,
  // then general skills, so that "Customer Service" stays general in every line of work.
  for (const occupation of occupations) {
    for (const names of occupation.titles) {
      const group: RoleGroup = { occupation: occupation.id, names };
      for (const name of names) {
        add(name, "title", occupation.id, false);
        for (const key of ownKeys(name)) {
          const groups = roleGroupsByKey.get(key) ?? [];
          groups.push(group);
          roleGroupsByKey.set(key, groups);
          if (!titleSpellings.has(key)) titleSpellings.set(key, name);
        }
      }
    }
  }
  for (const occupation of occupations) {
    for (const term of occupation.certificates) add(term, "certificate", occupation.id, false);
  }
  for (const term of generalSkills) add(term, "skill", null, true);
  for (const occupation of occupations) {
    for (const term of [...occupation.skills, ...occupation.names]) {
      add(term, "skill", occupation.id, false);
    }
  }
  for (const term of degrees) add(term, "degree", null, false);
  for (const term of fieldsOfStudy) add(term, "degree", null, false);
  for (const term of languages) add(term, "language", null, false);

  for (const group of sameThing) {
    const keys = group.flatMap(ownKeys);
    const known = keys.map((key) => lexicon.get(key)).find((entry) => entry !== undefined);
    if (known === undefined) continue;
    for (const key of keys) {
      if (!lexicon.has(key)) lexicon.set(key, known);
    }
  }
  return { lexicon, roleGroupsByKey, titleSpellings };
});

// Every key that means this term, short forms and full forms included.
function keysOfTerm(term: string): string[] {
  const keys = new Set<string>();
  for (const key of ownKeys(term)) {
    keys.add(key);
    for (const other of equivalentKeys.get(key) ?? []) keys.add(other);
  }
  return [...keys];
}

// Two terms with the same identity are one term for the test.
function identityOf(term: string): string | null {
  const key = ownKeys(term)[0];
  return key === undefined ? null : (sameThingKey.get(key) ?? key);
}

function keySet(terms: readonly string[]): Set<string> {
  return new Set(terms.flatMap(keysOfTerm));
}

const plainKeys = once(() => keySet(plainCertificates));
const productKeys = once(() => keySet(occupations.flatMap((occupation) => occupation.names)));
const nameKeys = once(() => new Set([
  ...productKeys(),
  ...keySet(occupations.flatMap((occupation) => occupation.certificates)),
  // The page is in English, whether it says so or not.
  ...keySet(languages.filter((language) => language !== "English")),
]));
const languageKeys = once(() => keySet(languages));
const vagueKeys = once(() => keySet(vagueSkills));
const isImplied = oneOf(impliedSkills);

// Whether a term is a name: a product, a standard, a certificate or a language. A page says a
// name or it does not, while an ability can be told in other words.
// A name the word lists do not know is told by its capitals: "MarketMan", "OESC".
export function isName(term: string): boolean {
  const keys = keysOfTerm(term);
  if (keys.some((key) => plainKeys().has(key)) || /^level \d/i.test(term)) return false;
  if (keys.some((key) => nameKeys().has(key))) return true;
  return !keys.some((key) => wordLists().lexicon.has(key)) && /^\S*(?:[a-z][A-Z]|[A-Z]{3})\S*$/.test(term);
}

function isVague(term: string): boolean {
  return ownKeys(term).some((key) => vagueKeys().has(key) || wordLists().lexicon.get(key)?.generic === true);
}

// A blank line still ends a term. "front-" at the end of a line keeps its hyphen.
function withoutLineBreaks(text: string): string {
  let joined = "";
  for (const line of text.split("\n")) {
    const words = line.trim();
    if (words === "") joined += "\n";
    else joined += /[\p{L}\p{N}][-\u2010\u2011]$/u.test(words) ? words : `${words} `;
  }
  return joined;
}

function readPage(source: string): Page {
  const text = tidy(source, MAX_TEXT_LENGTH);
  return { ...readText(text), running: text.includes("\n") ? readText(withoutLineBreaks(text)) : null };
}

function readText(text: string): Page {
  const tokens = tokenise(text);
  const words = new Set<string>();
  const spans = new Map<string, Span[]>();
  for (let start = 0; start < tokens.length; start++) {
    const first = tokens[start]!;
    words.add(first.word);
    for (let length = 1; length <= MAX_SPAN_TOKENS; length++) {
      const last = tokens[start + length - 1];
      if (last === undefined || last.segment !== first.segment) break;
      for (const key of keysOf(tokens, start, length)) {
        const list = spans.get(key);
        if (list === undefined) spans.set(key, [{ start, length }]);
        else list.push({ start, length });
      }
    }
  }
  return { text, tokens, words, spans, running: null };
}

function labelOf(page: Page, span: Span): string {
  const first = page.tokens[span.start]!;
  const last = page.tokens[span.start + span.length - 1]!;
  return page.text.slice(first.start, last.end).replace(/\s+/g, " ");
}

// "Go" is the language and "go" is not; "IT" is the field and "it" is not.
function writtenAsName(page: Page, span: Span, firstWord: string): boolean {
  const first = page.tokens[span.start]!;
  const next = page.tokens[span.start + span.length];
  if (first.glued || next?.glued === true) return false;
  // "Go through the wording"
  if (firstWord === "Go" && /^(?:through|over|to|into|out|on|the|beyond|from|back|above|round|around|live)$/.test(next?.raw ?? "")) {
    return false;
  }
  // "John R. Smith" is an initial.
  if (firstWord.length === 1 && page.text.charAt(first.end) === ".") return false;
  // "Excel" needs its capital; "IT" and "BEd" need their exact letters.
  if (/^\p{Lu}\p{Ll}+$/u.test(firstWord)) return /^\p{Lu}/u.test(first.raw);
  return first.raw === firstWord || first.raw === `${firstWord}s`;
}

type SpanTest = (span: Span) => boolean;

// The first place the page says one of these keys. `guardUpTo` limits the capital-letter rule
// to matched words of that length or shorter.
function findOnPage(
  page: Page,
  keys: readonly string[],
  guardUpTo: number,
  counts: SpanTest = () => true,
): Span | null {
  let best: Span | null = null;
  for (const key of keys) {
    const firstWord = key.length <= guardUpTo ? capitalFirstWords.get(key) : undefined;
    for (const span of page.spans.get(key) ?? []) {
      if (best !== null && span.start >= best.start) break;
      if ((firstWord === undefined || writtenAsName(page, span, firstWord)) && counts(span)) {
        best = span;
        break;
      }
    }
  }
  return best;
}

// Whether the page says one of these keys, on one line or broken over two.
function pageSays(page: Page, keys: readonly string[], guardUpTo: number): boolean {
  if (findOnPage(page, keys, guardUpTo) !== null) return true;
  return page.running !== null && findOnPage(page.running, keys, guardUpTo) !== null;
}

type Found = Span & {
  identity: string;
  category: TermCategory;
  generic: boolean;
  occupations: readonly string[];
  fromLexicon: boolean;
};

type Candidate = CandidateTerm & Span & { identity: string; occupations: readonly string[] };

function isCapitalised(token: Token): boolean {
  return /^\p{Lu}/u.test(token.raw);
}

// How many capitalised words follow `from` without a break.
function namesAfter(tokens: readonly Token[], from: number, limit: number): number {
  const segment = tokens[from - 1]?.segment;
  let count = 0;
  while (count < limit) {
    const token = tokens[from + count];
    if (token === undefined || token.segment !== segment || !isCapitalised(token)) break;
    count++;
  }
  return count;
}

function namesBefore(tokens: readonly Token[], index: number, limit: number): number {
  const segment = tokens[index]?.segment;
  let count = 0;
  while (count < limit) {
    const token = tokens[index - count - 1];
    if (token === undefined || token.segment !== segment || !isCapitalised(token)) break;
    // The article of "A High School Diploma" goes, the grade of "A Grade Licence" stays.
    if (/^(?:an?|the)$/i.test(token.word) && !/^(?:grade|class|level)$/i.test(tokens[index - count]!.word)) break;
    count++;
  }
  return count;
}

// The whole segment this word sits in, or null when it is longer than `limit` words.
function segmentAround(tokens: readonly Token[], index: number, limit: number): Span | null {
  const segment = tokens[index]!.segment;
  let start = index;
  let end = index;
  while (tokens[start - 1]?.segment === segment && end - start < limit) start--;
  while (tokens[end + 1]?.segment === segment && end - start < limit) end++;
  return end - start < limit ? { start, length: end - start + 1 } : null;
}

// "Royal College of Nursing", "Acme Widgets Ltd": the name around an organisation word.
function organisationAround(tokens: readonly Token[], head: number): Span | null {
  const segment = tokens[head]!.segment;
  let start = head;
  while (start > 0 && head - start < 4) {
    const token = tokens[start - 1]!;
    if (token.segment !== segment) break;
    const connector = nameConnectors.has(token.word);
    // On a page in capitals, "AT" and "IN" still end a name.
    if (!connector && (!isCapitalised(token) || smallWords.has(token.word))) break;
    start--;
  }
  while (start < head && nameConnectors.has(tokens[start]!.word)) start++;
  let end = head;
  const linking = tokens[head + 1];
  if (linking !== undefined && linking.word === "of" && linking.segment === segment) {
    end += 1 + namesAfter(tokens, head + 2, 2);
    if (end === head + 1) end = head;
  }
  return start === head && end === head ? null : { start, length: end - start + 1 };
}

// A whole segment beside a job title on the same line: "Tesco, Sales Assistant, 2019 to 2021".
function looksLikeEmployer(
  tokens: readonly Token[],
  range: Span,
  inLexicon: readonly boolean[],
): boolean {
  const last = range.start + range.length - 1;
  let knownWords = 0;
  for (let index = range.start; index <= last; index++) {
    const token = tokens[index]!;
    const atEdge = index === range.start || index === last;
    const connector = !atEdge && nameConnectors.has(token.word);
    if (!connector && !isCapitalised(token)) return false;
    if (notOrganisations.has(token.word) || /\d/.test(token.raw)) return false;
    if (inLexicon[index] === true) knownWords++;
  }
  // "Greenbank Logistics" is an employer; "Customer Service" alone is a skill.
  if (knownWords === range.length) return false;
  if (range.length === 1 && tokens[range.start]!.raw.length <= 2) return false;
  // "Chicago, IL" is a place.
  const next = tokens[last + 1];
  const isStateCode =
    next !== undefined && next.line === tokens[last]!.line && /^[A-Z]{2}$/.test(next.raw);
  return !isStateCode || segmentAround(tokens, last + 1, 1) === null;
}

// "QuickBooks", "ServiceNow", "NHS": a tool or an employer the word lists do not know.
function looksLikeProductName(token: Token, lineHasLowerCase: boolean): boolean {
  const raw = token.raw;
  if (/^[A-Za-z0-9]+$/.test(raw) && /[a-z][A-Z]/.test(raw)) {
    return !/^(Mc|Mac|De|Di|La|Le|Van|Du|O)[A-Z]/.test(raw);
  }
  return /^[A-Z]{3,6}$/.test(raw) && !ignoredAcronyms.has(raw) && lineHasLowerCase;
}

// The words of a name at the top of a resume, so that "Sarah Baker" is not read as a baker.
function nameAtTop(tokens: readonly Token[], found: readonly Found[]): Span | null {
  if (tokens.length === 0) return null;
  const top = segmentAround(tokens, 0, MAX_LABEL_WORDS);
  if (top === null || top.length < 2) return null;
  for (let index = 0; index < top.length; index++) {
    if (!/^\p{Lu}[\p{L}.]*$/u.test(tokens[index]!.raw)) return null;
  }
  const holdsLongTerm = found.some(
    (item) => item.fromLexicon && item.length >= 2 && item.start < top.length,
  );
  return holdsLongTerm ? null : top;
}

const SITE = /^(?:github|gitlab|linkedin)$/i;
const STUDIED_BEFORE =
  /\b(?:BA|B\.A|MA|M\.A|BSc|degree|GCSEs?|A[- ]levels?|learn(?:ing)?|teach(?:ing)?|taught|stud(?:y|ied|ying))\b[^\n;|]{0,30}$/i;

// "no downtime using Kubernetes" denies the downtime. "no experience with Kubernetes" is not praise.
const PRAISE =
  /\b(?:no|without|zero|lack(?:s|ed|ing)?|hardly any|barely any) (?!(?:\w+ )?(?:experience|knowledge|exposure|background|training)\b)[^\n.;,]{0,40}?\b(?:using|in|with|across|on|for|through|via|by|from)\b/gi;

// Which places on a resume claim what they name. "Not done any heat pump work" and "learning
// English" do not, nor does "github:" or "Montreal QC" among the contact details.
function claimsOn(page: Page): SpanTest {
  const { text, tokens } = page;
  const denied = new Uint8Array(text.length);
  // A denial goes on over a line break inside a sentence.
  const sentences = text.replace(/\n(?=\p{Ll})/gu, " ").replace(PRAISE, (words) => words.slice(0, -1) + ";");
  for (const [start, end] of deniedRanges(sentences, inWordLists)) denied.fill(1, start, end);
  // The "BI" of "Power BI" is no state code.
  const inLongerTerm = new Set<number>();
  for (const [key, spans] of page.spans) {
    if (!wordLists().lexicon.has(key)) continue;
    for (const { start, length } of spans) {
      for (let offset = 0; length > 1 && offset < length; offset++) inLongerTerm.add(start + offset);
    }
  }
  const claimed = tokens.map((token, index) => {
    if (denied[token.start] === 1) return false;
    if (languageKeys().has(token.word)) {
      const before = text.slice(Math.max(0, token.start - 45), token.start);
      return !STUDIED_BEFORE.test(before.replace(/(,|:|\b(?:including|in|and|of))\n/g, "$1 "));
    }
    if (SITE.test(token.raw)) return token.line >= HEADER_LINES && !/[:/]/.test(text.charAt(token.end));
    const before = tokens[index - 1];
    const isPlaceCode =
      token.line < HEADER_LINES &&
      /^[A-Z]{2}$/.test(token.raw) &&
      !inLongerTerm.has(index) &&
      before?.segment === token.segment &&
      isCapitalised(before) &&
      !wordLists().lexicon.has(before.word);
    return !isPlaceCode;
  });
  return ({ start, length }) => claimed.slice(start, start + length).every(Boolean);
}

// `claims` is given for a resume, which starts with a person's name. A posting has neither.
function candidatesOn(page: Page, claims: SpanTest | null): Candidate[] {
  const { tokens } = page;
  let found: Found[] = [];
  const inLexicon = new Array<boolean>(tokens.length).fill(false);
  const inProduct = new Array<boolean>(tokens.length).fill(false);

  for (const [key, spans] of page.spans) {
    const entry = wordLists().lexicon.get(key);
    if (entry === undefined) continue;
    const firstWord = capitalFirstWords.get(key);
    for (const span of spans) {
      if (firstWord !== undefined && !writtenAsName(page, span, firstWord)) continue;
      found.push({
        start: span.start,
        length: span.length,
        identity: sameThingKey.get(key) ?? key,
        category: entry.category,
        generic: entry.generic,
        occupations: entry.occupations,
        fromLexicon: true,
      });
      for (let offset = 0; offset < span.length; offset++) {
        inLexicon[span.start + offset] = true;
        if (productKeys().has(key)) inProduct[span.start + offset] = true;
      }
    }
  }

  const addByRule = (start: number, wanted: number, category: TermCategory): void => {
    let length = Math.min(wanted, MAX_LABEL_WORDS);
    while (length > 0 && nameConnectors.has(tokens[start + length - 1]!.word)) length--;
    if (length === 0) return;
    found.push({
      start,
      length,
      identity: keysOf(tokens, start, length)[0]!,
      category,
      generic: false,
      occupations: [],
      fromLexicon: false,
    });
  };

  const linesWithLowerCase = new Set<number>();
  for (const token of tokens) {
    if (/\p{Ll}/u.test(token.raw)) linesWithLowerCase.add(token.line);
  }

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    if (!isCapitalised(token)) continue;
    // "Looker Studio" is not a studio.
    if (organisationWords.has(token.word) && inProduct[index] !== true) {
      const span = organisationAround(tokens, index);
      if (span !== null) addByRule(span.start, span.length, "organisation");
    }
    if (certificateLeads.has(token.word)) {
      const names = namesAfter(tokens, index + 1, 3);
      if (names > 0) addByRule(index, names + 1, "certificate");
    }
    if (certificateWords.has(token.word)) {
      const names = namesBefore(tokens, index, 3);
      if (names > 0) addByRule(index - names, names + 1, "certificate");
    }
    const next = tokens[index + 1];
    if (studyWords.has(token.word) && next?.word === "in" && next.segment === token.segment) {
      const names = namesAfter(tokens, index + 2, 3);
      const isDegree = token.word === "degree" || token.word === "diploma";
      const linking = tokens[index + 2 + names];
      const goesOn =
        linking?.word === "and" && linking.segment === token.segment && namesAfter(tokens, index + 3 + names, 1) > 0;
      // A longer name would be cut short: "Certificate in Special Care", "Diploma in Health and Safety".
      // With its level a name may be too long. "Postgraduate Certificate" is then found by the rule above.
      let start = index;
      if (certificateWords.has(token.word)) {
        while (tokens[start - 1]?.segment === token.segment && levelWords.has(tokens[start - 1]!.word)) start--;
      }
      const length = index - start + names + 2;
      if (!goesOn && (names === 1 || names === 2) && length <= MAX_LABEL_WORDS) {
        addByRule(start, length, isDegree ? "degree" : "certificate");
      }
    }
    // "ISO 27001", "SOC 2"
    if (standardsBodies.has(token.raw) && next !== undefined && next.segment === token.segment) {
      const isYear = /^(19|20)\d\d$/.test(next.raw);
      if (/^\d+(\.\d+)*$/.test(next.raw) && !isYear) addByRule(index, 2, "skill");
    }
    // "AAT Level 3", "Level 3 Diploma"
    if (token.word === "level" && next !== undefined && next.segment === token.segment && /^\d$/.test(next.raw)) {
      const award = tokens[index - 1];
      const known = award === undefined ? undefined : wordLists().lexicon.get(award.word)?.category;
      const isAward = known === "certificate" || known === "degree";
      if (isAward && award?.segment === token.segment) addByRule(index - 1, 3, "certificate");
      const kind = tokens[index + 2];
      if (kind !== undefined && kind.segment === token.segment && certificateWords.has(kind.word)) {
        addByRule(index, 3, "certificate");
      }
    }
    if (inLexicon[index] !== true && looksLikeProductName(token, linesWithLowerCase.has(token.line))) {
      // "GPD Heating" is one name.
      let length = 1;
      if (claims !== null && /^[A-Z]+$/.test(token.raw)) {
        const capitalised = namesAfter(tokens, index + 1, 2);
        while (length <= capitalised && inLexicon[index + length] !== true) length++;
      }
      addByRule(index, length, "name");
    }
  }

  for (const title of found.filter((item) => item.category === "title")) {
    if (inProduct[title.start] === true) continue; // "LinkedIn Recruiter"
    const first = tokens[title.start]!;
    const at = tokens[title.start + title.length];
    if (at !== undefined && at.word === "at" && at.segment === first.segment) {
      const names = namesAfter(tokens, title.start + title.length + 1, MAX_LABEL_WORDS);
      if (names > 0) addByRule(title.start + title.length + 1, names, "organisation");
    }
    const own = segmentAround(tokens, title.start, 5);
    if (own === null) continue;
    const employerAt = (index: number): Span | null => {
      const neighbour = tokens[index];
      if (neighbour === undefined || neighbour.line !== first.line) return null;
      const range = segmentAround(tokens, index, MAX_LABEL_WORDS);
      if (range === null || !looksLikeEmployer(tokens, range, inLexicon)) return null;
      // "RN (Adult)" and "Cook for 9 years. Line, then lead line" name no employer.
      const between = page.text.slice(tokens[range.start - 1]?.end ?? 0, tokens[range.start]!.start);
      return range.start > title.start && /[(.]/.test(between) ? null : range;
    };
    let employer = employerAt(own.start - 1);
    // "Zentrova Labs, Bengaluru: Recruiter" gives the place second.
    for (let outer = employer; outer !== null; outer = employerAt(outer.start - 1)) employer = outer;
    employer ??= employerAt(own.start + own.length);
    if (employer !== null) addByRule(employer.start, employer.length, "organisation");
  }

  if (claims !== null) {
    found = found.filter(claims);
    const name = nameAtTop(tokens, found);
    if (name !== null) found = found.filter((item) => item.start >= name.length);
  }

  // Longer terms win; at equal length the word lists win over the rules.
  found.sort(
    (a, b) =>
      b.length - a.length || Number(b.fromLexicon) - Number(a.fromLexicon) || a.start - b.start,
  );
  const taken = new Array<boolean>(tokens.length).fill(false);
  const kept = found.filter((item) => {
    for (let offset = 0; offset < item.length; offset++) {
      if (taken[item.start + offset] === true) return false;
    }
    for (let offset = 0; offset < item.length; offset++) taken[item.start + offset] = true;
    return true;
  });
  kept.sort((a, b) => a.start - b.start);

  const byIdentity = new Map<string, Candidate>();
  for (const item of kept) {
    const label = labelOf(page, item);
    if (label.length > MAX_LABEL_LENGTH || label.split(" ").length > MAX_LABEL_WORDS) continue;
    const earlier = byIdentity.get(item.identity);
    if (earlier === undefined) {
      byIdentity.set(item.identity, {
        label,
        category: item.category,
        generic: item.generic,
        offset: tokens[item.start]!.start,
        start: item.start,
        length: item.length,
        identity: item.identity,
        occupations: item.occupations,
      });
    } else if (!/^\p{Lu}/u.test(earlier.label) && /^\p{Lu}/u.test(label)) {
      // A heading says it better than a sentence does: "Sales Associate" over "sales associate".
      earlier.label = label;
      earlier.start = item.start;
      earlier.length = item.length;
    }
  }
  return [...byIdentity.values()];
}

// Drops the pieces of a known term that a line break cut in two: "Administrator" under
// "Certified Kubernetes". A piece that also stands alone elsewhere is kept.
function withoutFragments(page: Page, candidates: Candidate[]): Candidate[] {
  if (page.running === null) return candidates;
  const running = candidatesOn(page.running, claimsOn(page.running));
  const whole = new Set(running.map((candidate) => candidate.identity));
  const own = new Set(candidates.map((candidate) => candidate.identity));
  const broken = running
    .filter(({ identity }) => wordLists().lexicon.has(identity) && !own.has(identity))
    .map(({ label }) => readPage(label));
  return candidates.filter(
    ({ label, identity }) =>
      whole.has(identity) || !broken.some((term) => findOnPage(term, keysOfTerm(label), GUARD_NONE) !== null),
  );
}

// Terms a reader could remember from this text, in the order the text gives them.
// A resume starts with a name, which is skipped; a posting does not.
export function candidateTerms(text: string, kind: "resume" | "posting"): CandidateTerm[] {
  const page = readPage(text);
  return candidatesOn(page, kind === "resume" ? claimsOn(page) : null).map(
    ({ label, category, generic, offset }) => ({ label, category, generic, offset }),
  );
}

// Job titles, skills, tools, qualifications, languages, employers and schools in resume text.
// Labels are one to four words, written as the text writes them, each once.
export function termsFromText(text: string): string[] {
  return candidateTerms(text, "resume").map((term) => term.label);
}

// Which of these terms the text says, as whole words. Case, plural, hyphen and the short forms
// in the word lists do not matter, except that a term which is also an ordinary word
// ("IT", "Excel") must be written with its capitals. A term may break over two lines.
// Reads the first 40,000 characters.
export function matchTerms(terms: readonly string[], text: string): string[] {
  const page = readPage(text);
  return terms.filter((term) => pageSays(page, keysOfTerm(term), GUARD_ALL));
}

function contentWords(term: string): string[] {
  return tokenise(tidy(term, MAX_TERM_LENGTH))
    .map((token) => token.word)
    .filter((word) => !smallWords.has(word));
}

// Tests whether a term is in this list, under any of its names.
export function oneOf(list: readonly string[]): (term: string) => boolean {
  const identities = new Set(list.map(identityOf));
  return (term) => identities.has(identityOf(term));
}

export function inWordLists(term: string): boolean {
  return ownKeys(term).some((key) => wordLists().lexicon.has(key));
}

// Leaves out a term that a longer one already says: "marketing" beside "digital marketing".
// The name of a tool stays: "SQL" and "SQL Server" are two things. "AI" and "APIs" are not tools.
export function withoutRepeats(terms: readonly string[]): string[] {
  const read = terms.map((term) => {
    const key = ownKeys(term)[0] ?? "";
    const isTool =
      /^\p{Lu}/u.test(term) && !/^(?:ai|api)$/.test(key) && wordLists().lexicon.get(key)?.occupations.includes("software") === true;
    return { term, isTool, words: ` ${contentWords(term).join(" ")} ` };
  });
  return read
    .filter(
      ({ isTool, words }) =>
        isTool || !read.some((other) => other.words.length > words.length && other.words.includes(words)),
    )
    .map(({ term }) => term);
}

// What ends one piece of a sentence. A word of memory or doubt ends a denial too: "not sure, Excel",
// "can't remember, Excel" and "without a doubt Excel" deny nothing.
const PIECE_END =
  /(?:, ?)?\b(?:and|or|nor|but|though|although|however|except|besides|apart from|other than|instead|only|just|bad|because|maybe|perhaps|while|where|which|whose|remember|recall|know|sure|certain|catch|get|got|read|doubt|idea|clue|i (?:saw|think|noticed))\b|[,;!?\n]|:(?! ?no\b)|\.(?!\w)|\s[-\u2013\u2014]\s/gi;

// "no Excel", "didn't see ACCA", and the six words after it, but not "no-code" or "no 1"
const DENIAL =
  /\b(?:no(?!\.? ?\d| (?:more|less) than)|not|never|without|lack(?:s|ed|ing)?|hardly any|barely any|none|nothing|neither|cannot|\w+n't|(?:did|do|does|was|were|is|are|has|have|had|ca|could|would)nt)\b(?![-\u2010\u2011])((?: +[^ ]+){0,6})/gi;

// "Not sure about Excel", "I forgot whether Excel was there"
const DOUBT =
  /(?:(?:\bnot|n't) (?:sure|certain|know|remember|recall)|\b(?:unsure|uncertain|forg[eo]t|no idea)) (?:about|if|whether)(?: +(?!(?:and|but|or|i)\b)[^ ,;.!?\n]+){1,6}/gi;

// "Excel wasn't there", "ACCA not present", "ACCA was missing", "Forklift: no"
const NAMED_AS_ABSENT =
  /^(.*?)(?:\b(?:(?:was|is|were|are)(?:n't|nt| not)|not) (?:there|mentioned|listed|shown|seen|included|present|anywhere|my thing|on (?:it|the page))\b|(?: (?:was|is|were|are))? (?:missing|absent)\b|: ?no *$)/i;

// The parts of a text that say something is not there, as pairs of start and end. A list goes on
// only from one known term to the next: "no Python, SQL or Java", but not "no photo, SQL or Java".
// In doubt nothing is denied: a memory that is not credited cannot be repaired.
function deniedRanges(text: string, isKnown: (term: string) => boolean): [number, number][] {
  const plain = text.replaceAll("\u2019", "'");
  const pieces: { start: number; end: number; joiner: string }[] = [];
  let start = 0;
  let joiner = "";
  for (const { 0: mark, index } of plain.matchAll(PIECE_END)) {
    pieces.push({ start, end: index, joiner });
    start = index + mark.length;
    joiner = mark.replace(/^, ?(?=\w)/, "").toLowerCase();
  }
  pieces.push({ start, end: plain.length, joiner });

  const isTerm = (words: string): boolean =>
    isKnown(words.trim().replace(/^(?:an?|the|any|some|his|her) /i, ""));
  const isBareTerm = (index: number): boolean => {
    const piece = pieces[index];
    return piece !== undefined && isTerm(plain.slice(piece.start, piece.end));
  };
  const denied: [number, number][] = [];
  for (const { 0: doubt, index } of plain.matchAll(DOUBT)) denied.push([index, index + doubt.length]);
  pieces.forEach((piece, index) => {
    const said = plain.slice(piece.start, piece.end);
    const absent = NAMED_AS_ABSENT.exec(said);
    if (absent !== null) {
      let first = index;
      // "Excel and Word were missing"
      if (/ (?:were|are)\b/i.test(absent[0]) && isTerm(absent[1]!)) {
        while (/^(?:,|and|or)$/.test(pieces[first]!.joiner) && isBareTerm(first - 1)) first--;
      }
      denied.push([pieces[first]!.start, piece.start + absent[0].length]);
    }
    for (const match of said.matchAll(DENIAL)) {
      const at = piece.start + match.index;
      let end = at + match[0].length;
      const words = match[1]!.trim().split(/ +/);
      const endsInTerm =
        plain.slice(end, piece.end).trim() === "" &&
        words.some((_, from) => isTerm(words.slice(from).join(" ")));
      for (let next = index + 1; endsInTerm && isBareTerm(next); next++) {
        const { joiner: before, end: listEnd } = pieces[next]!;
        if (!/^(?:,|or|nor)$/.test(before)) break;
        if (before !== ",") end = listEnd;
      }
      denied.push([at, end]);
    }
  });
  return denied;
}

// What a person wrote, without the things they say were not on the page.
export function withoutDenied(text: string, terms: readonly string[]): string {
  const isTested = oneOf(terms);
  // "rota plans" denies "Rota planning", as it would name it.
  const forms = new Set(terms.map(lettersOf).filter(({ length }) => length >= FEWEST_LETTERS_IN_RUN));
  const names = new Set(terms.filter(isJoinedName).map(wordsTogether));
  const isTerm = (term: string): boolean =>
    inWordLists(term) || isTested(term) || forms.has(lettersOf(term)) || names.has(wordsTogether(term));
  const characters = text.split("");
  for (const [start, end] of deniedRanges(text, isTerm)) {
    characters.fill(";", start, end);
  }
  return characters.join("");
}

// "I saw food", "there was some food"
const BEFORE_A_MEMORY =
  /^.*\b(?:saw|see|seen|remember|recall|noticed|read|think|was|were|had|has|about|like|the|an?|some|something)\s+/i;

// Speech to text can write "food, hygiene" for "food hygiene". Only whole pieces are joined, so
// that "patient care, planning" does not say "care planning".
function keysAcrossCommas(text: string): Set<string> {
  const pieces = text.split(/,| and /i);
  return new Set(
    pieces.flatMap((piece, index) => {
      const first = piece.replace(BEFORE_A_MEMORY, "");
      const next = pieces[index + 1];
      const isOneWord = (part: string): boolean => /^\s*[^\s;.]+\s*\.?\s*$/.test(part);
      return next !== undefined && isOneWord(first) && isOneWord(next) ? ownKeys(`${first} ${next}`) : [];
    }),
  );
}

// "forecasting" and "forecasts" become one word. "engineering" and "engineer" stay two, as the second is
// a person, and so do "marketing" and "market", or "training" and "train".
function withoutIng(word: string): string {
  const base = word.replace(/^(.{3,})ing$/, "$1");
  if (base !== word && (/^(?:account|build|counsell?|market|shipp?|train)$/.test(base)|| personNouns.has(base) || personNouns.has(`${base}e`))) {
    return word;
  }
  return base.replace(/^(.{4,})e$/, "$1").replace(/([b-df-hj-np-tv-z])\1$/, "$1");
}

type Run = Span & {
  words: string[]; // without the small ones
  letters: string; // those words together, in one form: "cashflowforecast"
};

// Every run of one to six words between two breaks.
function runsIn(tokens: readonly Token[]): Run[] {
  const runs: Run[] = [];
  tokens.forEach((first, start) => {
    if (smallWords.has(first.word)) return;
    let words: string[] = [];
    let letters = "";
    for (let index = start; words.length < MAX_SPAN_TOKENS && tokens[index]?.segment === first.segment; index++) {
      const { word } = tokens[index]!;
      if (smallWords.has(word)) continue;
      words = [...words, word];
      letters += withoutIng(word);
      runs.push({ start, length: index - start + 1, words, letters });
    }
  });
  return runs;
}

function lettersOf(term: string): string {
  return contentWords(term).map(withoutIng).join("");
}

// "SketchUp", "AutoCAD": one word with a capital inside, which people also type as two.
// "customer service now" is no ServiceNow, and "one note" is no OneNote.
function isJoinedName(term: string): boolean {
  return /^(?!One[A-Z])[A-Za-z]*[a-z][A-Z][A-Za-z]*(?<!Now)$/.test(term) && term.length >= FEWEST_LETTERS_IN_RUN;
}

function wordsTogether(term: string): string {
  return contentWords(term).join("");
}

// Words that may stand between the parts of a term: "care of wounds", "a hospital called Wexcombe General".
const BETWEEN_PARTS = new Set(
  "of for in on at by to with and or the a an called named some several many various".split(" "),
);

// Whether all these words belong to one thing. A pair may share a word, so "accounts payable and
// receivable" names both. A "personal statement and a driving licence" is no "Personal Licence".
function standTogether(tokens: readonly Token[], words: readonly string[]): boolean {
  return tokens.some((first, start) => {
    if (!words.includes(first.word)) return false;
    const missing = new Set(words);
    let others = 0;
    let isPair = false;
    for (let index = start; tokens[index]?.segment === first.segment; index++) {
      const { word } = tokens[index]!;
      missing.delete(word);
      if (missing.size === 0) return others === 0 || (others === 1 && isPair);
      if (word === "and" || word === "or") isPair = true;
      if (!words.includes(word) && !BETWEEN_PARTS.has(word)) others++;
      if (others > 1) return false;
    }
    return false;
  });
}

const JOB_LEVEL = /^(?:registered|senior|head|lead|junior) (?=\S+ \S)/i;
const jobLevels = [
  "registered", "senior", "head", "lead", "junior", "principal", "trainee", "student", "assistant", "deputy",
  "associate", "graduate", "apprentice", "intern", "chief",
];

// Which of these terms a person named in their own words. Lower case counts, and so does
// naming every word of a term in another order, or "cashflow forecasts" for "cash flow forecasting".
// "sketch up" names "SketchUp", and "vet nurse" names "Registered Veterinary Nurse".
// What they say was not there is not named.
export function namedTerms(terms: readonly string[], text: string): string[] {
  const said = withoutDenied(text, terms);
  const page = readPage(said);
  const rejoined = keysAcrossCommas(said);
  const { tokens } = page.running ?? page;
  const allRuns = runsIn(tokens);
  const runs = new Set(allRuns.map(({ letters }) => letters));
  // Without the runs that skip a small word: "java or script" is no JavaScript.
  const joined = new Set(allRuns.filter(({ words, length }) => words.length === length).map(({ words }) => words.join("")));
  const isNamed = (term: string): boolean => {
    const keys = keysOfTerm(term);
    if (pageSays(page, keys, GUARD_SHORT) || keys.some((key) => rejoined.has(key))) return true;
    if (isJoinedName(term) && joined.has(wordsTogether(term))) return true;
    const words = contentWords(term);
    if (words.length < 2) return false;
    const letters = lettersOf(term);
    if (letters.length >= FEWEST_LETTERS_IN_RUN && runs.has(letters)) return true;
    if (words.some((word) => word.length < 3)) return false;
    return standTogether(tokens, words);
  };
  return terms.filter((term) => {
    if (isNamed(term)) return true;
    const job = term.replace(JOB_LEVEL, "");
    // "junior data engineer" does not name "Senior Data Engineer".
    return job !== term && isJobTitle(term) && isNamed(job) && !jobLevels.some((level) => isNamed(`${level} ${job}`));
  });
}

// In how many known terms each word stands.
const termsPerWord = once(() => {
  const terms = new Map<string, Set<string>>();
  for (const key of wordLists().lexicon.keys()) {
    const term = sameThingKey.get(key) ?? key;
    for (const word of key.split(" ").map(withoutIng)) terms.set(word, (terms.get(word) ?? new Set<string>()).add(term));
  }
  return new Map([...terms].map(([word, { size }]) => [word, size]));
});
const wordsThatTellNothing = once(
  () => new Set([...looseWords, ...everydayWords, ...companyForms, ...organisationWords, ...certificateWords].map(lettersOf)),
);

function isTelling(word: string): boolean {
  if (word.length < 3) return false;
  if (isName(word) && !capitalFirstWords.has(word)) return true;
  const form = withoutIng(word);
  if (/\d|ed$/.test(word) || isOrdinaryWord(word) || isOrdinaryWord(form)) return false;
  return !wordsThatTellNothing().has(form) && (termsPerWord().get(form) ?? 0) <= MOST_TERMS_OF_TELLING_WORD;
}

// The words that set a term apart: "triage" in "telephone triage", none in "stakeholder management".
// Beside a name that no list knows, a known word tells little: "parcels" in "Quillmere Parcels".
function tellingWords(term: string): Set<string> {
  const telling = contentWords(term).filter(isTelling);
  const unknown = telling.filter((word) => !termsPerWord().has(withoutIng(word)));
  return new Set(unknown.length > 0 ? unknown : telling);
}

// "software" may speak of the whole job and not of "Software Engineer".
function isJobTitle(term: string): boolean {
  const known = ownKeys(term).map((key) => wordLists().lexicon.get(key)).find((entry) => entry !== undefined);
  return known === undefined ? personNouns.has(contentWords(term).at(-1) ?? "") : known.category === "title";
}

// Which of these terms a person did not name but wrote a telling part of: "month-end" of "month-end
// close". A part that another of the terms holds too counts for neither. In doubt a term is left out.
export function partlyNamedTerms(terms: readonly string[], text: string): string[] {
  const named = new Set(namedTerms(terms, text));
  const partsOf = terms.map((term) => runsIn(tokenise(term)));
  // The parts are tested too, so that "no Xero, SQL or month-end" denies all three.
  const page = readPage(withoutDenied(text, [...terms, ...partsOf.flat().map(({ words }) => words.join(" "))]));
  const { tokens, spans } = page.running ?? page;
  const said = runsIn(tokens);
  const tested = keySet(terms);
  // "basic life support" is another term, and no part of "Immediate Life Support".
  const known = [...spans].flatMap(([key, places]) =>
    wordLists().lexicon.has(key) || tested.has(key)
      ? places.map(({ start, length }) => ({ start, end: start + length, letters: lettersOf(key) }))
      : [],
  );
  return terms.filter((term, index) => {
    if (named.has(term) || contentWords(term).length < 2 || isJobTitle(term)) return false;
    const telling = tellingWords(term);
    const own = new Set(partsOf[index]!.map(({ letters }) => letters));
    const ofOthers = new Set(partsOf.flatMap((parts, at) => (at === index ? [] : parts.map(({ letters }) => letters))));
    return partsOf[index]!.some(({ words, letters }) => {
      if (letters === lettersOf(term) || ofOthers.has(letters)) return false;
      // Without a telling word, two words together still tell: "life support", but not "customer service".
      const tells = telling.size > 0 ? words.some((word) => telling.has(word)) : words.length > 1 && !isVague(words.join(" "));
      if (!tells) return false;
      return said.some(
        (run) =>
          run.letters === letters &&
          (words.length > 1 || run.words.length === 1) &&
          !known.some(
            ({ start, end, letters: longer }) =>
              start <= run.start && end >= run.start + run.length && !own.has(longer),
          ),
      );
    });
  });
}

// "nurse" and "nursing", "sql" and "mysql", "java" and "javascript".
function sameWordFamily(word: string, pageWord: string): boolean {
  if (word === pageWord) return true;
  if (word.length < 3 || pageWord.length < 3) return false;
  const short = word.length <= pageWord.length ? word : pageWord;
  const long = short === word ? pageWord : word;
  if (long.startsWith(short) || long.endsWith(short)) return short === word || short.length >= 4;
  const needed = Math.max(4, short.length - 2);
  return short.length >= needed && long.slice(0, needed) === short.slice(0, needed);
}

// "wiring" and "wired" have one stem, and so have "lead" and "led".
function stemOf(word: string): string {
  let stem = irregularForms.get(word) ?? word;
  for (;;) {
    const shorter = stem
      .replace(
        /^(?:(.{4,}?)(?:ation|ment|ion|or|ist|ant|ance|ate|at|ive|al|ly|ship|ness)|(.{3,}?)(?:ing|ed|er|e|y|i))$/,
        "$1$2",
      )
      .replace(/([b-df-hj-np-tv-z])\1$/, "$1");
    if (shorter === stem) return stem;
    stem = shorter;
  }
}

function stemsOf(term: string): string[] {
  return contentWords(term).map(stemOf);
}

type Sign = {
  keys: string[];
  stems: string[]; // empty when only the exact words count
};

// `anyForm`: the words also count in another order or form.
function signOf(phrase: string, anyForm: boolean): Sign {
  const keys = keysOfTerm(phrase);
  return { keys, stems: anyForm && !keys.some((key) => capitalFirstWords.has(key)) ? stemsOf(phrase) : [] };
}

// A term under any of its names, and in any order and form of its words.
function namesOfIdea(term: string): string[] {
  return [`${identityOf(term)}`, `~${stemsOf(term).sort().join(" ")}`];
}

const ideas = once((): { signs: Sign[]; covers: string[] }[] => [
  ...closeTerms.map((terms) => ({
    signs: terms.map((term) => signOf(term, true)),
    covers: terms.flatMap(namesOfIdea),
  })),
  ...suggestions.map(({ seen, suggests }) => ({
    signs: seen.map((phrase) =>
      signOf(phrase, !/\p{Lu}/u.test(phrase) && !phrase.split(" ").some((word) => smallWords.has(word))),
    ),
    covers: suggests.flatMap(namesOfIdea),
  })),
]);
const looseStems = once(() => new Set(looseWords.flatMap(stemsOf)));
const everydayStems = once(() => new Set([...everydayWords, ...companyForms].flatMap(stemsOf)));

// Tests whether the page says or suggests a term in other words, so that calling it absent could
// be wrong. Meant to say yes too often: a missing decoy costs less than an unfair one.
function suggestedBy(page: Page): (term: string) => boolean {
  const readings = [page, ...(page.running === null ? [] : [page.running])].map(({ tokens }) => {
    const stems = tokens.map((token) => stemOf(token.word));
    const places = new Map<string, number[]>();
    stems.forEach((stem, index) => {
      const list = places.get(stem);
      if (list === undefined) places.set(stem, [index]);
      else list.push(index);
    });
    return { tokens, stems, places };
  });
  const saysTogether = (wanted: readonly string[]): boolean => {
    const [first, ...others] = wanted;
    if (first === undefined) return false;
    return readings.some(({ tokens, stems, places }) =>
      (places.get(first) ?? []).some((at) =>
        others.every((other) => {
          for (let index = Math.max(0, at - NEARBY_WORDS); index <= at + NEARBY_WORDS; index++) {
            if (stems[index] === other && tokens[index]!.segment === tokens[at]!.segment) return true;
          }
          return false;
        }),
      ),
    );
  };
  const covered = new Set<string>();
  for (const { signs, covers } of ideas()) {
    if (signs.some(({ keys, stems }) => pageSays(page, keys, GUARD_ALL) || saysTogether(stems))) {
      for (const name of covers) covered.add(name);
    }
  }
  return (term) => {
    // "IV cannulation" holds "cannulation".
    const parts = [...readText(term).spans.keys()].map((key) => sameThingKey.get(key) ?? key);
    if ([...namesOfIdea(term), ...parts].some((name) => covered.has(name))) return true;
    const { stems } = signOf(term, true);
    if (saysTogether(stems)) return true;
    const telling = stems.filter((stem) => !looseStems().has(stem));
    if (telling.length === stems.length || (telling.length === 1 && everydayStems().has(telling[0]!))) return false;
    return saysTogether(telling);
  };
}

// One term says the other, in either direction.
function overlaps(term: string, others: readonly string[]): boolean {
  if (others.length === 0) return false;
  const keys = keysOfTerm(term);
  if (keys.length === 0) return true;
  if (findOnPage(readPage(others.join("; ")), keys, GUARD_NONE) !== null) return true;
  const own = readPage(term);
  return others.some((other) => findOnPage(own, keysOfTerm(other), GUARD_NONE) !== null);
}

function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (let index = 0; index < seed.length; index++) {
    state = Math.imul(state ^ seed.charCodeAt(index), 16777619);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<Item>(items: readonly Item[], random: () => number): Item[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    const held = result[index]!;
    result[index] = result[other]!;
    result[other] = held;
  }
  return result;
}

function tidyLabel(term: string): string {
  return tidy(term, MAX_TERM_LENGTH)
    .replace(/<[^>]{0,200}>|[<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fitsAsLabel(label: string): boolean {
  return (
    label.length > 0 &&
    label.length <= MAX_LABEL_LENGTH &&
    label.split(" ").length <= MAX_LABEL_WORDS
  );
}

// The first letters of a term's words: "FPC" is short for "Fundamental Payroll Certification".
function initialsOf(term: string): string {
  return contentWords(term)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function isShortFor(short: string, long: string): boolean {
  return /^[A-Z]{3,}$/.test(short) && initialsOf(long) === short;
}

// "Cook" and "Cooking", "FPC" and "Fundamental Payroll Certification"
function isSameIdea(one: string, other: string): boolean {
  return (
    stemsOf(one).sort().join(" ") === stemsOf(other).sort().join(" ") ||
    isShortFor(one, other) ||
    isShortFor(other, one)
  );
}

// Wider than matchTerms on purpose: a decoy must not even resemble something on the page.
// One telling word is enough: "Google Ads" beside "Google Docs", "Forklift Licence" beside
// "Forklift: no".
function resemblesPage(page: Page, term: string): boolean {
  const keys = keysOfTerm(term);
  if (keys.length === 0 || pageSays(page, keys, GUARD_NONE)) return true;
  const words = contentWords(term).filter((word) => !/^(?:\d+|level)$/.test(word));
  const telling = words.filter((word) => !looseStems().has(stemOf(word)) && !everydayStems().has(stemOf(word)));
  // Ordinary words do not come near a product: not "shop" to "Shopify". "mysql" does to "SQL".
  const isProduct = /[a-z][A-Z]/.test(term) || keys.some((key) => productKeys().has(key));
  for (const word of telling.length > 0 ? telling : words) {
    for (const token of page.tokens) {
      if (!sameWordFamily(word, token.word)) continue;
      const isOrdinary = token.raw === token.raw.toLowerCase();
      if (!isProduct || !isOrdinary || token.word.includes(word) || stemOf(token.word) === stemOf(word)) return true;
    }
  }
  const initials = initialsOf(term);
  return page.tokens.some((token, index) => {
    if (token.raw.length >= 3 && token.raw === initials) return true;
    if (!/^[A-Z]{3,6}$/.test(term) || token.word.charAt(0) !== term.charAt(0).toLowerCase()) return false;
    // One small word, as in "Institute of Physics", may stand between.
    return [term.length - 1, term.length].some((words) => {
      const last = page.tokens[index + words];
      return last?.segment === token.segment && isShortFor(term, page.text.slice(token.start, last.end));
    });
  });
}

const BRITISH = /£|\+44|\b(?:UK|England|Scotland|Wales|London|GCSEs?|A[- ]levels?|NVQ|BTEC|NHS|[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2})\b/;
const AMERICAN =
  /\b(?:USA|GPA)\b|, (?:A[KLRZ]|C[AOT]|DC|DE|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\b/;

function isSpeltBritish(term: string): boolean {
  return term.toLowerCase().split(/[ -]/).some((word) => /isation/.test(word) || spellings.has(word.replace(/s$/, "")));
}

type Country = "uk" | "us" | null;

// The country a page shows, or null when it shows neither or both.
function countryOf(page: Page): Country {
  const says = (names: readonly string[]): boolean =>
    names.some((name) => pageSays(page, keysOfTerm(name), GUARD_ALL));
  const isBritish = BRITISH.test(page.text) || says(britishNames);
  const isAmerican = AMERICAN.test(page.text) || says(americanNames);
  if (isBritish === isAmerican) return null;
  return isBritish ? "uk" : "us";
}

const isBritishName = oneOf(britishNames);
const isAmericanName = oneOf(americanNames);

// The one country a term belongs to: an American exam gives itself away beside a British
// registration. The lists in jobs.ts say it after the term: "Datix|uk".
function homeOf(entry: string): Country {
  const mark = entry.split("|")[1];
  if (mark === "uk" || mark === "us") return mark;
  if (isBritishName(entry) || isSpeltBritish(entry)) return "uk";
  return isAmericanName(entry) ? "us" : null;
}

// Tests whether a page leaves a term out altogether: not in these words, in close ones or in others.
export function absentFrom(pageText: string): (term: string) => boolean {
  const page = readPage(pageText);
  const isSuggested = suggestedBy(page);
  const isRelated = oneOf(
    productFamilies.filter((names) => names.some((name) => pageSays(page, keysOfTerm(name), GUARD_ALL))).flat(),
  );
  return (term) => !resemblesPage(page, term) && !isRelated(term) && !isSuggested(term);
}

// The category of a term, with every tool under "name" and only abilities under "skill".
function kindOf({ label, category }: TermToMatch): TermCategory {
  return category === "skill" && isName(label) ? "name" : category;
}

// The terms of one line in jobs.ts, some with a country after them.
function listed(line: string | undefined): string[] {
  return line?.split("; ") ?? [];
}

// The family of the job these titles name, the first unless the text says more terms of a later one.
// One term more can be chance.
export function familyOf(titles: readonly string[], text: string): JobFamily | undefined {
  const page = readPage(text);
  let best: JobFamily | undefined;
  let most = 0;
  for (const { names } of titles.flatMap(roleGroupsIn)) {
    const family = jobFamilies.find(({ jobs }) => listed(jobs).includes(names[0]!));
    if (family === undefined) continue;
    const terms = [family.abilities, family.tools, family.certificates].flatMap(listed);
    const said = terms.filter((entry) => pageSays(page, keysOfTerm(entry.split("|")[0]!), GUARD_ALL)).length;
    if (best === undefined || said > most + 1) [best, most] = [family, said];
  }
  return best;
}

// "Harbour Street Infirmary" gives "Denham Medical Practice", and "Acme Foods Ltd" gives "Barlow Bakeries Ltd".
function inventedEmployers(employer: string, family: JobFamily | undefined): string[] {
  const suffix = / (?:Ltd|Limited|LLP|LLC|Inc|plc|Corp)$/i.exec(employer)?.[0] ?? "";
  const forms = schools.find(({ named }) => named.test(employer))?.forms ?? family?.employers ?? anyEmployers;
  return listed(forms).flatMap((entry) => {
    const [form, country] = entry.split("|");
    const names = form!.startsWith("&") ? familyNames : [...familyNames, ...placeNames];
    return names.map((name) => `${name} ${form}${suffix}${country === undefined ? "" : `|${country}`}`);
  });
}

// The languages, degrees or subjects as likely as this one, or as `usual` when no list has it.
function alikeTo(label: string, usual: string): string[] {
  const listWith = (term: string): string[] | undefined => alike.map(listed).find((list) => oneOf(list)(term));
  return listWith(label) ?? listWith(usual) ?? [];
}

// "wound care", "Wound care", "Wound Care" or "WOUND CARE", whichever way the example is written.
function writtenLike(example: string, term: string): string {
  if (/\p{Lu}{5}/u.test(example)) return term.toUpperCase();
  const startsLower = /^\p{Ll}/u.test(example);
  const goesOnLower = startsLower || (example.includes(" ") && !/ \p{Lu}/u.test(example));
  if (!goesOnLower || /\b(?:Act|Stages?|Form|Section|Swedish|Western)\b/.test(term)) return term;
  return term
    .split(" ")
    .map((word, index) => {
      const isPlain = /^\p{Lu}[^\p{Lu}]+(?:-\p{Lu}[^\p{Lu}]+)*$/u.test(word);
      if (!isPlain) return word;
      return index === 0 && !startsLower ? capitalise(word.toLowerCase()) : word.toLowerCase();
    })
    .join(" ");
}

// Terms shown beside the targets that the page neither says nor suggests. Each stands in for one
// target, drawn by lot, and is of its kind, so that a kind says nothing about what is on the page.
// Names the posting asks for come first, then what is usual in the family of the job.
// Those of the version before come before all others.
export function pickDecoys(input: {
  pageText: string;
  missingTerms: readonly string[];
  targets: readonly TermToMatch[];
  earlier?: readonly string[]; // the decoys of the version before
  occupation: string;
  family?: JobFamily; // without one, the lists of the occupation are used
  avoid: readonly string[]; // labels a decoy must not repeat, such as the role options
  count: number;
  seed: string | number;
}): TestTerm[] {
  const chosen: TestTerm[] = [];
  const field = occupations.find((occupation) => occupation.id === input.occupation);
  // Past the limit the page is not fully read, so no term can be called absent.
  if (field === undefined || input.pageText.length > MAX_TEXT_LENGTH) return chosen;
  const page = readPage(input.pageText);
  // Who read "Warehouse Supervisor" could rightly name "Warehousing".
  const isAbsent = absentFrom(`${input.avoid.join("\n")}\n\n${input.pageText}`);
  const country = countryOf(page);
  const random = seededRandom(`${input.seed}|decoys`);

  // Only names: an ability the posting asks for is too often on the page in other words.
  const missing = input.missingTerms
    .filter(isName)
    .map((label) => ({ label, category: wordLists().lexicon.get(ownKeys(label)[0] ?? "")?.category ?? "name" }));

  const { family } = input;
  const titles = (names: readonly string[]): string[] =>
    names
      .map((name) => (country === "us" ? (americanTitles.get(name) ?? name) : name))
      .filter((name) => [name, ...roleGroupsIn(name).flatMap((group) => group.names)].every(isAbsent));
  // Where to look for a term of this kind, the best list first.
  const listsFor = (kind: TermCategory, label: string): (readonly string[])[] => {
    switch (kind) {
      case "title":
        return [family?.earlierJobs, anyEarlierJobs].map((line) => titles(listed(line)));
      case "organisation":
        return [inventedEmployers(label, family)];
      case "degree":
        return [alikeTo(label, "BSc")];
      case "language":
        return [alikeTo(label, "French")];
      case "certificate":
        return [listed(family?.certificates), listed(family?.tools), field.certificates.filter(isName), field.names];
      case "name":
        return [listed(family?.tools), listed(family?.certificates), field.names, field.certificates.filter(isName)];
      case "skill":
        if (family !== undefined) return [listed(family.abilities)];
        return [field.skills.filter((skill) => !isVague(skill) && !isImplied(skill))];
    }
  };
  // Without what belongs to the other country. A page that shows no country gets that last.
  const drawnFor = (kind: TermCategory, label: string): string[][] => {
    const lists = listsFor(kind, label);
    const isHere = (entry: string): boolean => [null, country].includes(homeOf(entry));
    const abroad = country === null ? lists.map((entries) => entries.filter((entry) => !isHere(entry))) : [];
    return [...lists.map((entries) => entries.filter(isHere)), ...abroad].map((entries) =>
      shuffled(entries, random).map((entry) => entry.split("|")[0]!),
    );
  };

  // Decoys that go together, or that no page has both of, would give each other away.
  const absentFromChosen = (): ((term: string) => boolean) => absentFrom(chosen.map(({ label }) => label).join("; "));
  const isMissing = oneOf(input.missingTerms);
  const addLike = (target: TermToMatch): void => {
    const kind = kindOf(target);
    const kinds: TermCategory[] = kind === "name" || kind === "certificate" ? ["name", "certificate"] : [kind];
    const asked = missing.filter((term) => kinds.includes(kindOf(term))).map(({ label }) => label);
    const isNew = absentFromChosen();
    for (const terms of [asked, ...drawnFor(kind, target.label)]) {
      const fair: string[] = [];
      for (const term of terms) {
        const label = tidyLabel(term);
        if (!fitsAsLabel(label) || !isAbsent(label) || !isNew(label)) continue;
        if (fair.push(label) === LENGTH_CHOICES) break;
      }
      // One word more or less shows as much as five letters.
      const distance = (label: string): number =>
        Math.abs(label.length - target.label.length) +
        5 * Math.abs(label.split(" ").length - target.label.split(" ").length);
      const best = fair.sort((one, other) => distance(one) - distance(other))[0];
      if (best === undefined) continue;
      const isStyled = kind === "title" || kind === "organisation" || kind === "skill";
      chosen.push({ label: isStyled ? writtenLike(target.label, best) : best, kind: "decoy", asked: isMissing(best) });
      return;
    }
  };

  for (const label of input.earlier ?? []) {
    if (chosen.length === input.count || !isAbsent(label) || !absentFromChosen()(label)) continue;
    chosen.push({ label, kind: "decoy", asked: isMissing(label) });
  }

  // A second round is needed only when some target had no fair match.
  const inLots = shuffled(input.targets, random);
  for (const target of [...inLots, ...inLots]) {
    if (chosen.length < input.count) addLike(target);
  }
  return chosen.sort((one, other) => Number(other.asked) - Number(one.asked));
}

// The longest job title from the word lists inside this text, under every line of work that has it.
function roleGroupsIn(text: string): RoleGroup[] {
  let groups: RoleGroup[] = [];
  let longest = 0;
  for (const [key, spans] of readPage(text).spans) {
    const length = spans[0]?.length ?? 0;
    const known = wordLists().roleGroupsByKey.get(key);
    if (known !== undefined && length > longest) {
      groups = known;
      longest = length;
    }
  }
  return groups;
}

// "Senior Software Engineer (Remote) - Platform" becomes "Senior Software Engineer".
function tidyRoleTitle(written: string): string {
  const parts = tidyLabel(written)
    .split(/\s[-\u2013\u2014|\/]\s|[(),:;|\[\]]/)
    .map((part) => part.trim())
    .filter((part) => part !== "");
  const part = parts.find((candidate) => roleGroupsIn(candidate).length > 0) ?? parts[0] ?? "";
  return part.slice(0, MAX_ROLE_LENGTH).trim();
}

function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function seniorityOf(role: string): string | null {
  const lower = role.toLowerCase();
  return seniorityWords.find((word) => lower.startsWith(`${word} `)) ?? null;
}

// A title typed all in one case is shown the way the other options are written.
function shownRole(role: string, seniority: string | null): string {
  if (role !== role.toLowerCase() && role !== role.toUpperCase()) return role;
  const rest = seniority === null ? role : role.slice(seniority.length + 1);
  const key = ownKeys(rest)[0];
  const spelling = key === undefined ? undefined : wordLists().titleSpellings.get(key);
  const prefix = seniority === null ? "" : `${capitalise(seniority)} `;
  if (spelling !== undefined) return prefix + spelling;
  return role === role.toLowerCase() ? role.split(" ").map(capitalise).join(" ") : role;
}

function occupationFor(
  ownGroups: readonly RoleGroup[],
  candidates: readonly Candidate[],
  postingTerms: readonly string[],
): string | null {
  const votes = new Map<string, number>();
  const vote = (ids: readonly string[], weight: number): void => {
    for (const id of ids) votes.set(id, (votes.get(id) ?? 0) + weight);
  };
  for (const candidate of candidates) vote(candidate.occupations, 1);
  for (const term of postingTerms) {
    const entry = ownKeys(term)
      .map((key) => wordLists().lexicon.get(key))
      .find((known) => known !== undefined);
    if (entry !== undefined) vote(entry.occupations, 2);
  }
  const allowed = ownGroups.length > 0 ? new Set(ownGroups.map((group) => group.occupation)) : null;
  let best: string | null = null;
  let most = allowed === null ? 0 : -1;
  for (const occupation of occupations) {
    if (allowed !== null && !allowed.has(occupation.id)) continue;
    const count = votes.get(occupation.id) ?? 0;
    if (count > most) {
      best = occupation.id;
      most = count;
    }
  }
  return best;
}

// Three other jobs from the same line of work, those of the version before first. None is another
// name for the role, contains it, or is written on the page, so only one option can be right.
function otherRoles(
  role: string,
  occupation: string,
  page: Page,
  random: () => number,
  wasOffered: (name: string) => boolean,
): string[] | null {
  const field = occupations.find((candidate) => candidate.id === occupation);
  if (field === undefined) return null;
  const eligible = field.titles.filter((names) =>
    names.every(
      (name) =>
        !pageSays(page, keysOfTerm(name), GUARD_NONE) && !overlaps(name, [role]),
    ),
  );
  if (eligible.length < 3) return null;
  return shuffled(eligible, random)
    .map((names) => names[0]!)
    .sort((first, second) => Number(wasOffered(second)) - Number(wasOffered(first)))
    .slice(0, 3);
}

// "BS EN 1090" is a standard.
const DEGREE_LETTERS =
  /\b(?:B\.?(?:[Ss][Cc]|S(?!\.? ?(?:EN |\d))|Eng|Ed|Com|Tech|Mus|Arch|Des|[BF]\.?A)|M\.?(?:[Ss][Cc]|S(?=\.)|Eng|Ed|Phil|Res|Sci|Arch|Des|Math|Phys|Chem|[BF]\.?A)|BSN|BSW|MSN|MSW|LL\.?[BM]|D\.?Phil|P[Hh]\.?D)\b/;
// The BA of "Business Analyst (BA)" is a job, and that of "British Airways (BA)" an employer.
const DEGREE_BA = /(?<!\b[Aa]s a |Analyst \(|Airways \()\bB\.?A\b/;
// The MA of "Boston, MA Jan 2019" and "Boston, MA (Remote)" is a state.
const DEGREE_MA = /(?:^|\n)\W*M\.?A\b|\bM\.?A\.? (?:in (?!\d)|\(Hons)|(?<!\p{L},? ?)\bM\.?A\.? [\p{Lu}(]/u;
// Without dots MS is also Mississippi, Microsoft and an illness, so a subject has to follow.
const DEGREE_MS = new RegExp(`\\bMS(?: in [A-Z]|,? (?:${fieldsOfStudy.join("|")})\\b)`);
// "360-degree feedback", "a high degree of care" and "third-degree burns" are no degrees, and "a 2:1 degree" is.
const DEGREE_WORDS =
  /\bbachelor|\bmaster(?:['\u2019]?s\b| of | degree)|\bdoctorate\b|\bdoctor of |(?<!(?<!\b2[:.])\d[ -]?|\bhigh )\bdegree\b(?!-| of | burn)/i;

// Whether the page names a degree in any subject. "No degree" names none.
function namesDegree(text: string): boolean {
  const claimed = withoutDenied(text, []);
  return [DEGREE_LETTERS, DEGREE_BA, DEGREE_MA, DEGREE_MS, DEGREE_WORDS].some((pattern) => pattern.test(claimed));
}

function failure(error: string): BuiltTest {
  return { ok: false, error };
}

// Builds one test: four role options and up to twelve terms, at most seven that the page says
// and five that it does not. The same input and seed always give the same test. With an earlier
// test, up to two terms that were absent then and are on the page now come first, then its own
// terms wherever they are still true of the page.
export function buildTest(input: {
  resumeText: string;
  posting: TestPosting | null;
  roleTitle: string | null;
  seed: string | number;
  earlier?: EarlierTest;
}): BuiltTest {
  const written = input.roleTitle?.trim() || input.posting?.title?.trim() || "";
  const role = tidyRoleTitle(written);
  if (role === "") return failure("Add the title of the job you are applying for.");
  // Text past the limit would go unread, and a decoy could then be on the page.
  if (input.resumeText.length > MAX_TEXT_LENGTH) {
    return failure("This page holds too much text to test. Use a single page.");
  }

  const page = readPage(input.resumeText);
  const claims = claimsOn(page);
  const candidates = withoutFragments(page, candidatesOn(page, claims));
  const postingTerms = (input.posting?.terms ?? [])
    .slice(0, MAX_POSTING_TERMS)
    .map(tidyLabel)
    .filter(fitsAsLabel);

  const occupation = occupationFor(roleGroupsIn(role), candidates, postingTerms);
  if (occupation === null) {
    return failure(
      "We could not tell what kind of work this page is for. Check the job title and the posting.",
    );
  }
  // Someone who changes jobs has the terms of the old one on the page.
  const newestTitle = candidates.find(({ label, category }) => category === "title" && /^\p{Lu}/u.test(label));
  const family = familyOf([role, newestTitle?.label ?? ""], [input.resumeText, ...postingTerms].join("\n"));

  const seniority = seniorityOf(role);
  const atSameLevel = (name: string): string =>
    seniority === null ? name : `${capitalise(seniority)} ${name}`;
  const others = otherRoles(role, occupation, page, seededRandom(`${input.seed}|roles`), (name) =>
    input.earlier?.roleOptions.includes(atSameLevel(name)) === true,
  );
  if (others === null) {
    return failure(
      "We could not find three other jobs to show beside this one. Try a more common job title.",
    );
  }
  const trueRole = shownRole(role, seniority);
  const roleOptions = shuffled(
    [trueRole, ...others.map(atSameLevel)],
    seededRandom(`${input.seed}|order`),
  );

  const targets: TestTerm[] = [];
  const missingTerms: string[] = [];
  const closeToPage: string[] = [];
  const unjudgedDegrees: string[] = [];
  const usedIdentities = new Set<string>();
  const usedTokens = new Array<boolean>(page.tokens.length).fill(false);
  const brokenTargets: string[] = []; // on the page over two lines, so without places in usedTokens
  const addTarget = (span: Span, asked: boolean, source: Page = page): void => {
    const label = labelOf(source, span);
    const identity = identityOf(label);
    if (targets.length >= TARGETS_WANTED || identity === null || usedIdentities.has(identity)) return;
    if (!fitsAsLabel(label) || overlaps(label, [...roleOptions, ...brokenTargets])) return;
    if (targets.some((target) => isSameIdea(target.label, label))) return;
    if (source === page) {
      for (let offset = 0; offset < span.length; offset++) {
        if (usedTokens[span.start + offset] === true) return;
      }
      for (let offset = 0; offset < span.length; offset++) usedTokens[span.start + offset] = true;
    } else {
      brokenTargets.push(label);
    }
    usedIdentities.add(identity);
    targets.push({ label, kind: "target", asked });
  };

  const earlierLabels = (kind: "target" | "decoy"): string[] =>
    (input.earlier?.terms ?? []).filter((term) => term.kind === kind).map((term) => term.label);
  const isAsked = oneOf(postingTerms);
  const addEarlierTerm = (label: string): void => {
    const keys = keysOfTerm(label);
    // Written as before if the page still has it so, otherwise the first place that says it.
    const span =
      candidates.find((candidate) => candidate.label === label) ??
      findOnPage(page, keys, GUARD_ALL, claims);
    if (span !== null) {
      addTarget(span, isAsked(label));
    } else if (page.running !== null && findOnPage(page, keys, GUARD_ALL) === null) {
      // An edit above it can move a line break into a term that is still there.
      const broken = findOnPage(page.running, keys, GUARD_ALL, claimsOn(page.running));
      if (broken !== null) addTarget(broken, isAsked(label), page.running);
    }
  };
  for (const label of [...earlierLabels("decoy"), ...(input.earlier?.missingTerms ?? [])]) {
    if (targets.length < MOST_ADDED_TARGETS) addEarlierTerm(label);
  }
  for (const label of earlierLabels("target")) addEarlierTerm(label);

  const isSuggested = suggestedBy(page);
  const hasDegree = namesDegree(page.text);
  const askedOnPage: string[] = [];
  const seenPostingTerms = new Set<string>();
  for (const term of postingTerms) {
    const identity = identityOf(term);
    if (identity === null || seenPostingTerms.has(identity)) continue;
    seenPostingTerms.add(identity);
    const keys = keysOfTerm(term);
    const span = findOnPage(page, keys, GUARD_ALL, claims);
    if (span !== null) {
      addTarget(span, true);
      askedOnPage.push(labelOf(page, span));
    } else if (findOnPage(page, keys, GUARD_ALL) !== null) {
      // The page says it only to deny it, or as a subject of study.
      continue;
    } else if (pageSays(page, keys, GUARD_ALL)) {
      // A term broken over two lines is on the page, but it has no one place to mark.
      askedOnPage.push(term);
    } else if (isSuggested(term)) {
      closeToPage.push(term);
    } else if (hasDegree && /^degree in /i.test(term)) {
      // A degree in another subject may do as well. The owner knows, and we do not.
      unjudgedDegrees.push(term);
    } else missingTerms.push(term);
  }

  // The page's own terms, one category at a time so the test is not all skills.
  const order: TermCategory[] = [
    "title",
    "organisation",
    "skill",
    "certificate",
    "name",
  ];
  // A degree or a language is easily told from the one shown beside it, and so is an employer with the
  // applicant's town or a letter English lacks.
  const header = new Set(
    page.tokens.filter((token) => token.line < HEADER_LINES && isCapitalised(token)).map((token) => token.word),
  );
  const isEasilyTold = ({ label, category, start, length }: Candidate): boolean =>
    category === "degree" ||
    category === "language" ||
    (category === "organisation" &&
      (/[^\u0000-\u007f\u2019]/.test(label) ||
        page.tokens.slice(start, start + length).some((token) => header.has(token.word))));
  // General and vague skills, and job titles only mentioned in a sentence ("reported to the head chef").
  const isWeak = ({ label, category }: Candidate): boolean =>
    isVague(label) || (category === "title" && !/^\p{Lu}/u.test(label));
  const strong = candidates.filter((candidate) => !isWeak(candidate));
  const best = strong.filter((candidate) => !isEasilyTold(candidate));
  const queues = order.map((category) => best.filter((candidate) => candidate.category === category));
  while (targets.length < TARGETS_WANTED && queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      const before = targets.length;
      while (queue.length > 0 && targets.length === before) addTarget(queue.shift()!, false);
    }
  }
  // The others are used when nothing better is left.
  for (const candidate of [...strong, ...candidates]) addTarget(candidate, false);

  if (targets.length < FEWEST_TARGETS) {
    return failure(
      "This page has too few clear terms to test. We need at least four, such as job titles, skills, employers or qualifications.",
    );
  }

  const categoryOf = (label: string): TermCategory =>
    candidates.find((candidate) => candidate.label === label)?.category ??
    wordLists().lexicon.get(ownKeys(label)[0] ?? "")?.category ??
    "name";
  const decoys = pickDecoys({
    pageText: input.resumeText,
    missingTerms,
    targets: targets.map(({ label }) => ({ label, category: categoryOf(label) })),
    earlier: earlierLabels("decoy"),
    occupation,
    family,
    avoid: roleOptions,
    count: MOST_DECOYS,
    seed: input.seed,
  });
  if (decoys.length < FEWEST_DECOYS) {
    return failure("We could not build a fair set of terms for this page. Add the job posting and try again.");
  }

  // What the posting asks for says most about a page, then its other names, jobs and skills.
  const taken = [...targets, ...decoys].map((term) => term.label).concat(roleOptions);
  const extras: ExtraTerm[] = [];
  const add = (label: string, asked: boolean): void => {
    if (extras.length >= MOST_EXTRAS || !fitsAsLabel(label) || isVague(label)) return;
    const others = [...taken, ...extras.map((extra) => extra.label)];
    if (overlaps(label, others) || others.some((other) => isSameIdea(other, label))) return;
    extras.push({ label, asked });
  };
  for (const label of askedOnPage) add(label, true);
  for (const { label } of strong) add(label, false);

  return {
    ok: true,
    roleOptions,
    roleAnswer: roleOptions.indexOf(trueRole),
    terms: [...targets, ...decoys],
    missingTerms,
    closeTerms: closeToPage,
    unjudgedDegrees,
    extras,
  };
}
