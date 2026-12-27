import { useEffect, useRef, useState } from "react";
import {
  validCode,
  type Role,
  type View,
  type Course,
  type Action,
} from "./types";

const params = new URLSearchParams(location.search);
export const code = params.get("room") || "";
export const role = params.get("role") || "pair";
const key = (c: string, r: string) => "verge:" + c + ":" + r;
export function tokenFor(c: string, r: string) {
  if (r === "screen") return "screen";
  const k = key(c, r);
  const record = JSON.parse(localStorage.getItem(k) || "null");
  if (record?.until > Date.now()) return record.token as string;
  localStorage.removeItem(k);
  return "";
}
export async function start(
  r: Role,
  c = "",
  course: Course = "short",
  secret = "",
  pin = "",
) {
  if (r === "pair" && !validCode(c))
    throw Error("英数字6文字のルームコードを入力してください。");
  if (pin || r !== "pair" || !tokenFor(c, r)) {
    const path = r === "pair" ? c + "/join" : r === "solo" ? "solo" : "new";
    const res = await fetch("/api/" + path, {
      method: "POST",
      headers: { "x-course": course, "x-gm-key": secret, "x-pin": pin },
      signal: AbortSignal.timeout(12000),
    });
    const obj = (await res.json()) as {
      code?: string;
      error?: string;
      token: string;
    };
    if (!res.ok) throw Error(obj.error || "接続できませんでした。");
    c = obj.code || c;
    localStorage.setItem(
      key(c, r),
      JSON.stringify({ token: obj.token, until: Date.now() + 86400000 }),
    );
  }
  location.assign("/?room=" + c + "&role=" + r);
}
export function useRoom() {
  const [view, setView] = useState<View>();
  const [online, connect] = useState(false);
  const [pending, wait] = useState(false);
  const [error, fail] = useState("");
  const ws = useRef<WebSocket | null>(null);
  const timeout = useRef<number>(0);
  useEffect(() => {
    let stopped = false,
      retry = 0,
      tries = 0,
      heartbeat = 0,
      last = Date.now();
    function open() {
      const token = validCode(code) && tokenFor(code, role);
      if (!token) {
        fail("この端末に参加情報がありません。ホームから入り直してください。");
        return;
      }
      const socket = new WebSocket(
        (location.protocol === "https:" ? "wss://" : "ws://") +
          location.host +
          "/api/" +
          code +
          "/live",
      );
      ws.current = socket;
      last = Date.now();
      heartbeat = window.setInterval(() => {
        if (Date.now() - last > 35000) socket.close();
        else if (socket.readyState === 1) socket.send("ping");
      }, 15000);
      socket.onopen = () => socket.send(token);
      socket.onmessage = (ev) => {
        last = Date.now();
        if (ev.data === "pong") return;
        const data = JSON.parse(ev.data);
        if (data.ack) {
          window.clearTimeout(timeout.current);
          wait(false);
        }
        setView(data.view);
        connect(true);
        tries = 0;
        fail(data.error || "");
      };
      socket.onclose = (ev) => {
        window.clearInterval(heartbeat);
        window.clearTimeout(timeout.current);
        if (stopped) return;
        connect(false);
        wait(false);
        if (ev.code >= 4000) {
          localStorage.removeItem(key(code, role));
          fail("このルームは利用できません。ホームから入り直してください。");
          return;
        }
        retry = window.setTimeout(open, Math.min(3000, 500 * 2 ** tries++));
      };
    }
    const wake = () => {
      if (!document.hidden && Date.now() - last > 20000) ws.current?.close();
    };
    document.addEventListener("visibilitychange", wake);
    open();
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", wake);
      window.clearInterval(heartbeat);
      window.clearTimeout(retry);
      window.clearTimeout(timeout.current);
      ws.current?.close();
    };
  }, []);
  function send(action: Action) {
    if (!view || !online || pending || ws.current?.readyState !== 1) return;
    wait(true);
    ws.current.send(
      JSON.stringify({
        action,
        revision: view.revision,
        op: crypto.randomUUID(),
      }),
    );
    timeout.current = window.setTimeout(() => ws.current?.close(), 7000);
  }
  return { view, send, online, pending, error };
}
