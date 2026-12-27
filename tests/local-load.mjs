import WebSocket from "ws";
import { readFileSync } from "node:fs";
const origin = "http://127.0.0.1:8791";
const gm = readFileSync(".dev.vars", "utf8")
  .match(/^GM_KEY=(.+)$/m)?.[1]
  .trim();
if (!gm) throw Error("Set GM_KEY in .dev.vars");
const post = async (path) => {
  const res = await fetch(origin + path, {
    method: "POST",
    redirect: "error",
    headers: {
      Origin: origin,
      ...(path === "/api/new"
        ? { "x-gm-key": gm, "x-course": "standard" }
        : {}),
    },
  });
  if (!res.ok) throw Error("HTTP " + res.status);
  return res.json();
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn) => {
  const t = Date.now();
  while (!fn()) {
    if (Date.now() - t > 30000) throw Error("timeout: " + fn.toString());
    await sleep(15);
  }
};
async function room() {
  const { code, token } = await post("/api/new");
  const tokens = await Promise.all(
    Array.from(
      { length: 20 },
      async () => (await post("/api/" + code + "/join")).token,
    ),
  );
  const people = [token, "screen", ...tokens].map((tok) => {
    const ws = new WebSocket(
      origin.replace("http", "ws") + "/api/" + code + "/live",
      { origin },
    );
    const client = {
      ws,
      send: (action) =>
        ws.send(
          JSON.stringify({
            revision: client.v.revision,
            op: crypto.randomUUID(),
            action,
          }),
        ),
    };
    ws.on("open", () => ws.send(tok));
    ws.on("message", (data) => {
      const { view, error } = JSON.parse(data);
      if (error) throw Error(error);
      client.v = view;
      if (view.phase === "reveal") client.revealed = performance.now();
    });
    return client;
  });
  await until(() => people.every((x) => x.v?.total === 20));
  return people;
}
const rooms = await Promise.all(Array.from({ length: 10 }, room));
const everyone = rooms.flat();
console.log(everyone.length + " connected");
const advance = () => rooms.forEach(([gm]) => gm.send({ type: "advance" }));
advance();
await until(() => everyone.every((x) => x.v.phase === "quiz"));
for (const p of everyone) if (p.v.pair) p.send({ type: "vote", value: "A" });
await until(() => everyone.every((p) => p.v.count === 20));
advance();
await until(() => everyone.every((p) => p.v.phase === "locked"));
const start = performance.now();
advance();
await until(() =>
  everyone.every(
    (p) =>
      p.v.phase === "reveal" &&
      p.v.result.scores.A === 20 &&
      (!p.v.pair || p.v.lp === 1),
  ),
);
console.log(
  "p95(ms)",
  Math.ceil(everyone.map((p) => p.revealed - start).sort((a, b) => a - b)[208]),
);
everyone.forEach((p) => p.ws.close());
