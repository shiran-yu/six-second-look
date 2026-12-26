// Where each word of a page stands, for shared/printed.ts.

import { wordsIn } from "../../shared/printed.ts";
import type { PrintedPage } from "../../shared/printed.ts";
import { textWidth } from "./layout.ts";
import type { Layout, Line } from "./layout.ts";
import { ABOVE_BASELINE, BELOW_BASELINE, fraction } from "./svg.ts";

/** A line that goes on with the sentence of the one above it. */
function isContinuation(line: Line, above: Line | undefined, layout: Layout): boolean {
  if (above === undefined || JSON.stringify(line.style) !== JSON.stringify(above.style)) return false;
  const step = line.y - above.y;
  const isBullet = layout.dots.some((dot) => dot.x < line.x && dot.y < line.y && dot.y > line.y - line.style.size);
  return Math.abs(step - line.style.size * layout.leading) < 0.1 && !isBullet && !/[.:;,]$/.test(above.text);
}

export function printOf(layout: Layout): PrintedPage {
  const words = layout.lines.flatMap((line, index) => {
    const found = wordsIn(line.text);
    return found.map(({ text, at }, place): PrintedPage["words"][number] => {
      const last = found[place - 1];
      const before =
        last === undefined
          ? isContinuation(line, layout.lines[index - 1], layout) ? " " : "\n"
          : line.text.slice(last.at + last.text.length, at);
      const x = line.x + textWidth(line.text.slice(0, at), layout.face, line.style);
      return [text, before, index, fraction(x, layout.width), fraction(textWidth(text, layout.face, line.style), layout.width)];
    });
  });
  return {
    lines: layout.lines.map(({ y, style: { size } }) => [
      fraction(y - ABOVE_BASELINE * size, layout.height),
      fraction((ABOVE_BASELINE + BELOW_BASELINE) * size, layout.height),
    ]),
    words,
  };
}
