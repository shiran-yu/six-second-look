// Finds the noun phrases that the requirement lines of a job posting ask for, by the grammar of such
// lines: lists after "experience with" or "such as", lists in brackets, and the objects of duties.
// One pass over the words, so the time grows with the length of the text and no faster.

import {
  bindingAdjectives,
  calendarAndPlaces,
  functionWords,
  nounsLikeAdjectives,
  nounVerbs,
  personNouns,
  plainVerbs,
  skillNouns,
  vagueAdjectives,
  vagueNouns,
  workNouns,
} from "./grammar.ts";

const MAX_WORDS = 4;
const MAX_LENGTH = 48;
const MAX_LINE_WORDS = 400;
const MAX_PHRASES = 400;

export type Phrase = {
  label: string; // as the posting writes it
  offset: number;
  named: boolean; // written like the name of a tool or a standard
  confidence: 1 | 2 | 3;
};

type Gap = "none" | "list" | "open" | "close" | "colon" | "stop";

type Word = {
  text: string;
  lower: string;
  start: number;
  end: number;
  gap: Gap; // what stands between this word and the one before
};

// Words between two breaks. `stated` when they follow "experience with", "such as" or a bracket, and are
// not the object of a duty. Chunks with the same `list` are the items of one list.
type Chunk = { words: Word[]; stated: boolean; afterColon: boolean; list: number };

// Letters and digits, with the marks that names hold inside: "Node.js", "C++", "A/B", "R&D".
const WORD = /[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}+#]|['\u2019.\-\u2011/&](?=[\p{L}\p{N}]))*/gu;

// "CI/CD" and "R&D" are one word. "camera/lidar" is two, and so is "scale.Share" with its space lost.
function piecesOf(raw: string): string[] {
  const isOne = /^[\p{Lu}\p{N}v]{1,5}(?:[/&][\p{Lu}\p{N}v]{1,5})+$/u.test(raw);
  if (isOne || !/[/&]|\p{Ll}\.\p{Lu}/u.test(raw)) return [raw];
  return raw.split(/([/&]|(?<=\p{Ll}{3})\.(?=\p{Lu}))/u);
}

function gapOf(between: string): Gap {
  if (/^:\s/.test(between)) return "colon";
  if (/[.;:!?|<>\u2022]|(?:^|\s)[-\u2013\u2014]+(?:\s|$)|\u2014/.test(between)) return "stop";
  if (/[([]/.test(between)) return "open";
  if (/[)\]]/.test(between)) return "close";
  return /[,/]/.test(between) ? "list" : "none";
}

// Hashtags, web and mail addresses become commas of the same length.
function withoutAddresses(line: string): string {
  return line.replace(/\S+/g, (part) => (/^#|@|:\/\/|^www\./.test(part) ? ",".padEnd(part.length) : part));
}

// "6 months+" says "months".
function plainForm(piece: string): string {
  return piece.toLowerCase().replaceAll("\u2019", "'").replace(/(?<=\p{L}{3})\+$/u, "");
}

function wordsOf(line: string, base: number): Word[] {
  const found: Word[] = [];
  let last = 0;
  for (const match of withoutAddresses(line).matchAll(WORD)) {
    let gap = found.length === 0 ? "stop" : gapOf(line.slice(last, match.index));
    let at = match.index;
    for (const piece of piecesOf(match[0])) {
      if (piece === "/" || piece === "&") gap = "list";
      else if (piece === ".") gap = "stop";
      else if (piece !== "") {
        found.push({ text: piece, lower: plainForm(piece), start: base + at, end: base + at + piece.length, gap });
        gap = "none";
      }
      at += piece.length;
    }
    last = at;
    if (found.length >= MAX_LINE_WORDS) break;
  }
  return found;
}

// "managing" to "manage", "shipped" to "ship": the first spelling that the list holds.
function hasForm(verbs: ReadonlySet<string>, lower: string, ending: "s" | "ed" | "ing"): boolean {
  if (!lower.endsWith(ending) || lower.length < ending.length + 2) return false;
  const stem = lower.slice(0, -ending.length);
  if (verbs.has(stem) || verbs.has(`${stem}e`)) return true;
  if (stem.endsWith("i") && verbs.has(`${stem.slice(0, -1)}y`)) return true;
  if (ending === "s") return stem.endsWith("ie") ? verbs.has(`${stem.slice(0, -2)}y`) : stem.endsWith("e") && verbs.has(stem.slice(0, -1));
  return stem.at(-1) === stem.at(-2) && verbs.has(stem.slice(0, -1));
}

function singular(lower: string): string {
  if (lower.endsWith("ies") && lower.length > 4) return `${lower.slice(0, -3)}y`;
  if (/(?:ch|sh|x|ss)es$/.test(lower)) return lower.slice(0, -2);
  return lower.endsWith("s") && !/(?:ss|us|is)$/.test(lower) ? lower.slice(0, -1) : lower;
}

function setOf(...lines: string[]): ReadonlySet<string> {
  return new Set(lines.join(" ").split(" "));
}

// Nouns and adjectives that say that what follows is asked for: "experience with", "proficient in".
const OPENERS = setOf(
  "experience experienced expertise expert knowledge knowledgeable understanding familiarity familiar proficiency",
  "proficient fluency fluent background exposure skilled skill skills competent competence competency command grasp",
  "trained training degree bachelor's master's diploma qualification qualified qualifications certification certified",
  "versed comfortable coursework comfort mastery awareness literacy literate record history interest specialising",
  "specializing specialisation specialization fundamentals foundation confident confidence",
);
const OPENING_PREPOSITIONS = setOf("in with of on using to across within around through");
const EXAMPLES = setOf("including includes include e.g eg i.e like especially specifically namely particularly as");
// Words that start a new thought, so that what follows is no longer what the opener asked for.
const NEW_THOUGHT = setOf("to that who which so because where when while by from without we our you your if as");
const VERB_FOLLOWS = setOf("to will can could should must would may you'll help");
const NOUN_FOLLOWS = setOf("a an the our your their its this these those of in with for on by from any all as");
const DETERMINERS = setOf("a an the our your their its this that these those all any each every new and");
const NOT_VERBS = setOf("string spring morning evening ceiling railing tubing sibling wing");
// Kinds of work that are more often verbs when they come first, and what follows them when they are not.
const VERBS_FIRST = setOf(
  "building cleaning cutting drawing driving editing learning operating painting packing planning receiving stocking",
  "teaching turning writing measuring processing scheduling",
);
const AFTER_WORK_NOUN = setOf(
  "system systems model models procedure procedures room rooms theatre theatres theater theaters regulations control",
  "controls code codes maintenance licence license tools equipment products schedules standards permits boards",
);

class LineReader {
  readonly chunks: Chunk[] = [];
  private chunk: Word[] = [];
  private stated = false;
  private statedOutside = false; // what held before the bracket opened
  private afterColon = false;
  private verbPlace = true;
  private afterVerb = false;
  private list = 0;
  private nounPlace = false; // after "the" or "with", where no verb can stand

  read(line: readonly Word[]): Chunk[] {
    line.forEach((word, index) => this.take(word, line[index - 1], line[index + 1]));
    this.close();
    return this.chunks;
  }

  private close(): void {
    if (this.chunk.length === 0) return;
    this.chunks.push({ words: this.chunk, stated: this.stated, afterColon: this.afterColon, list: this.list });
    this.chunk = [];
  }

  private breakAt(gap: Gap): void {
    if (gap === "none") return;
    this.close();
    if (gap === "list") {
      this.verbPlace = this.afterVerb;
      return;
    }
    this.list++;
    this.verbPlace = gap === "stop" || gap === "colon";
    this.afterVerb = false;
    this.afterColon = gap === "colon";
    if (gap === "open") {
      this.statedOutside = this.stated;
      this.stated = true;
    } else this.stated = gap === "colon" || (gap === "close" && this.statedOutside);
  }

  private take(word: Word, previous: Word | undefined, next: Word | undefined): void {
    this.breakAt(word.gap);
    const { lower } = word;
    if (lower === "and" || lower === "or") {
      this.close();
      this.verbPlace = this.afterVerb;
      return;
    }
    if (this.chunk.length === 0 && isAdverb(lower)) return;
    if (functionWords.has(lower) && !/^[A-Z]{2,}$/.test(word.text)) {
      this.takeFunctionWord(lower, previous);
      return;
    }
    if (this.isVerb(word, next)) {
      if (!lower.endsWith("ing")) this.stated = false;
      else if (previous !== undefined && word.gap === "none" && OPENERS.has(previous.lower)) this.stated = true;
      this.close();
      this.list++;
      this.afterVerb = true;
      return;
    }
    this.afterVerb = false;
    this.verbPlace = false;
    this.nounPlace = false;
    this.chunk.push(word);
  }

  private takeFunctionWord(lower: string, previous: Word | undefined): void {
    this.close();
    this.list++;
    this.verbPlace = VERB_FOLLOWS.has(lower);
    this.nounPlace = !this.verbPlace && NOUN_FOLLOWS.has(lower);
    this.afterVerb = this.verbPlace;
    if (previous !== undefined && OPENERS.has(previous.lower) && OPENING_PREPOSITIONS.has(lower)) this.stated = true;
    else if (EXAMPLES.has(lower) && (lower !== "as" || previous?.lower === "such")) this.stated = true;
    else if (NEW_THOUGHT.has(lower)) this.stated = false;
  }

  private isVerb(word: Word, next: Word | undefined): boolean {
    const { lower, text } = word;
    const goesOn = next !== undefined && next.gap === "none" && next.lower !== "and" && next.lower !== "or";
    const isStart = this.chunk.length === 0;
    // "IT Support", "SAS Studio": a name, wherever a verb could not stand.
    if (!this.verbPlace && /^\p{Lu}/u.test(text)) return false;
    if (/.{2}ing$/.test(lower) && !NOT_VERBS.has(lower)) {
      const isWork = workNouns.has(lower);
      if (!isStart) return goesOn && !isWork && (hasForm(plainVerbs, lower, "ing") || hasForm(nounVerbs, lower, "ing"));
      // "Operating heavy equipment", but "operating systems"
      if (isWork) return goesOn && (DETERMINERS.has(next.lower) || (VERBS_FIRST.has(lower) && !AFTER_WORK_NOUN.has(next.lower)));
      if (this.stated && next?.gap === "none" && functionWords.has(next.lower)) return true;
      // "tiering accounts" is a duty, whatever the verb.
      if (!this.stated && goesOn) return true;
      return this.verbPlace || hasForm(plainVerbs, lower, "ing") || hasForm(nounVerbs, lower, "ing");
    }
    if (hasForm(plainVerbs, lower, "ed") || hasForm(nounVerbs, lower, "ed")) return !goesOn || functionWords.has(next.lower);
    if (this.verbPlace && goesOn && /(?:ify|i[sz]e)$/.test(lower)) return true;
    if (this.nounPlace && word.gap === "none" && goesOn) return false;
    if (plainVerbs.has(lower) || hasForm(plainVerbs, lower, "s")) return true;
    if (!nounVerbs.has(lower)) return false;
    return this.verbPlace || (goesOn && DETERMINERS.has(next.lower));
  }
}

// "Python skills" asks for Python, and "mechanical design fundamentals" for mechanical design.
const LEFT_OFF_THE_END = setOf(
  "skills skill experience knowledge background expertise proficiency abilities fundamentals principles concepts basics",
  "understanding familiarity fluency exposure methodology methodologies practices capabilities etc needs preferred",
  "required desired essential desirable advantageous beneficial based",
);

function isAdverb(lower: string): boolean {
  return /..ly$/.test(lower) && !/^(?:assembly|family|supply|anomaly|italy|early)$/.test(lower);
}

function isVague(lower: string): boolean {
  return vagueNouns.has(lower) || vagueNouns.has(singular(lower));
}

function isPerson(lower: string): boolean {
  return personNouns.has(lower) || personNouns.has(singular(lower));
}

function endsLikeAdjective(lower: string): boolean {
  // "multi-site", "customer-facing"
  if (/^(?:multi|cross|non)-/.test(lower)) return true;
  if (/-(?:based|facing|ready|driven|oriented|led|focused|wide|scale|level|term|quality|free|related)$/.test(lower)) return true;
  if (nounsLikeAdjectives.has(lower) || /(?:ment|feed|seed|need|speed)$/.test(lower)) return false;
  return /(?:al|ic|ive|ous|ary|ble|ful|less|ent|ant|ish|ly|ed)$/.test(lower);
}

// "QuickSight", "ISO", "S3", "C++"
function isCode(text: string): boolean {
  return /\p{Ll}\p{Lu}|\p{Lu}[\p{Lu}&/]|^\p{Lu}+\p{N}|^\p{Lu}.*[+#]$|^\p{L}+\.\p{L}+$/u.test(text) && !/^\d/.test(text);
}

function trimmed(words: readonly Word[]): Word[] {
  let start = 0;
  // "SAP highly preferred" stops before the adverb.
  const adverb = words.findIndex((word, index) => index > 0 && isAdverb(word.lower));
  let end = adverb < 0 ? words.length : adverb;
  const saysLittle = ({ text, lower }: Word): boolean =>
    !isCode(text) && (vagueAdjectives.has(lower) || isAdverb(lower) || /^\d/.test(lower) || LEFT_OFF_THE_END.has(lower));
  while (end > start && LEFT_OFF_THE_END.has(words[end - 1]!.lower)) end--;
  while (start < end) {
    const word = words[start]!;
    const next = start + 1 < end ? words[start + 1] : undefined;
    // "Creative Commons": a capital inside a sentence belongs to the name.
    const startsName = word.gap !== "stop" && /^\p{Lu}/u.test(word.text) && /^\p{Lu}/u.test(next?.text ?? "");
    if (!saysLittle(word) || startsName || (next !== undefined && bindingAdjectives.has(word.lower))) break;
    start++;
  }
  return words.slice(start, end);
}

// A capital makes an ordinary word no name: "Partner with Product and Sales".
function isOrdinary(lower: string): boolean {
  return (
    functionWords.has(lower) || isVague(lower) || isPerson(lower) || vagueAdjectives.has(lower) || skillNouns.has(lower) ||
    workNouns.has(lower) || nounVerbs.has(lower) || plainVerbs.has(lower) || calendarAndPlaces.has(lower)
  );
}

export function isOrdinaryWord(word: string): boolean {
  return isOrdinary(word.toLowerCase());
}

function isName(words: readonly Word[], startsLine: boolean): boolean {
  if (words.length === 1 && /^\p{L}+-\d|(?:ial|ical|ional)$/u.test(words[0]!.text)) return false;
  if (words.some((word) => isCode(word.text) && !calendarAndPlaces.has(word.lower))) return true;
  const isCapital = words.every((word) => /^\p{Lu}/u.test(word.text));
  return isCapital && !(startsLine && words.length === 1) && words.some((word) => !isOrdinary(word.lower));
}

// How sure the grammar is that a phrase is a requirement: 3 for a tool in a list after "such as", 1 for
// the object of a duty, 0 for what is left out. A telling word is one that is not on any list of plain words.
function confidenceOf(words: readonly Word[], chunk: Chunk, named: boolean, items: number): 0 | 1 | 2 | 3 {
  const last = words.at(-1)!.lower;
  const isSkill = skillNouns.has(last);
  const isWeak = isVague(last) || endsLikeAdjective(last) || vagueAdjectives.has(last);
  const isTelling = words.slice(0, -1).some((word) => !isOrdinary(word.lower) && !endsLikeAdjective(word.lower));
  // "Tools: Xero, Sage" is a list, and "Name: Ann Example" is not.
  const stated = chunk.stated && !(chunk.afterColon && items < 2);
  if (words.length === 1) {
    if (calendarAndPlaces.has(last)) return 0;
    if (named) return stated ? 3 : isWeak || !isCode(words[0]!.text) ? 0 : 1;
    // One plain word is a term only in a list, and never one as wide as "training" or "software".
    if (isWeak || isSkill || !stated || /ness$/.test(last)) return 0;
    return items >= 3 ? 2 : 1;
  }
  if (isSkill) {
    if (stated) return isTelling || named ? 3 : 2;
    return isTelling && isWeak ? 2 : isWeak ? 0 : 1;
  }
  if (!stated) return 0;
  if (named) return isWeak ? (isTelling ? 2 : 0) : 3;
  return isTelling && !isWeak ? 2 : 0;
}

const UNFIT_FOR_LABEL = /['\u2019]s\b|['\u2019]$|[^\p{L}\p{N}\p{M} +#&/'\u2019.\-\u2011]/u;

function phraseFrom(
  chunk: Chunk,
  line: readonly Word[],
  text: string,
  isMixedCase: boolean,
  items: number,
): Phrase | null {
  const words = trimmed(chunk.words);
  const first = words[0];
  const last = words.at(-1);
  if (first === undefined || last === undefined || words.length > MAX_WORDS || isPerson(last.lower)) return null;
  const label = text.slice(first.start, last.end).replace(/\s+/g, " ");
  // "people's homes", and phrases with a quotation mark or the like inside
  if (label.length > MAX_LENGTH || UNFIT_FOR_LABEL.test(label)) return null;
  const named = isMixedCase && isName(words, first === line[0]);
  const confidence = confidenceOf(words, chunk, named, items);
  return confidence === 0 ? null : { label, offset: first.start, named, confidence };
}

// What the lines ask for, each phrase once, in the order of the text.
export function phrasesIn(text: string): Phrase[] {
  const found = new Map<string, Phrase>();
  let base = 0;
  for (const line of text.split("\n")) {
    const words = wordsOf(line, base);
    base += line.length + 1;
    // In a line of capitals, a capital says nothing.
    const isMixedCase = words.some((word) => /^\p{Ll}/u.test(word.text)) || words.length <= 3;
    const chunks = new LineReader().read(words);
    const items = new Map<number, number>();
    for (const { list } of chunks) items.set(list, (items.get(list) ?? 0) + 1);
    for (const chunk of chunks) {
      const phrase = phraseFrom(chunk, words, text, isMixedCase, items.get(chunk.list) ?? 1);
      if (phrase === null) continue;
      const key = phrase.label.toLowerCase();
      const earlier = found.get(key);
      if (earlier === undefined || earlier.confidence < phrase.confidence) found.set(key, phrase);
    }
    if (found.size >= MAX_PHRASES) break;
  }
  return [...found.values()];
}
