// Finds the noun phrases that the requirement lines of a job posting ask for, by the grammar of such
// lines: lists after "experience with" or "such as", lists in brackets, and the objects of duties.
// One pass over the words, so the time grows with the length of the text and no faster.

import {
  bindingAdjectives,
  calendarAndPlaces,
  functionWords,
  harms,
  nounsLikeAdjectives,
  nounVerbs,
  personNouns,
  plainVerbs,
  skillNouns,
  vacancyNouns,
  stateCodes,
  vagueAdjectives,
  vagueNouns,
  workNouns,
} from "./grammar.ts";

const MAX_WORDS = 4;
const MAX_LENGTH = 48;
const MAX_PHRASES = 400;

export type Phrase = {
  label: string; // as the posting writes it
  offset: number;
  kind: "name" | "certificate" | "plain"; // a name is written like that of a tool or a standard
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
// not the object of a duty. Chunks with the same `list` are the items of one list. `lead` is the small
// word before the chunk, articles aside: "with" in "with a licensed plumber", "" at the start of a sentence.
type Chunk = { words: Word[]; stated: boolean; afterColon: boolean; list: number; lead: string };

// Letters and digits, with the marks that names hold: "Node.js", "C++", "A/B", "R&D", ".NET".
const WORD = /(?:(?<![^\s(,/])\.(?=\p{L}))?[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}+#]|['\u2019.\-\u2011/&](?=[\p{L}\p{N}]))*/gu;

const INITIALS = /^(?:\p{L}\.)+\p{L}$/u;

// "CI/CD" and "P&IDs" are one word. "camera/lidar" is two, and so is "scale.Share" with its space lost.
function piecesOf(raw: string): string[] {
  const isOne = /^[\p{Lu}\p{N}v]{1,5}(?:[/&][\p{Lu}\p{N}v]{1,5})+s?$/u.test(raw);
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

// Hashtags, "# 4512", web and mail addresses, and "end to end", become commas of the same length.
function withoutAddresses(line: string): string {
  return line.replace(/(?<!\S)# \S+|\bend[- ]to[- ]end\b|\S+/gi,(part) => (/^#|@|:\/\/|^www\.|^end.to.end$/i.test(part) ? ",".padEnd(part.length) : part));
}

// "6 months+" says "months", and "U.S" says "us".
function plainForm(piece: string): string {
  const lower = piece.toLowerCase().replaceAll("\u2019", "'").replace(/(?<=\p{L}{3})\+$/u, "");
  return INITIALS.test(lower) ? lower.replaceAll(".", "") : lower;
}

// "PLC's and HMI's" are plurals.
function withoutPluralMark(piece: string): string {
  return /^\p{Lu}{2,6}['\u2019]s$/u.test(piece) ? piece.slice(0, -2) : piece;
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
        const text = withoutPluralMark(piece);
        found.push({ text, lower: plainForm(text), start: base + at, end: base + at + text.length, gap });
        gap = "none";
      }
      at += piece.length;
    }
    last = at;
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

const IRREGULAR_PLURALS = new Map([
  ["children", "child"], ["men", "man"], ["women", "woman"], ["bonuses", "bonus"], ["pluses", "plus"],
]);

function singular(lower: string): string {
  const irregular = IRREGULAR_PLURALS.get(lower);
  if (irregular !== undefined) return irregular;
  if (lower.endsWith("ies") && lower.length > 4) return `${lower.slice(0, -3)}y`;
  if (/(?:ch|sh|x|ss)es$/.test(lower)) return lower.slice(0, -2);
  return lower.endsWith("s") && !/(?:ss|us|is)$/.test(lower) ? lower.slice(0, -1) : lower;
}

function setOf(...lines: string[]): ReadonlySet<string> {
  return new Set(lines.join(" ").split(" "));
}

// Words that say that what follows is asked for: "experience with", "proficient in", "3 years of".
const OPENERS = setOf(
  "experience experienced expertise expert knowledge knowledgeable understanding familiarity familiar proficiency",
  "proficient fluency fluent background exposure skilled skill skills competent competence competency command grasp",
  "trained training degree bachelor's master's diploma qualification qualified qualifications certification certified",
  "versed comfortable coursework comfort mastery awareness literacy literate record history interest specialising",
  "specializing specialisation specialization fundamentals foundation confident confidence years months",
);
const OPENING_PREPOSITIONS = setOf("in with of on using to across within around through");
const EXAMPLES = setOf("including includes include e.g eg i.e like especially specifically namely particularly as");
const KNOWING = setOf("know knows knowing");
// "3 years", "1 year": how long, never the start of a term. One year alone may be: "year end accounts".
const PERIODS = setOf("years yrs months weeks days hours minutes");
const PERIOD_AFTER_NUMBER = setOf("year yr month week day hour minute");
// Words that start a new thought, so that what follows is no longer what the opener asked for.
const NEW_THOUGHT = setOf(
  "to that who which so because where when while by from without we our you your if as be is are was were",
);
const ONLY_VERB_FOLLOWS = setOf("will can could should must would may might you'll we'll they'll");
const VERB_FOLLOWS = new Set([...ONLY_VERB_FOLLOWS, "to", "help"]);
const NOUN_FOLLOWS = setOf("a an the our your their its this these those of in with for on by from any all as");
const DETERMINERS = setOf("a an the our your their its this that these those all any each every new and");
const NOT_VERBS = setOf("string spring morning evening ceiling railing tubing sibling wing");
// Kinds of work that are more often verbs when they come first, and what follows them when they are not.
const VERBS_FIRST = setOf(
  "building cleaning cutting drawing driving editing learning operating painting packing planning receiving stocking",
  "teaching turning writing measuring processing scheduling drafting pricing",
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
  private isDuty = false; // the sentence started with a verb, so its later items may too
  private isDoing = false; // "experience hanging doors, plastering walls": each item is something done
  private lead = "";
  private readonly hasLowerCase: boolean; // in a line of capitals, a capital says nothing

  constructor(hasLowerCase: boolean) {
    this.hasLowerCase = hasLowerCase;
  }

  read(line: readonly Word[]): Chunk[] {
    line.forEach((word, index) => this.take(word, line[index - 1], line[index + 1]));
    this.close();
    return this.chunks;
  }

  private close(): void {
    if (this.chunk.length === 0) return;
    const { chunk: words, stated, afterColon, list, lead } = this;
    this.chunks.push({ words, stated, afterColon, list, lead });
    this.chunk = [];
  }

  private breakAt(gap: Gap): void {
    if (gap === "none") return;
    this.close();
    if (gap === "list") {
      this.verbPlace = this.nextItemMayBeVerb();
      return;
    }
    this.list++;
    this.verbPlace = gap === "stop" || gap === "colon";
    this.afterVerb = false;
    this.isDuty = false;
    this.isDoing = false;
    this.lead = "";
    this.afterColon = gap === "colon";
    if (gap === "open") {
      this.statedOutside = this.stated;
      this.stated = true;
    } else this.stated = gap === "colon" || (gap === "close" && this.statedOutside);
  }

  private nextItemMayBeVerb(): boolean {
    return this.afterVerb || (this.isDuty && !this.stated);
  }

  private take(word: Word, previous: Word | undefined, next: Word | undefined): void {
    this.breakAt(word.gap);
    const { lower } = word;
    if (lower === "and" || lower === "or") {
      this.close();
      this.verbPlace = this.nextItemMayBeVerb();
      return;
    }
    if (this.chunk.length === 0 && isAdverb(lower)) return;
    const isInformationTechnology = word.text === "IT" && this.hasLowerCase;
    if ((functionWords.has(lower) && !isInformationTechnology) || isOutsideOf(lower, next)) {
      this.takeFunctionWord(lower, previous);
      return;
    }
    const isAfterNumber = previous !== undefined && word.gap === "none" && /^\d/.test(previous.lower);
    if (PERIODS.has(lower) || (isAfterNumber && PERIOD_AFTER_NUMBER.has(lower))) {
      if (isAfterNumber) this.chunk.pop();
      this.close();
      this.list++;
      this.verbPlace = false;
      return;
    }
    if (this.isVerb(word, previous, next)) {
      if (this.verbPlace && this.lead === "" && !lower.endsWith("ing")) this.isDuty = true;
      if (KNOWING.has(lower)) this.stated = true;
      else if (!lower.endsWith("ing")) this.stated = false;
      else if (previous !== undefined && word.gap === "none" && OPENERS.has(previous.lower)) this.stated = this.isDoing = true;
      this.close();
      this.list++;
      this.afterVerb = true;
      this.lead = lower;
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
    if (lower !== "a" && lower !== "an") this.lead = lower;
    const opens = previous !== undefined && OPENERS.has(previous.lower) && OPENING_PREPOSITIONS.has(lower);
    if (opens || (EXAMPLES.has(lower) && (lower !== "as" || previous?.lower === "such"))) {
      this.stated = true;
      this.isDoing = false;
    } else if (NEW_THOUGHT.has(lower)) this.stated = false;
  }

  private isVerb(word: Word, previous: Word | undefined, next: Word | undefined): boolean {
    const { lower, text } = word;
    const goesOn = next !== undefined && next.gap === "none" && next.lower !== "and" && next.lower !== "or";
    const isStart = this.chunk.length === 0;
    if (previous !== undefined && word.gap === "none" && ONLY_VERB_FOLLOWS.has(previous.lower)) return true;
    // "IT Support", "SAS Studio": a name, wherever a verb could not stand.
    if (this.hasLowerCase && !this.verbPlace && /^\p{Lu}/u.test(text)) return false;
    // "Temporary works", "electrical build": a noun follows an adjective.
    const isAfterAdjective = !isStart && (vagueAdjectives.has(previous!.lower) || endsLikeAdjective(previous!.lower));
    if (isAfterAdjective && !lower.endsWith("ing")) return false;
    // "so teams design for everyone"
    const isAfterPeople = !isStart && goesOn && /s$/.test(previous!.lower) && isPerson(previous!.lower);
    if (isAfterPeople && (nounVerbs.has(lower) || lower.endsWith("ing"))) return true;
    if (/.{2}ing$/.test(lower) && !NOT_VERBS.has(lower)) {
      const isWork = workNouns.has(lower);
      // "experience lacquering floors": the opener is not part of the phrase.
      const isAfterOpener = !isStart && !isWork && OPENERS.has(previous!.lower);
      if (!isStart && !isAfterOpener) return goesOn && !isWork && (hasForm(plainVerbs, lower, "ing") || hasForm(nounVerbs, lower, "ing"));
      // "Operating heavy equipment", but "operating systems"
      const isMoreOftenVerb = VERBS_FIRST.has(lower) || this.isDoing;
      if (isWork) return goesOn && (DETERMINERS.has(next.lower) || (isMoreOftenVerb && !AFTER_WORK_NOUN.has(next.lower)));
      if (this.stated && next?.gap === "none" && functionWords.has(next.lower)) return true;
      // "tiering accounts" is a duty, whatever the verb. "Knowledge of tiering models" is not.
      if ((!this.stated || this.isDoing) && goesOn) return true;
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

// The end of a name in capitals: "Good Manufacturing Practices".
const MAY_END_A_NAME = setOf("methodology methodologies practices principles concepts fundamentals");

// "outside the classroom", but not "outside sales"
function isOutsideOf(lower: string, next: Word | undefined): boolean {
  return /^(?:out|in)side$/.test(lower) && (next === undefined || next.gap !== "none" || functionWords.has(next.lower));
}

// "start-up", "follow-up", "built-in"
function isVerbAndParticle(lower: string): boolean {
  return /^\p{L}{2,}-(?:up|out|off|in|on|down|over|back)$/u.test(lower);
}

function isAdverb(lower: string): boolean {
  return /..ly$/.test(lower) && !/^(?:assembly|family|supply|anomaly|italy|early)$/.test(lower);
}

function isVague(lower: string): boolean {
  return vagueNouns.has(lower) || vagueNouns.has(singular(lower)) || isVerbAndParticle(lower);
}

function isPerson(lower: string): boolean {
  return personNouns.has(lower) || personNouns.has(singular(lower));
}

function isHarm(lower: string): boolean {
  return harms.has(lower) || harms.has(singular(lower));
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

function isCapital(word: Word | undefined): boolean {
  return /^\p{Lu}/u.test(word?.text ?? "");
}

// "High voltage cables" are one thing, and "high quality products" are praised.
function measures(word: Word, next: Word, hasMore: boolean): boolean {
  const isPraise = /^(?:quality|level|standard|performance|growth|impact|profile)/.test(next.lower);
  return hasMore && !isPraise && (word.lower === "high" || word.lower === "low");
}

function trimmed(words: readonly Word[], hasLowerCase: boolean): Word[] {
  let start = 0;
  // "SAP highly preferred" stops before the adverb.
  const adverb = words.findIndex((word, index) => index > 0 && isAdverb(word.lower));
  let end = adverb < 0 ? words.length : adverb;
  const isLeftOff = (word: Word, before: Word | undefined): boolean =>
    LEFT_OFF_THE_END.has(word.lower) &&
    !(hasLowerCase && MAY_END_A_NAME.has(word.lower) && isCapital(word) && isCapital(before));
  while (end > start && isLeftOff(words[end - 1]!, words[end - 2])) end--;
  while (start < end) {
    const word = words[start]!;
    const next = start + 1 < end ? words[start + 1] : undefined;
    const { lower } = word;
    const saysLittle =
      !isCode(word.text) && (vagueAdjectives.has(lower) || isAdverb(lower) || LEFT_OFF_THE_END.has(lower) || isVerbAndParticle(lower));
    // "Creative Commons": a capital inside a sentence belongs to the name.
    const startsName = hasLowerCase && word.gap !== "stop" && isCapital(word) && isCapital(next);
    const isBound = next !== undefined && (bindingAdjectives.has(lower) || measures(word, next, start + 2 < end));
    if (!saysLittle || startsName || isBound) break;
    start++;
  }
  return words.slice(start, end);
}

// A capital makes an ordinary word no name: "Partner with Product and Sales".
function isOrdinary(lower: string): boolean {
  return (
    functionWords.has(lower) || isVague(lower) || isPerson(lower) || vagueAdjectives.has(lower) || skillNouns.has(lower) ||
    workNouns.has(lower) || nounVerbs.has(lower) || plainVerbs.has(lower) || calendarAndPlaces.has(lower) ||
    hasForm(plainVerbs, lower, "ing")
  );
}

export function isOrdinaryWord(word: string): boolean {
  return isOrdinary(word.toLowerCase());
}

// What an employer invites to: "Enjoy paid holidays", "Work from home".
const INVITING = setOf("enjoy get receive earn take join love work grow learn have offer provide");
// Of the verbs that are nouns too, those that hardly name a benefit: "study leave", "travel insurance".
const OFFICE_VERBS = setOf("answer book check file log process record research review schedule");

// "Schedule dental appointments", "Selling gym memberships": work to do, not something on offer.
export function startsWithDuty(sentence: string): boolean {
  const first = plainForm(/^[^\p{L}\p{N}]*(\p{L}+)/u.exec(sentence.slice(0, 80))?.[1] ?? "");
  if (INVITING.has(first)) return false;
  return plainVerbs.has(first) || hasForm(plainVerbs, first, "ing") || OFFICE_VERBS.has(first) || hasForm(OFFICE_VERBS, first, "ing");
}

function isName(words: readonly Word[], startsLine: boolean): boolean {
  if (words.length === 1 && /^\p{L}+-\d|(?:ial|ical|ional)$/u.test(words[0]!.text)) return false;
  if (words.some((word) => isCode(word.text) && !calendarAndPlaces.has(word.lower))) return true;
  const isCapital = words.every((word) => /^\p{Lu}/u.test(word.text));
  return isCapital && !(startsLine && words.length === 1) && words.some((word) => !isOrdinary(word.lower));
}

// A telling word is one that is not on any list of plain words.
function isTellingWord({ lower }: Word): boolean {
  return !/^\d+$/.test(lower) && !isOrdinary(lower) && !endsLikeAdjective(lower);
}

const CERTIFICATES = setOf("license licence licensure certificate certification qualification accreditation");
const LICENSED = setOf("licensed certified registered chartered");
// "Must be a licensed plumber" asks for the licence, and "work with a licensed plumber" does not.
const BEFORE_OWN_LICENCE = new Set(["", "be", "are", "is", "as"]);

// "Electrician license", "licensed plumber": the work it is for has to be named.
function isCertificate(words: readonly Word[], lead: string): boolean {
  const last = words.at(-1)!.lower;
  const others = words.slice(0, -1);
  if (others.length === 0) return false;
  if (LICENSED.has(words[0]!.lower)) return personNouns.has(last) && !isVague(last) && BEFORE_OWN_LICENCE.has(lead);
  // "RICS membership", but not "gym membership"
  if (last === "membership") return others.every((word) => isCode(word.text));
  if (!CERTIFICATES.has(last)) return false;
  return others.some((word) => isTellingWord(word) || isPerson(word.lower) || workNouns.has(word.lower));
}

// "Whitby", "South Oxfordshire": names of places look like names of tools, but for their endings.
function isPlace({ text, lower }: Word): boolean {
  return calendarAndPlaces.has(lower) || /^\p{Lu}\p{Ll}{2,}(?:ford|field|shire|bury|burgh|chester|mouth|borough|ville|ham|ton|by)$/u.test(text);
}

// How sure the grammar is that a phrase is a requirement: 3 for a tool in a list after "such as", 1 for
// the object of a duty, 0 for what is left out. One plain word gets 1, and `phrasesIn` looks at its list.
function confidenceOf(words: readonly Word[], chunk: Chunk, named: boolean, items: number): 0 | 1 | 2 | 3 {
  const last = words.at(-1)!.lower;
  const isSkill = skillNouns.has(last);
  const isWeak = isVague(last) || endsLikeAdjective(last) || vagueAdjectives.has(last);
  const isTelling = words.slice(0, -1).some(isTellingWord);
  // "Tools: Xero, Sage" is a list, and "Name: Ann Example" is not.
  const stated = chunk.stated && !(chunk.afterColon && items < 2);
  if (words.every(isPlace)) return 0;
  if (words.length === 1) {
    if (named) return stated ? 3 : isWeak || !isCode(words[0]!.text) ? 0 : 1;
    // Never one as wide as "training" or "software".
    return isWeak || isSkill || !stated || plainVerbs.has(last) || /ness$/.test(last) ? 0 : 1;
  }
  if (isSkill) {
    if (stated) return isTelling || named ? 3 : 2;
    return isTelling && isWeak ? 2 : isWeak ? 0 : 1;
  }
  // "API 5L X70", "AWS D1.1": codes side by side name a standard.
  if (!stated) return named && words.every((word) => isCode(word.text)) ? 1 : 0;
  if (named) return isWeak ? (isTelling ? 2 : 0) : 3;
  if (isWeak) return 0;
  // "Pressure washers": plain nouns in front of a telling one.
  const isNamedByLast = isTellingWord(words.at(-1)!) && !words.slice(0, -1).some((word) => endsLikeAdjective(word.lower));
  return isTelling ? 2 : isNamedByLast ? 1 : 0;
}

const UNFIT_FOR_LABEL = /['\u2019](?:s\b| |$)|\b\d+0s\b|[^\p{L}\p{N}\p{M} +#&/'\u2019.\-\u2011]/u;

type Line = { words: Word[]; hasLowerCase: boolean };

function phraseFrom(chunk: Chunk, line: Line, text: string, items: number): Phrase | null {
  let words = trimmed(chunk.words, line.hasLowerCase);
  // "State nursing license": who issues it is left out.
  if (words[0]?.lower === "state" && CERTIFICATES.has(words.at(-1)!.lower)) words = words.slice(1);
  const first = words[0];
  const last = words.at(-1);
  if (first === undefined || last === undefined || words.length > MAX_WORDS) return null;
  // "3 projects" is an amount. "18th Edition" and "3D printing" are names.
  if (/^\d/.test(first.text) && !/^(?:\d+(?:st|nd|rd|th)|\d[A-JLN-Z])$/.test(first.text)) return null;
  const label = text.slice(first.start, last.end).replace(/\s+/g, " ");
  // "people's homes", "1000s", initials without their last stop, and phrases with a quotation mark or the like inside
  if (label.length > MAX_LENGTH || UNFIT_FOR_LABEL.test(label) || INITIALS.test(label)) return null;
  const offset = first.start;
  if (isCertificate(words, chunk.lead)) return { label, offset, kind: "certificate", confidence: 3 };
  if (isPerson(last.lower) || vacancyNouns.has(singular(last.lower)) || last.lower === "bonus") return null;
  // Three words in capitals may be a list of names.
  const isMixedCase = line.hasLowerCase || line.words.length <= 3;
  const named = isMixedCase && isName(words, first === line.words[0]);
  const confidence = confidenceOf(words, chunk, named, items);
  return confidence === 0 ? null : { label, offset, kind: named ? "name" : "plain", confidence };
}

// "TX, OH or GA", and "MD" in "Westminster, MD"
function isState(chunk: Chunk, before: Chunk | undefined, after: Chunk | undefined): boolean {
  const isCodeOfState = (other: Chunk | undefined): boolean =>
    other?.list === chunk.list && other.words.length === 1 && /^[A-Z]{2}$/.test(other.words[0]!.text) && stateCodes.has(other.words[0]!.lower);
  if (!isCodeOfState(chunk)) return false;
  const isAfterTown = before?.list === chunk.list && chunk.words[0]!.gap === "list" && /^\p{Lu}\p{Ll}/u.test(before.words.at(-1)!.text);
  return isAfterTown || isCodeOfState(before) || isCodeOfState(after);
}

// The phrases of one line. One plain word is a term only in a list of three or more that also names
// something surer: "sash windows, dovetail joints and staircases", but not "blood, needles and heights".
function phrasesOf(line: Line, text: string, isKnown: (term: string) => boolean): Phrase[] {
  const chunks = new LineReader(line.hasLowerCase).read(line.words);
  const items = new Map<number, number>();
  for (const { list } of chunks) items.set(list, (items.get(list) ?? 0) + 1);
  // "Assault, sex work and self harm": one harm in a list says what the whole list is.
  const ofHarms = new Set(chunks.filter(({ words }) => isHarm(words.at(-1)!.lower)).map(({ list }) => list));
  const read = chunks.map((chunk, index) => ({
    list: chunk.list,
    phrase: ofHarms.has(chunk.list) || isState(chunk, chunks[index - 1], chunks[index + 1]) ? null : phraseFrom(chunk, line, text, items.get(chunk.list)!),
  }));
  const isPlainWord = ({ kind, label }: Phrase): boolean => kind === "plain" && !label.includes(" ");
  const sureLists = new Set<number>();
  for (const { list, phrase } of read) {
    if (phrase !== null && items.get(list)! >= 3 && (!isPlainWord(phrase) || isKnown(phrase.label))) sureLists.add(list);
  }
  // "Harrogate, York and Leeds": a name beside a place is another place.
  const placeLists = new Set(chunks.filter(({ words }) => words.every(isPlace)).map(({ list }) => list));
  return read.flatMap(({ list, phrase }): Phrase[] => {
    if (phrase === null) return [];
    if (isPlainWord(phrase)) return sureLists.has(list) ? [{ ...phrase, confidence: 2 }] : [];
    return placeLists.has(list) && /^\p{Lu}\p{Ll}+$/u.test(phrase.label) && !isKnown(phrase.label) ? [] : [phrase];
  });
}

// What the lines ask for, each phrase once, in the order of the text. `isKnown` tells the names of skills.
export function phrasesIn(text: string, isKnown: (term: string) => boolean): Phrase[] {
  const found = new Map<string, Phrase>();
  let base = 0;
  for (const written of text.split("\n")) {
    const words = wordsOf(written, base);
    base += written.length + 1;
    const line = { words, hasLowerCase: words.some((word) => /^\p{Ll}/u.test(word.text)) };
    for (const phrase of phrasesOf(line, text, isKnown)) {
      const key = phrase.label.toLowerCase();
      const earlier = found.get(key);
      if (earlier === undefined || earlier.confidence < phrase.confidence) found.set(key, phrase);
    }
    if (found.size >= MAX_PHRASES) break;
  }
  return [...found.values()];
}
