export type Option = "A" | "B";
export type Role = "gm" | "pair" | "screen" | "solo";
export const steps = [
  "lobby",
  "quiz",
  "locked",
  "reveal",
  "think",
  "talk",
  "review",
  "end",
] as const;
export type Phase = (typeof steps)[number];
export interface View {
  role: Role;
  phase: Phase;
  pair: number | null;
  total: number;
  count: number;
  mine: Option | null;
  roster?: { num: number; answered: boolean }[];
  result?: {
    answer: Option;
    explanation: string;
    scores: Record<Option, number>;
    lp: number;
  };
}
export const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const validCode = (code: string) =>
  code.length === 6 && [...code].every((c) => alphabet.includes(c));
