// Abgleich mit dem privaten Repository mit den Notizen auf GitHub.
// Der Schlüssel (Token) und die Notizen liegen nur auf diesem Gerät.
import { applyOp, isRelevant, slim, wantsPath } from "./lib.js";

const API = "https://api.github.com";
const BRANCH = "main";

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* Speicher voll: läuft ohne Zwischenspeicher weiter */ } };

let cfg = load("mn-cfg", null);            // { token, repo }
let base = load("mn-files", {});           // Pfad → { sha, text } wie zuletzt auf GitHub (text = null: nicht nötig)
if (load("mn-v", 0) !== 3) { base = {}; save("mn-v", 3); } // neue App-Version braucht mehr Notizen: neu laden
let ops = load("mn-ops", []);              // noch nicht hochgeladene Änderungen
let last = load("mn-last", 0);
const fresh = new Map();                   // eben selbst geschrieben: GitHub liefert kurz noch den alten Stand
const listeners = new Set();
let busy = null, timer = 0;
export const status = { state: cfg ? "ok" : "setup", msg: "" };

export const onChange = (f) => listeners.add(f);
const emit = () => listeners.forEach((f) => f());
export const connected = () => !!cfg;
export const info = () => ({ repo: cfg?.repo ?? "", last, pending: ops.length });

/** Notizen inklusive der noch nicht hochgeladenen Änderungen */
export function files() {
  const m = new Map();
  for (const [p, f] of Object.entries(base)) if (f.text !== null) m.set(p, f.text);
  for (const op of ops) {
    const t = applyOp(m.get(op.path) ?? null, op);
    if (t === null) m.delete(op.path); else m.set(op.path, t);
  }
  return m;
}
export const exists = (path) => path in base || ops.some((o) => o.path === path);

class ApiError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
async function api(path, opt = {}, conf = cfg) {
  let r;
  try {
    r = await fetch(API + path, {
      method: opt.method ?? "GET", cache: "no-store", body: opt.body ? JSON.stringify(opt.body) : undefined,
      headers: { Authorization: `Bearer ${conf.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    });
  } catch { throw new ApiError(0, "Kein Internet"); }
  if (!r.ok) throw new ApiError(r.status, `GitHub antwortet mit Fehler ${r.status}`);
  return r.status === 204 ? null : r.json();
}
const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
const decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
const encode = (t) => { let s = ""; for (const b of new TextEncoder().encode(t)) s += String.fromCharCode(b); return btoa(s); };

/** Schlüssel prüfen und verbinden. Ohne repo: «manuverse» im Konto, zu dem der Schlüssel gehört */
export async function connect(token, repo = "") {
  const conf = { repo: repo.trim().replace(/^https:\/\/github\.com\//, "").replace(/\/+$/, ""), token: token.trim() };
  if (!conf.token) throw new Error("Bitte den Schlüssel einfügen.");
  try {
    if (!conf.repo) conf.repo = `${(await api("/user", {}, conf)).login}/manuverse`;
    const r = await api(`/repos/${conf.repo}`, {}, conf);
    if (!r.private) throw new Error("Dieses Repository ist öffentlich. Es muss privat sein.");
    if (r.permissions && !r.permissions.push) throw new Error("Der Schlüssel darf nur lesen. Bei «Contents» braucht es «Read and write».");
  } catch (e) {
    if (e.code === 401) throw new Error("GitHub kennt diesen Schlüssel nicht. Kopier ihn nochmals ganz.");
    if (e.code === 404 || e.code === 403) throw new Error("Mit diesem Schlüssel ist das Repository nicht erreichbar. Ist «manuverse» beim Schlüssel ausgewählt?");
    throw e;
  }
  cfg = conf; base = {}; ops = []; last = 0;
  save("mn-cfg", cfg); save("mn-files", base); save("mn-ops", ops);
  await sync();
}
export function disconnect() {
  cfg = null; base = {}; ops = []; last = 0; fresh.clear();
  ["mn-cfg", "mn-files", "mn-ops", "mn-last"].forEach((k) => localStorage.removeItem(k));
  set("setup");
}
/** Neuen Schlüssel einsetzen, ohne wartende Änderungen zu verlieren */
export async function renew(token) {
  const keep = ops, repo = cfg.repo;
  await connect(token, repo);
  ops = [...keep, ...ops]; save("mn-ops", ops);
  await sync();
}
function set(state, msg = "") { status.state = state; status.msg = msg; emit(); }

/** Änderung sofort anzeigen und bald hochladen */
export function push(op) {
  ops.push({ ...op, id: `${Date.now()}-${Math.random()}` });
  save("mn-ops", ops);
  emit();
  clearTimeout(timer);
  timer = setTimeout(sync, 2500);
}
export const flushSoon = () => { if (ops.length) { clearTimeout(timer); sync(); } };

/** Hochladen, dann Neues holen. Läuft nie doppelt. */
export function sync() {
  if (!cfg) return Promise.resolve();
  if (busy) return busy.then(() => (ops.length ? sync() : undefined));
  busy = (async () => {
    set("sync");
    try {
      await upload();
      await download();
      last = Date.now(); save("mn-last", last);
      set("ok");
    } catch (e) {
      if (!cfg) return;
      if (e.code === 0) set("offline", "Kein Internet. Änderungen sind auf dem Handy gespeichert.");
      else if (e.code === 401) set("token", "Der Schlüssel ist abgelaufen oder ungültig.");
      else if (e.code === 403 || e.code === 404) set("error", "GitHub lehnt den Zugriff ab. Prüf den Schlüssel in den Einstellungen.");
      else set("error", e.message);
    }
  })().finally(() => { busy = null; });
  return busy;
}

async function upload() {
  let fails = 0;
  while (ops.length) {
    const path = ops[0].path, group = ops.filter((o) => o.path === path);
    const url = `/repos/${cfg.repo}/contents/${enc(path)}`;
    let cur = null, sha;
    try {
      const f = await api(`${url}?ref=${BRANCH}`);
      cur = decode(f.content); sha = f.sha;
    } catch (e) { if (e.code !== 404) throw e; }
    if (group[0].type === "create" && cur !== null && cur !== group[0].text) { // Name inzwischen vergeben
      const free = path.replace(/( \d+)?\.md$/, ` ${Math.floor(Math.random() * 900) + 100}.md`);
      group.forEach((o) => { o.path = free; });
      save("mn-ops", ops);
      continue;
    }
    const neu = group.reduce((t, op) => applyOp(t, op), cur);
    if (neu !== cur) {
      const message = `App: ${group[group.length - 1].label ?? "Änderung"}${group.length > 1 ? ` (+${group.length - 1})` : ""}`;
      try {
        if (neu === null) {
          await api(url, { method: "DELETE", body: { message, sha, branch: BRANCH } });
          delete base[path]; fresh.set(path, { sha: null, t: Date.now() });
        } else {
          const r = await api(url, { method: "PUT", body: { message, content: encode(neu), sha, branch: BRANCH } });
          base[path] = { sha: r.content.sha, text: neu }; fresh.set(path, { sha: r.content.sha, t: Date.now() });
        }
      } catch (e) {
        if ((e.code === 409 || e.code === 422) && ++fails < 4) { await new Promise((ok) => setTimeout(ok, 400 * fails)); continue; }
        throw e;
      }
    } else if (cur !== null) base[path] = { sha, text: cur };
    const done = new Set(group.map((o) => o.id));
    ops = ops.filter((o) => !done.has(o.id));
    save("mn-ops", ops); save("mn-files", base);
  }
}

async function download() {
  const tree = await api(`/repos/${cfg.repo}/git/trees/${BRANCH}?recursive=1`);
  const next = {}, need = [];
  for (const f of tree.tree) {
    if (f.type !== "blob" || !wantsPath(f.path)) continue;
    const own = fresh.get(f.path);
    if (own && Date.now() - own.t < 20000 && own.sha !== f.sha) { if (base[f.path]) next[f.path] = base[f.path]; continue; }
    if (base[f.path]?.sha === f.sha) next[f.path] = base[f.path]; else need.push(f);
  }
  for (const [p, own] of fresh) if (own.sha && Date.now() - own.t < 20000 && !next[p] && base[p]) next[p] = base[p];
  let i = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (i < need.length) {
      const f = need[i++], text = decode((await api(`/repos/${cfg.repo}/git/blobs/${f.sha}`)).content);
      next[f.path] = { sha: f.sha, text: isRelevant(f.path, text) ? slim(f.path, text) : null };
    }
  }));
  base = next;
  save("mn-files", base);
}
