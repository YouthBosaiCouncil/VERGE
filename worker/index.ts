import { DurableObject } from "cloudflare:workers";
import { lesson } from "./content";
import { type Course, alphabet, validCode } from "../src/types";
import {
  act,
  command,
  create,
  identify,
  join,
  project,
  type Game,
} from "./game";
interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  CREATES: RateLimit;
  GM_KEY?: string;
  SURVEY_URL?: string;
  MODE?: string;
}
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const missing = () =>
  json({ error: "ルームが見つかりません。コードを確認してください。" }, 404);
const generate = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (x) => alphabet[x % alphabet.length],
  ).join("");
export default {
  async fetch(request: Request, env: Env) {
    const { pathname, origin } = new URL(request.url);
    if (request.headers.get("Origin") !== origin)
      return json({ error: "別のサイトからは接続できません。" }, 403);
    if (
      request.method === "POST" &&
      (pathname === "/api/new" || pathname === "/api/solo")
    ) {
      const rate = await env.CREATES.limit({
        key: request.headers.get("CF-Connecting-IP") ?? "local",
      });
      if (!rate.success)
        return json({ error: "少し待ってからもう一度お試しください。" }, 429);
      const course = request.headers.get("x-course");
      if (course !== "short" && course !== "standard") return missing();
      if (!env.GM_KEY || request.headers.get("x-gm-key") !== env.GM_KEY)
        return json({ error: "運営キーを確認してください。" }, 403);
      if (lesson.status !== "approved" && env.MODE !== "review")
        return json({ error: "教材は監修中です。" }, 503);
      for (let i = 0; i < 3; i++) {
        const code = generate();
        const result = await env.ROOMS.getByName(code).init(
          pathname === "/api/solo",
          course,
        );
        if (result) return json({ code, token: result });
      }
      return json({ error: "ルームを作成できませんでした。" }, 503);
    }
    const [, api, code, operation] = pathname.split("/");
    if (api !== "api" || !code || !validCode(code)) return missing();
    const stub = env.ROOMS.getByName(code);
    if (operation === "join" && request.method === "POST") {
      const limit = await env.CREATES.limit({
        key: "join:" + code + ":" + request.headers.get("CF-Connecting-IP"),
      });
      if (!limit.success)
        return json({ error: "しばらく待ってお試しください。" }, 429);
      const result = await stub.enter(request.headers.get("x-pin") || "");
      if (!result) return missing();
      return json(result, "error" in result ? 409 : 200);
    }
    if (operation === "kit" && request.method === "POST") {
      const kit = await stub.kit(request.headers.get("x-host") || "");
      return kit ? json(kit) : missing();
    }
    if (
      operation === "live" &&
      request.headers.get("Upgrade")?.toLowerCase() === "websocket"
    )
      return stub.fetch(request);
    return missing();
  },
} satisfies ExportedHandler<Env>;

export class Room extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }
  private read() {
    const g = this.ctx.storage.kv.get<Game>("game");
    return g && g.expires > Date.now() ? g : null;
  }
  async kit(token: string) {
    const g = this.read();
    if (!g || g.solo || token !== g.host) return null;
    return {
      deck: g.deck,
      index: g.index,
      edition: g.edition,
      roster: project(g, { role: "gm", pair: null }).roster?.map(
        ({ num, lp }) => ({ num, lp }),
      ),
    };
  }
  async init(solo: boolean, course: Course) {
    if (this.ctx.storage.kv.get("game")) return null;
    const g = create(solo, crypto.randomUUID(), course);
    this.ctx.storage.kv.put("game", g);
    await this.ctx.storage.setAlarm(g.expires);
    return g.host;
  }
  async enter(pin: string) {
    const g = this.read();
    if (!g || g.solo) return null;
    const token = crypto.randomUUID();
    try {
      join(g, token, pin);
    } catch (e) {
      return { error: (e as Error).message };
    }
    this.update(g);
    return { token };
  }
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    if (!this.read()) server.close(4004, "expired");
    else if (this.ctx.getWebSockets().length > 64)
      server.close(1013, "retry later");
    return new Response(null, { status: 101, webSocket: client });
  }
  private broadcast(g: Game, source?: WebSocket, error?: string) {
    const sockets = this.ctx.getWebSockets();
    const members = sockets.map((s) =>
      identify(g, s.deserializeAttachment() || ""),
    );
    const connected = new Set(
      members.flatMap((w) => (w?.pair ? [w.pair] : [])),
    );
    for (const [i, socket] of sockets.entries()) {
      const who = members[i];
      if (!who) {
        if (socket.deserializeAttachment()) socket.close(4003, "replaced");
        continue;
      }
      const view = project(g, who, connected);
      if (g.phase === "end" && this.env.SURVEY_URL?.startsWith("https://"))
        view.survey = this.env.SURVEY_URL;
      try {
        socket.send(
          JSON.stringify({
            view,
            ack: source === socket,
            error: source === socket ? error : undefined,
          }),
        );
      } catch {
        socket.close(1011, "retry");
      }
    }
  }
  private update(g: Game, source?: WebSocket) {
    this.ctx.storage.kv.put("game", g);
    this.broadcast(g, source);
  }
  async webSocketClose() {
    const g = this.read();
    if (g) this.broadcast(g);
  }
  async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer) {
    const g = this.read();
    if (!g) return socket.close(4004, "expired");
    if (typeof data !== "string" || data.length > 400)
      return socket.close(4000, "invalid");
    const token = socket.deserializeAttachment();
    const who = identify(g, token || data);
    if (!who) return socket.close(4003, "unknown");
    if (!token) {
      socket.serializeAttachment(data);
      this.broadcast(g);
      return;
    }
    let msg;
    try {
      msg = command.parse(JSON.parse(data));
    } catch {
      return socket.close(4000, "invalid");
    }
    const expires = g.expires;
    try {
      act(g, who, msg);
    } catch (e) {
      this.broadcast(g, socket, (e as Error).message);
      return;
    }
    this.update(g, socket);
    if (g.expires !== expires) await this.ctx.storage.setAlarm(g.expires);
  }
  async alarm() {
    for (const socket of this.ctx.getWebSockets())
      socket.close(4004, "expired");
    await this.ctx.storage.deleteAll();
  }
}
