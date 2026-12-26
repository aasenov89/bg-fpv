// Multiplayer relay for BG FPV. One Durable Object per city room; it passes positions between the players in it.
// Players only ever connect to this server, so they never learn each other's IP address. Nothing is stored or logged.
import { DurableObject } from "cloudflare:workers";

const VERSION = 3, MAX = 8, ROOMS = 6;
const CITIES = new Set(["plovdiv", "sofia", "burgas", "varna", "staraZagora", "ruse", "pleven", "sliven", "dobrich", "shumen", "pernik", "haskovo", "blagoevgrad", "yambol", "montana"]);
// Other websites can't use the relay from a browser. "null" is the simulator opened as a local file.
const ORIGIN = /^(https:\/\/aasenov89\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?|null)$/;

export default {
  async fetch(req, env) {
    const [, city, room] = new URL(req.url).pathname.split("/");
    if (req.headers.get("Upgrade") !== "websocket") return new Response("BG FPV relay is running.\n");
    if (!ORIGIN.test(req.headers.get("Origin") || "")) return new Response("Forbidden", { status: 403 });
    if (!CITIES.has(city) || !(+room >= 1 && +room <= ROOMS) || !Number.isInteger(+room)) return new Response("Not found", { status: 404 });
    // a clean request: the room itself never sees the player's address either
    return env.ROOM.get(env.ROOM.idFromName(city + "-" + +room)).fetch("https://room/", { headers: { Upgrade: "websocket" } });
  }
};

const clean = s => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 14) || "Pilot";
const nums = (a, n, m) => Array.isArray(a) && a.length === n && a.every(v => typeof v === "number" && Math.abs(v) < m);

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.seen = new Map(); this.rate = new Map(); this.wait = null; this.swept = 0;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));   // answered without waking the room
  }
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  players() { return this.ctx.getWebSockets().map(ws => ({ ws, p: ws.deserializeAttachment() })).filter(x => x.p && x.ws.readyState === 1); }
  cast(m, not) { const s = JSON.stringify(m); for (const { ws } of this.players()) if (ws !== not) try { ws.send(s); } catch {} }

  webSocketMessage(ws, raw) {
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 };
    if (now - r.t > 1000) { r.t = now; r.n = 0; }
    r.n++; this.rate.set(ws, r); this.seen.set(ws, now);
    if (typeof raw !== "string" || raw.length > 700 || r.n > 60) return this.kick(ws);
    let m; try { m = JSON.parse(raw); } catch { return this.kick(ws); }
    if (!m || typeof m !== "object") return;
    const me = ws.deserializeAttachment();
    if (!me) return this.hello(ws, m);
    if (m.t === "p") {
      if (!Number.isFinite(m.s) || !nums(m.p, 3, 1e6) || !nums(m.q, 4, 1.1) || !nums(m.v, 3, 500)) return;
      this.cast({ t: "p", i: me.i, s: m.s, st: m.st | 0, p: m.p, q: m.q, v: m.v, g: m.g | 0, k: Number.isInteger(m.k) ? m.k : 0, f: typeof m.f === "number" ? m.f : null }, ws);
      if (now - this.swept > 5000) this.sweep(now);
    } else this.race(me, m, now);
  }
  hello(ws, m) {
    const no = w => { ws.send(JSON.stringify({ t: "no", w })); ws.close(1000, w); };
    if (m.t !== "hi") return this.kick(ws);
    if (m.v !== VERSION) return no("ver");
    this.sweep(Date.now());
    const l = this.players(), used = new Set(l.map(x => x.p.i));
    if (l.length >= MAX) return no("full");
    let i = Number.isInteger(m.w) && m.w >= 0 && m.w < MAX && !used.has(m.w) ? m.w : 0; while (used.has(i)) i++;
    const n = clean(m.n), w = this.wait, now = Date.now(); ws.serializeAttachment({ i, n });
    ws.send(JSON.stringify({ t: "ok", i, ps: l.map(x => ({ i: x.p.i, n: x.p.n })), call: w && now < w.close ? { k: w.k, n: w.n, by: w.by, ms: w.close - now } : null }));
    this.cast({ t: "in", i, n }, ws);
  }
  /* races: one player calls it, others join within 15 s, everybody starts together once loaded */
  race(me, m, now) {
    const w = this.wait;
    if (m.t === "call" && !w) {
      const k = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
      this.wait = { k, n: me.n, by: me.i, close: now + 15000, in: new Set(), ok: new Set() };
      this.cast({ t: "call", k, n: me.n, by: me.i, ms: 15000 });
      setTimeout(() => this.ready(k), 15100); setTimeout(() => this.ready(k, true), 40000);
    } else if (m.t === "join" && w && m.k === w.k && now < w.close + 1500) w.in.add(me.i);
    else if (m.t === "rdy" && w && m.k === w.k && w.in.has(me.i)) { w.ok.add(me.i); this.ready(w.k); }
  }
  ready(k, force) {
    const w = this.wait; if (!w || w.k !== k) return;
    if (!force && (![...w.in].every(i => w.ok.has(i)) || Date.now() < w.close && w.in.size < this.players().length)) return;
    this.wait = null; if (w.ok.size) this.cast({ t: "go", k, ms: 3500 });
  }
  sweep(now) { this.swept = now; for (const { ws } of this.players()) { const t = this.seen.get(ws); if (!t) this.seen.set(ws, now); else if (now - t > 30000 && now - (this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() || 0) > 30000) this.kick(ws); } }
  kick(ws) { this.gone(ws); try { ws.close(1008, "bye"); } catch {} }
  gone(ws) {
    const p = ws.deserializeAttachment(); this.seen.delete(ws); this.rate.delete(ws); if (!p) return;
    ws.serializeAttachment(null); this.cast({ t: "out", i: p.i }, ws);
    if (this.wait) { const k = this.wait.k; this.wait.in.delete(p.i); this.wait.ok.delete(p.i); this.ready(k); }
  }
  webSocketClose(ws) { this.gone(ws); try { ws.close(); } catch {} }
  webSocketError(ws) { this.gone(ws); }
}
