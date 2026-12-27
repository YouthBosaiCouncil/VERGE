import {
  steps,
  type Phase,
  type Option,
  type View,
  type Role,
} from "../src/types";
import * as z from "zod/mini";
export const command = z.discriminatedUnion("type", [
  z.object({ type: z.literal("vote"), value: z.enum(["A", "B"]) }),
  z.object({ type: z.literal("advance"), phase: z.enum(steps) }),
]);
export interface Game {
  phase: Phase;
  host: string;
  solo: boolean;
  expires: number;
  pairs: { token: string; vote: Option | null }[];
}
export function create(solo: boolean, host: string): Game {
  return {
    phase: solo ? "quiz" : "lobby",
    solo,
    host,
    expires: Date.now() + 86400000,
    pairs: solo ? [{ token: host, vote: null }] : [],
  };
}
export function join(g: Game, token: string) {
  if (g.phase !== "lobby") throw Error("すでにゲームが始まっています。");
  if (g.pairs.length >= 20) throw Error("このルームは満員です。");
  g.pairs.push({ token, vote: null });
}
export interface Identity {
  role: Role;
  pair: number | null;
}
export function identify(g: Game, token: string): Identity | null {
  if (token === g.host)
    return g.solo ? { role: "solo", pair: 1 } : { role: "gm", pair: null };
  if (g.solo) return null;
  if (token === "screen") return { role: "screen", pair: null };
  const i = g.pairs.findIndex((p) => p.token === token);
  return i < 0 ? null : { role: "pair", pair: i + 1 };
}
export function act(g: Game, who: Identity, msg: z.infer<typeof command>) {
  if (msg.type === "vote") {
    if (!who.pair || g.phase !== "quiz") throw Error("現在は回答できません。");
    g.pairs[who.pair - 1].vote = msg.value;
    return;
  }
  if (
    !["gm", "solo"].includes(who.role) ||
    msg.phase !== g.phase ||
    g.phase === "end"
  )
    throw Error("進行状況を確認してください。");
  if (!g.pairs.length) throw Error("参加者を待っています。");
  if (g.solo && g.phase === "quiz") {
    if (!g.pairs[0].vote) throw Error("回答を選んでください。");
    g.phase = "reveal";
  } else g.phase = steps[steps.indexOf(g.phase) + 1];
}
const answer = "A";
export function project(g: Game, who: Identity): View {
  const mine = who.pair ? g.pairs[who.pair - 1].vote : null;
  const votes = g.pairs.flatMap((p) => (p.vote ? [p.vote] : []));
  const v: View = {
    ...who,
    phase: g.phase,
    total: g.pairs.length,
    count: votes.length,
    mine,
  };
  if (who.role === "gm")
    v.roster = g.pairs.map((p, i) => ({ num: i + 1, answered: !!p.vote }));
  if (steps.indexOf(g.phase) >= steps.indexOf("reveal")) {
    const countA = votes.filter((v) => v === "A").length;
    // Group totals only. Never publish the order of individual votes.
    const scores = { A: countA, B: votes.length - countA };
    v.result = {
      answer,
      explanation:
        "これを「通電火災」といいます。家具の下で傷ついた配線に再び電気が流れたり、倒れたヒーターに電源が入ったりすると、火災につながることがあります。",
      scores,
      lp: mine === answer ? 1 : 0,
    };
  }
  return v;
}
