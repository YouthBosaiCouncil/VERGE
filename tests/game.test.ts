import { expect, test } from "vitest";
import { act, create, identify, join, project, command } from "../worker/game";
import type { Phase } from "../src/types";
function setup() {
  const g = create(false, "host-secret");
  join(g, "first-secret");
  join(g, "second-secret");
  const host = identify(g, g.host)!;
  const player = identify(g, "first-secret")!;
  const screen = identify(g, "screen")!;
  const advance = (phase: Phase) => act(g, host, { type: "advance", phase });
  return { g, host, player, screen, advance };
}
test("only the GM can start, progress and reveal", () => {
  const { g, player, screen, advance } = setup();
  expect(identify(g, "unknown")).toBe(null);
  for (const actor of [player, screen])
    expect(() => act(g, actor, { type: "advance", phase: "lobby" })).toThrow();
  advance("lobby");
  expect(() => advance("lobby")).toThrow();
  expect(() => join(g, "late")).toThrow();
  expect(() => act(g, screen, { type: "vote", value: "B" })).toThrow();
  expect(command.safeParse({ type: "vote", value: "X" }).success).toBe(false);
});
test("latest vote, no leaks, late votes refused, LP never added twice", () => {
  const { g, player, host, screen, advance } = setup();
  advance("lobby");
  for (const value of ["B", "A", "A"] as const)
    act(g, player, { type: "vote", value });
  advance("quiz");
  for (const who of [host, player, screen, identify(g, "second-secret")!]) {
    const v = project(g, who);
    expect(v.count).toBe(1);
    expect(v.result).toBeUndefined();
    expect(JSON.stringify(v)).not.toContain("secret");
    if (who !== player) expect(v.mine).toBeNull();
  }
  expect(() => act(g, player, { type: "vote", value: "B" })).toThrow();
  advance("locked");
  expect(project(g, player).result?.lp).toBe(1);
  expect(project(g, screen).result?.scores).toEqual({ A: 1, B: 0 });
  expect(project(g, identify(g, "second-secret")!).result?.lp).toBe(0);
  for (const p of ["reveal", "think", "talk", "review"] as const) advance(p);
  expect(project(g, player).result?.lp).toBe(1);
  expect(() => advance("end")).toThrow();
});
test("solo room is private and requires an answer", () => {
  const g = create(true, "private");
  expect(identify(g, "screen")).toBeNull();
  expect(() =>
    act(g, identify(g, g.host)!, { type: "advance", phase: "quiz" }),
  ).toThrow();
});
test("capacity limit", () => {
  const { g } = setup();
  for (let i = 2; i < 20; i++) join(g, String(i));
  expect(() => join(g, "extra")).toThrow();
});
