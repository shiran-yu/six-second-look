// The design system. Everything a page needs is exported from this file.
//
// Colour rules: the highlighter means "remembered" and nothing else. A dashed
// outline means "tapped or named but never there". Samples are grey and labelled.
//
// Layout classes from src/styles (plain class names, no component needed):
//   display, title, lede, eyebrow, muted, figure (tabular figures)
//   stack, stack--tight, stack--loose (vertical rhythm), cluster (wrapping row)
//   split (two columns from 56rem up, one below)
//   table, table-scroll, is-own (the visitor's own row), is-sample (grey)
//   visually-hidden

import type { ReactNode } from "react";

/** Position on the page as fractions of its width and height, as in the schema. */
export interface FractionalBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FractionalPoint {
  x: number;
  y: number;
}

export interface ButtonProps {
  children: ReactNode;
  /** "primary" is solid ink: use one per view. Default "primary". */
  variant?: "primary" | "quiet";
  size?: "regular" | "large";
  /** Internal path. The button becomes a link and the props below are ignored. */
  to?: string;
  type?: "button" | "submit";
  onClick?: () => void;
  disabled?: boolean;
  /** Work in progress: presses are ignored and focus stays on the button. */
  busy?: boolean;
}

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "url";
  hint?: string;
  /** A plain sentence. The field is marked invalid while this is set. */
  error?: string | null;
  disabled?: boolean;
  autoComplete?: string;
  maxLength?: number;
}

export interface TextAreaProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  hint?: string;
  error?: string | null;
  disabled?: boolean;
  maxLength?: number;
  /** Takes the focus when it appears. */
  autoFocus?: boolean;
}

export interface NoticeProps {
  /** "problem" is announced at once to assistive tech. Default "plain". */
  tone?: "plain" | "problem";
  title?: string;
  children: ReactNode;
}

export interface SheetProps {
  pageWidth: number;
  pageHeight: number;
  /** The page image. It fills the sheet. */
  imageUrl?: string;
  imageAlt?: string;
  onImageLoad?: () => void;
  onImageError?: () => void;
  /**
   * "viewport" keeps the whole sheet on screen without scrolling. Default "width".
   * The CSS variable --sheet-reserve (default 11rem) is the height left for everything else.
   */
  fit?: "width" | "viewport";
  /** Makes the sheet a tap target. Keyboard users pick one of nine regions. */
  onPick?: (point: FractionalPoint) => void;
  /** Layers and boxes drawn over the page: HighlightLayer, GlanceDots, SheetBox. */
  children?: ReactNode;
}

/** A child of Sheet placed by a fractional box. */
export interface SheetBoxProps {
  box: FractionalBox;
  className?: string;
  children?: ReactNode;
}

export interface HighlightBox {
  id: string;
  box: FractionalBox;
  /** Share of people who remembered, 0 to 1. Zero draws a thin outline, no highlighter. */
  strength: number;
  /** Visual tier when strength > 0. Default "remembered" (or "untested" when isUntested is true). */
  tone?: "remembered" | "picked" | "untested";
  /** Named, but not among the tested terms: a line under it, no highlighter. */
  isUntested?: boolean;
  /** Short text pinned to the box, such as "7 of 12". */
  label?: string;
}

/** A child of Sheet. */
export interface HighlightLayerProps {
  boxes: HighlightBox[];
  /** What the marks show, in words, for people who cannot see them. */
  description: string;
}

export interface StopwatchRingProps {
  /** When the look ends, on the performance.now() clock. Null shows a full ring that waits. */
  deadline: number | null;
  /** Length of a full ring. Default 6000. */
  durationMs?: number;
  /** Called once when the deadline passes, also in a background tab. */
  onDone?: () => void;
  size?: "regular" | "small";
}

export interface ChipProps {
  children: ReactNode;
  pressed: boolean;
  onToggle: (pressed: boolean) => void;
  disabled?: boolean;
}

export interface ChoiceOption<Value extends string> {
  value: Value;
  label: string;
  hint?: string;
}

export interface ChoiceProps<Value extends string> {
  /** The question. */
  legend: string;
  options: ChoiceOption<Value>[];
  value: Value | null;
  onChange: (value: Value) => void;
  /** "row" puts short options side by side. Default "stack". */
  layout?: "stack" | "row";
  disabled?: boolean;
}

export interface MeterProps {
  label: string;
  count: number;
  total: number;
  /** "decoy" is the dashed mark for terms that were never on the page. Default "remembered". */
  tone?: "remembered" | "decoy" | "sample";
  /** Small text after the label, such as "asked by the posting". */
  note?: string;
}

export interface GlancePoint {
  id: string;
  x: number;
  y: number;
  /** "own" is the visitor's tap, "sample" is a labelled sample answer. Default "real". */
  tone?: "real" | "own" | "sample";
}

/** A child of Sheet. */
export interface GlanceDotsProps {
  points: GlancePoint[];
  /** What the dots show, in words, for people who cannot see them. */
  description: string;
}

export interface SkeletonProps {
  /** "sheet" is a page-shaped block. Default "lines". */
  shape?: "lines" | "sheet";
  /** Default 3. */
  lines?: number;
}

/** One term outside the sheet, in a sentence, a list or a legend. */
export interface MarkProps {
  tone: "remembered" | "picked" | "untested" | "sample" | "decoy";
  /** Highlighter strength for "remembered" or "picked", 0 to 1. Default 1. */
  strength?: number;
  children: ReactNode;
}

export interface PageProps {
  /** Shown in the browser tab before the product name. */
  title?: string;
  /** "text" is a reading column, "wide" fits a sheet beside results. Default "text". */
  width?: "text" | "wide";
  /** What the product does, beside its name. */
  tagline?: string;
  /** No footer and a smaller header, for the timed look. */
  minimal?: boolean;
  children: ReactNode;
}

export interface LinkProps {
  /** Internal path, with an optional query and hash. */
  to: string;
  className?: string;
  children: ReactNode;
}

export interface RouterLocation {
  pathname: string;
  search: string;
  /** Starts with "#" when present. The owner key on /results is hash.slice(1). */
  hash: string;
}

export { Button } from "./Button.tsx";
export { TextField } from "./TextField.tsx";
export { TextArea } from "./TextArea.tsx";
export { Notice } from "./Notice.tsx";
export { Sheet, SheetBox } from "./Sheet.tsx";
export { HighlightLayer } from "./HighlightLayer.tsx";
export { StopwatchRing } from "./StopwatchRing.tsx";
export { Chip } from "./Chip.tsx";
export { Choice } from "./Choice.tsx";
export { Meter } from "./Meter.tsx";
export { GlanceDots } from "./GlanceDots.tsx";
export { Skeleton } from "./Skeleton.tsx";
export { SlowNote } from "./SlowNote.tsx";
export { Mark } from "./Mark.tsx";
export { Page } from "./Page.tsx";

// Routing: useRouteParam("slug") is null when the route has no such part.
export { Link, navigate, useLocation, useRouteParam } from "../router.tsx";
