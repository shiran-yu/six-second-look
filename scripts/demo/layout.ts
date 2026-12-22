// Measures text and places lines for the demo pages.
// Advance widths are from Adobe's Core 14 font metrics for Helvetica and Times, copyright Adobe
// Systems Incorporated. Arial, Liberation Sans, Times New Roman and Liberation Serif share them.

export type Face = "sans" | "serif";

export type Style = {
  size: number;
  bold?: boolean;
  italic?: boolean;
  grey?: boolean;
};

// One piece of text on one baseline, in points from the top left of the page.
export type Line = {
  text: string;
  x: number;
  y: number; // baseline
  width: number;
  style: Style;
};

export type Block = { x: number; y: number; width: number; height: number; tint: number }; // tint 0 is white, 1 is black
export type Dot = { x: number; y: number; radius: number };

export type Layout = {
  face: Face;
  width: number;
  height: number;
  bodySize: number;
  leading: number; // line height as a multiple of the text size
  lines: Line[]; // in reading order
  blocks: Block[];
  dots: Dot[];
};

// Widths of the characters from space to tilde, in thousandths of the text size.
const sans = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556,
  556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278,
  500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469,
  556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500,
  278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const sansBold = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556,
  556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278,
  556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584,
  556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556,
  333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];
const serif = [
  250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, 500, 500, 500, 500, 500,
  500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444, 921, 722, 667, 667, 722, 611, 556, 722, 722, 333,
  389, 722, 611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469,
  500, 333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389,
  278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541,
];
const serifBold = [
  250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250, 278, 500, 500, 500, 500, 500,
  500, 500, 500, 500, 500, 333, 333, 570, 570, 570, 500, 930, 722, 667, 722, 722, 667, 611, 778, 778, 389,
  500, 778, 667, 944, 722, 778, 611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333, 278, 333, 581,
  500, 333, 500, 556, 444, 556, 444, 333, 500, 556, 278, 333, 556, 278, 833, 556, 500, 556, 556, 444, 389,
  333, 556, 500, 722, 500, 500, 444, 394, 220, 394, 520,
];
const serifItalic = [
  250, 333, 420, 500, 500, 833, 778, 214, 333, 333, 500, 675, 250, 333, 250, 278, 500, 500, 500, 500, 500,
  500, 500, 500, 500, 500, 333, 333, 675, 675, 675, 500, 920, 611, 611, 667, 722, 611, 611, 722, 722, 333,
  444, 667, 556, 833, 667, 722, 611, 722, 611, 500, 556, 722, 611, 833, 611, 556, 556, 389, 278, 389, 422,
  500, 333, 500, 500, 444, 500, 444, 278, 500, 500, 278, 278, 444, 278, 722, 500, 500, 500, 500, 389, 389,
  278, 500, 444, 667, 444, 444, 389, 400, 275, 400, 541,
];

function widthTable(face: Face, style: Style): readonly number[] {
  // Slanted Helvetica keeps the upright widths.
  if (face === "sans") return style.bold === true ? sansBold : sans;
  if (style.bold === true && style.italic === true) throw new Error("No widths for bold italic Times.");
  if (style.bold === true) return serifBold;
  return style.italic === true ? serifItalic : serif;
}

function characterWidth(character: string, face: Face, table: readonly number[]): number {
  if (character === "\u2013") return face === "sans" ? 556 : 500; // en dash
  if (character === "\u00b7") return face === "sans" ? 278 : 250; // middle dot
  const width = table[character.charCodeAt(0) - 32];
  if (width === undefined) throw new Error(`No width for the character "${character}".`);
  return width;
}

export function textWidth(text: string, face: Face, style: Style): number {
  const table = widthTable(face, style);
  let thousandths = 0;
  for (const character of text) thousandths += characterWidth(character, face, table);
  return (thousandths * style.size) / 1000;
}

function wrap(text: string, maxWidth: number, face: Face, style: Style): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    const longer = current === "" ? word : `${current} ${word}`;
    if (current !== "" && textWidth(longer, face, style) > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = longer;
    }
  }
  lines.push(current);
  return lines;
}

export type Column = {
  // Places text, wrapped to the column, and moves down past it.
  text(text: string, style: Style, align?: "left" | "center"): void;
  // A left piece and a right-aligned piece on one baseline.
  row(left: string, leftStyle: Style, right: string, rightStyle: Style): void;
  bullets(items: readonly string[], style: Style): void;
  rule(tint: number): void;
  space(points: number): void;
};

// Writes downwards from `top`. Every call adds to the layout it was made for.
export function column(layout: Layout, left: number, width: number, top: number): Column {
  let cursor = top;

  const put = (text: string, style: Style, x: number, baseline: number): void => {
    const lineWidth = textWidth(text, layout.face, style);
    if (x < left - 0.01 || x + lineWidth > left + width + 0.01) {
      throw new Error(`Too wide for its column: "${text}"`);
    }
    layout.lines.push({ text, x, y: baseline, width: lineWidth, style });
  };

  const moveDown = (style: Style): void => {
    cursor += style.size * layout.leading;
    if (cursor > layout.height) throw new Error("The page is full.");
  };

  const wrapped = (words: string, style: Style, indent: number, centred: boolean): void => {
    for (const line of wrap(words, width - indent, layout.face, style)) {
      const slack = width - indent - textWidth(line, layout.face, style);
      put(line, style, left + indent + (centred ? slack / 2 : 0), cursor + style.size);
      moveDown(style);
    }
  };

  return {
    text(words, style, align = "left") {
      wrapped(words, style, 0, align === "center");
    },
    row(leftText, leftStyle, rightText, rightStyle) {
      const baseline = cursor + leftStyle.size;
      put(leftText, leftStyle, left, baseline);
      put(rightText, rightStyle, left + width - textWidth(rightText, layout.face, rightStyle), baseline);
      moveDown(leftStyle);
    },
    bullets(items, style) {
      for (const item of items) {
        layout.dots.push({
          x: left + style.size * 0.25,
          y: cursor + style.size * 0.66,
          radius: style.size * 0.14,
        });
        wrapped(item, style, style.size * 0.9, false);
      }
    },
    rule(tint) {
      layout.blocks.push({ x: left, y: cursor, width, height: 0.6, tint });
    },
    space(points) {
      cursor += points;
    },
  };
}
