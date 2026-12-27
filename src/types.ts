export type Option = "A" | "B";
export type Role = "gm" | "solo" | "pair" | "screen";
export type Course = "short" | "standard";
export const courses = { short: "短縮版", standard: "標準版" };
export type Phase =
  "lobby" | "quiz" | "locked" | "reveal" | "think" | "talk" | "review" | "end";
export const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const validCode = (c: string) =>
  c.length === 6 && [...c].every((x) => alphabet.includes(x));
export interface Prompt {
  id: string;
  scene: string;
  title: string;
  question: string;
  options: Record<Option, string>;
  kind: "quiz" | "dialogue";
}
export interface Reading {
  explanation: string;
  source: string;
  publisher: string;
}
export interface Card extends Prompt, Reading {
  note: string;
  answer?: Option;
  followup?: string;
}
export interface View {
  role: Role;
  pair: number | null;
  total: number;
  count: number;
  mine: Option | null;
  phase: Phase;
  revision: number;
  course: Course;
  edition: string;
  index: number;
  length: number;
  paused: boolean;
  elapsed: number;
  lp: number;
  prompt?: Prompt;
  note?: string;
  roster?: {
    num: number;
    answered: boolean;
    paper: boolean;
    vote?: Option;
    pin?: string;
    lp: number;
    online: boolean;
  }[];
  result?: Reading & {
    answer: Option;
    scores: Record<Option, number>;
    lp: number;
  };
  review?: Reading & { followup: string };
  history: {
    id: string;
    question: string;
    mine: Option | null;
    answer: string;
    lp: number;
    explanation: string;
    void: boolean;
  }[];
  winners?: number[];
  best?: number;
  survey?: string;
}
export type Action =
  | { type: "vote"; value: Option; paper?: number }
  | { type: "advance" | "pause" | "skip" | "end" | "paper" }
  | { type: "void"; id: string }
  | { type: "transfer"; pair: number };
