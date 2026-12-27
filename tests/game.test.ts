import { expect, test } from "vitest";
import {
  act,
  create,
  identify,
  join,
  project,
  command,
  type Identity,
} from "../worker/game";
import type { Action, Course } from "../src/types";
function setup(course: Course = "short") {
  const g = create(false, "host-secret", course);
  join(g, "a-secret");
  join(g, "b-secret");
  const host = identify(g, g.host)!,
    player = identify(g, "a-secret")!,
    screen = identify(g, "screen")!;
  const doIt = (action: Action, who: Identity = host) =>
    act(g, who, { action, revision: g.revision, op: crypto.randomUUID() });
  const advance = () => doIt({ type: "advance" });
  return { g, player, host, screen, advance, doIt };
}
for (const c of ["short", "standard"] as const) {
  test(c + " full session, scoped answers, ties, scoring and privacy", () => {
    const { g, player, screen, advance, doIt } = setup(c);
    expect(g.deck.length).toBe(c === "short" ? 5 : 14);
    advance();
    for (const card of g.deck) {
      const v = project(g, screen);
      expect(JSON.stringify(v)).not.toContain("secret");
      expect(v.note).toBeUndefined();
      expect(v.result).toBeUndefined();
      expect(v.prompt).not.toHaveProperty("answer");
      expect(v.prompt?.id).toBe(card.id);
      if (card.kind === "quiz") {
        for (const who of [player, identify(g, "b-secret")!])
          doIt({ type: "vote", value: card.answer }, who);
        advance();
        expect(project(g, screen).mine).toBeNull();
        expect(() => doIt({ type: "vote", value: "B" }, player)).toThrow();
        advance();
        expect(project(g, player).result?.lp).toBe(1);
      } else {
        expect(() => doIt({ type: "vote", value: "B" }, player)).toThrow();
        advance();
        advance();
        expect(project(g, player).review?.followup).toBe(card.followup);
      }
      advance();
    }
    expect(g.phase).toBe("end");
    expect(project(g, player).lp).toBe(c === "short" ? 3 : 9);
    expect(project(g, screen).winners).toEqual([1, 2]);
    expect(() => advance()).toThrow();
  });
}
test("permissions, stale messages, pause, proxy, void and end", () => {
  const { g, doIt, player, screen, advance } = setup("standard");
  expect(identify(g, "unknown")).toBeNull();
  expect(command.safeParse({ type: "vote" }).success).toBe(false);
  for (const who of [player, screen])
    expect(() => doIt({ type: "advance" }, who)).toThrow();
  doIt({ type: "paper" });
  advance();
  expect(() => join(g, "late")).toThrow();
  doIt({ type: "pause" });
  expect(() => doIt({ type: "vote", value: "A" }, player)).toThrow();
  doIt({ type: "pause" });
  const msg = {
    action: { type: "vote", value: "B" } as const,
    revision: g.revision,
    op: "once",
  };
  act(g, player, msg);
  expect(() => act(g, player, msg)).toThrow();
  expect(() => doIt({ type: "vote", paper: 1, value: "A" })).toThrow();
  expect(() => doIt({ type: "vote", paper: 3, value: "A" }, player)).toThrow();
  doIt({ type: "vote", paper: 3, value: "A" });
  doIt({ type: "vote", value: "A" }, player);
  advance();
  advance();
  expect(project(g, player).lp).toBe(1);
  doIt({ type: "void", id: "stock" });
  expect(project(g, player).lp).toBe(0);
  advance();
  doIt({ type: "skip" });
  expect(() => act(g, player, { ...msg, op: "old" })).toThrow();
  doIt({ type: "end" });
  expect(project(g, screen).winners).toBeUndefined();
});
test("single use device transfer and room capacity", () => {
  const { g, doIt, host, screen } = setup();
  doIt({ type: "transfer", pair: 1 });
  const pin = project(g, host).roster![0].pin!;
  expect(JSON.stringify(project(g, screen))).not.toContain(pin);
  join(g, "other", pin);
  expect(identify(g, "a-secret")).toBeNull();
  expect(identify(g, "other")?.pair).toBe(1);
  expect(() => join(g, "another", pin)).toThrow();
  for (let i = 2; i < 20; i++) join(g, String(i));
  expect(() => join(g, "more")).toThrow();
});
test("solo requires an answer and cannot be projected", () => {
  const g = create(true, "host", "standard");
  expect(identify(g, "screen")).toBeNull();
  expect(() =>
    act(g, identify(g, "host")!, {
      revision: 0,
      op: "1",
      action: { type: "advance" },
    }),
  ).toThrow();
});
