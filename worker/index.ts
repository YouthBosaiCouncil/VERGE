import { DurableObject } from "cloudflare:workers";
import { alphabet, validCode } from "../src/types";
import {
  act,
  command,
  create,
  identify,
  join,
  project,
  type Game,
  type Identity,
} from "./game";
interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  CREATES: RateLimit;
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
      for (let i = 0; i < 3; i++) {
        const code = generate();
        const result = await env.ROOMS.getByName(code).init(
          pathname === "/api/solo",
        );
        if (result) return json({ code, token: result });
      }
      return json({ error: "ルームを作成できませんでした。" }, 503);
    }
    const [, api, code, operation] = pathname.split("/");
    if (api !== "api" || !code || !validCode(code)) return missing();
    const stub = env.ROOMS.getByName(code);
    if (operation === "join" && request.method === "POST") {
      const result = await stub.enter();
      if (!result) return missing();
      return json(result, "error" in result ? 409 : 200);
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
  async init(solo: boolean) {
    if (this.ctx.storage.kv.get("game")) return null;
    const g = create(solo, crypto.randomUUID());
    this.ctx.storage.kv.put("game", g);
    await this.ctx.storage.setAlarm(g.expires);
    return g.host;
  }
  async enter() {
    const g = this.read();
    if (!g || g.solo) return null;
    const token = crypto.randomUUID();
    try {
      join(g, token);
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
  private update(g: Game, source?: WebSocket) {
    this.ctx.storage.kv.put("game", g);
    for (const socket of this.ctx.getWebSockets()) {
      const who = socket.deserializeAttachment() as Identity | null;
      if (!who) continue;
      try {
        socket.send(
          JSON.stringify({ view: project(g, who), ack: source === socket }),
        );
      } catch {
        socket.close(1011, "retry");
      }
    }
  }
  async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer) {
    const g = this.read();
    if (!g) return socket.close(4004, "expired");
    if (typeof data !== "string" || data.length > 256)
      return socket.close(4000, "invalid");
    const who = socket.deserializeAttachment() as Identity | null;
    if (!who) {
      const identity = identify(g, data);
      if (!identity) return socket.close(4003, "unknown");
      socket.serializeAttachment(identity);
      socket.send(JSON.stringify({ view: project(g, identity) }));
      return;
    }
    let msg;
    try {
      msg = command.parse(JSON.parse(data));
    } catch {
      return socket.close(4000, "invalid");
    }
    try {
      act(g, who, msg);
    } catch (e) {
      socket.send(
        JSON.stringify({
          error: (e as Error).message,
          view: project(g, who),
          ack: true,
        }),
      );
      return;
    }
    this.update(g, socket);
  }
  async alarm() {
    for (const socket of this.ctx.getWebSockets())
      socket.close(4004, "expired");
    await this.ctx.storage.deleteAll();
  }
}
