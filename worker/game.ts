import type { Course, Option, Phase, Role, View } from "../src/types";
import { lesson, type Item } from "./content";
import * as z from "zod/mini";
const pair = z.number().check(z.int(), z.minimum(1), z.maximum(20));
export const command = z.object({
  revision: z.number(),
  op: z.string().check(z.minLength(1), z.maxLength(48)),
  action: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("vote"),
      value: z.enum(["A", "B"]),
      paper: z.optional(pair),
    }),
    z.object({ type: z.literal("transfer"), pair }),
    z.object({ type: z.literal("void"), id: z.string() }),
    z.object({ type: z.literal("advance") }),
    z.object({ type: z.literal("paper") }),
    z.object({ type: z.literal("skip") }),
    z.object({ type: z.literal("pause") }),
    z.object({ type: z.literal("end") }),
  ]),
});
type Member = {
  token: string;
  paper: boolean;
  votes: Record<string, Option>;
  pin?: string;
  until?: number;
};
export interface Game {
  phase: Phase;
  solo: boolean;
  host: string;
  expires: number;
  index: number;
  course: Course;
  edition: string;
  deck: Item[];
  pairs: Member[];
  published: string[];
  invalid: string[];
  revision: number;
  recent: string[];
  since: number;
  pausedAt: number;
}
const member = (token: string, paper = false): Member => ({
  token,
  paper,
  votes: {},
});
export function create(solo: boolean, host: string, course: Course): Game {
  const deck = lesson.items.filter((x) => course === "standard" || x.short);
  return {
    phase: solo ? initial(deck[0]) : "lobby",
    solo,
    host,
    expires: Date.now() + 86400000,
    index: 0,
    course,
    edition: lesson.edition,
    deck,
    pairs: solo ? [member(host)] : [],
    published: [],
    invalid: [],
    revision: 0,
    recent: [],
    since: Date.now(),
    pausedAt: 0,
  };
}
function initial(x: Item) {
  return x.kind === "quiz" ? "quiz" : "think";
}
export function join(g: Game, token: string, pin = "", paper = false) {
  if (g.phase === "end") throw Error("終了したルームです。");
  if (pin) {
    const old = g.pairs.find((p) => p.pin === pin);
    if (!old || !old.until || old.until < Date.now())
      throw Error("再参加番号が無効か、期限切れです。");
    old.token = token;
    delete old.pin;
    delete old.until;
    return;
  }
  if (g.phase !== "lobby") throw Error("すでにゲームが始まっています。");
  if (g.pairs.length >= 20) throw Error("このルームは満員です。");
  g.pairs.push(member(token, paper));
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
  const i = g.pairs.findIndex((p) => !p.paper && p.token === token);
  return i < 0 ? null : { role: "pair", pair: i + 1 };
}
function setPhase(g: Game, phase: Phase) {
  g.phase = phase;
  g.since = Date.now();
  g.pausedAt = 0;
  g.revision++;
  if (phase === "end") g.expires = Date.now() + 86400000;
}
function next(g: Game) {
  g.index++;
  setPhase(g, g.index === g.deck.length ? "end" : initial(g.deck[g.index]));
}
const deny = (): never => {
  throw Error("現在は操作できません。進行状況を確認してください。");
};
export function act(g: Game, who: Identity, msg: z.infer<typeof command>) {
  const a = msg.action,
    gm = who.role === "gm",
    card = g.deck[g.index];
  if (
    g.phase === "end" ||
    msg.revision !== g.revision ||
    g.recent.includes(msg.op)
  )
    return deny();
  if (a.type === "vote") {
    const n = a.paper ?? who.pair;
    if (
      !n ||
      g.phase !== "quiz" ||
      g.pausedAt ||
      (a.paper && (!gm || !g.pairs[n - 1]?.paper))
    )
      return deny();
    g.pairs[n - 1].votes[card.id] = a.value;
  } else {
    if (!gm && who.role !== "solo") return deny();
    switch (a.type) {
      case "paper":
        if (!gm) return deny();
        join(g, crypto.randomUUID(), "", true);
        break;
      case "transfer": {
        const p = g.pairs[a.pair - 1];
        if (!gm || !p || p.paper) return deny();
        let pin: string;
        do {
          pin = crypto.randomUUID().slice(0, 8).toUpperCase();
        } while (g.pairs.some((p) => p.pin === pin));
        p.pin = pin;
        p.until = Date.now() + 300000;
        break;
      }
      case "void":
        if (!gm || !g.published.includes(a.id) || g.invalid.includes(a.id))
          return deny();
        g.invalid.push(a.id);
        g.revision++;
        break;
      case "pause":
        if (g.phase === "lobby") return deny();
        if (g.pausedAt) {
          g.since += Date.now() - g.pausedAt;
          g.pausedAt = 0;
        } else g.pausedAt = Date.now();
        g.revision++;
        break;
      case "end":
        setPhase(g, "end");
        break;
      case "skip":
        if (
          g.pausedAt ||
          !["think", "talk", "quiz", "locked"].includes(g.phase)
        )
          return deny();
        next(g);
        break;
      case "advance":
        if (g.pausedAt || !g.pairs.length) return deny();
        switch (g.phase) {
          case "lobby":
            setPhase(g, initial(card));
            break;
          case "quiz":
            if (!g.solo) {
              setPhase(g, "locked");
              break;
            }
            if (!g.pairs[0].votes[card.id]) return deny();
          // A solo vote can be revealed immediately.
          case "locked":
            g.published.push(card.id);
            setPhase(g, "reveal");
            break;
          case "think":
            setPhase(g, "talk");
            break;
          case "talk":
            setPhase(g, "review");
            break;
          case "review":
          case "reveal":
            next(g);
            break;
        }
    }
  }
  g.recent = [...g.recent.slice(-127), msg.op];
}
export function project(
  g: Game,
  who: Identity,
  connected = new Set<number>(),
): View {
  const me = who.pair ? g.pairs[who.pair - 1] : undefined;
  const done = g.deck.filter(
    (x) => x.kind === "quiz" && g.published.includes(x.id),
  );
  const scored = (p: Member | undefined, x: Item) =>
    Number(
      x.kind === "quiz" &&
        !g.invalid.includes(x.id) &&
        p?.votes[x.id] === x.answer,
    );
  const totals = g.pairs.map((p) => done.reduce((n, x) => n + scored(p, x), 0));
  const { phase, index } = g;
  const x = phase === "lobby" || phase === "end" ? undefined : g.deck[index];
  const votes = x
    ? g.pairs.flatMap((p) => (p.votes[x.id] ? [p.votes[x.id]] : []))
    : [];
  const v: View = {
    ...who,
    index,
    phase,
    total: g.pairs.length,
    count: votes.length,
    mine: x && me ? (me.votes[x.id] ?? null) : null,
    lp: who.pair ? totals[who.pair - 1] : 0,
    course: g.course,
    edition: g.edition,
    revision: g.revision,
    length: g.deck.length,
    elapsed: (g.pausedAt || Date.now()) - g.since,
    paused: !!g.pausedAt,
    history: [],
  };
  if (who.role === "gm") {
    v.roster = g.pairs.map((p, i) => ({
      num: i + 1,
      answered: !!(x && p.votes[x.id]),
      paper: p.paper,
      vote: x && p.paper ? p.votes[x.id] : undefined,
      lp: totals[i],
      pin: p.until && p.until > Date.now() ? p.pin : undefined,
      online: connected.has(i + 1),
    }));
    v.note = x?.note;
  }
  if (phase === "end" || who.role === "gm" || phase === "reveal") {
    v.history = done.map((q) => ({
      id: q.id,
      question: q.question,
      mine: me?.votes[q.id] ?? null,
      answer: q.kind === "quiz" ? q.answer + "　" + q.options[q.answer] : "",
      lp: scored(me, q),
      explanation: q.explanation,
      void: g.invalid.includes(q.id),
    }));
  }
  if (phase === "end" && done.some((q) => !g.invalid.includes(q.id))) {
    v.best = Math.max(...totals);
    v.winners = totals.flatMap((n, i) => (n === v.best ? [i + 1] : []));
  }
  if (x) {
    const {
      id,
      scene,
      title,
      kind,
      question,
      options,
      explanation,
      source,
      publisher,
    } = x;
    v.prompt = { id, scene, title, kind, question, options };
    if (phase === "reveal" && x.kind === "quiz") {
      const A = votes.filter((o) => o === "A").length;
      v.result = {
        answer: x.answer,
        explanation,
        source,
        publisher,
        scores: { A, B: votes.length - A },
        lp: scored(me, x),
      };
    }
    if (phase === "review" && x.kind === "dialogue")
      v.review = { followup: x.followup, explanation, source, publisher };
  }
  return v;
}
