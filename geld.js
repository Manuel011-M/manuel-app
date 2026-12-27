// Seite «Geld»: das Dashboard von Manu Finance, nur zum Anschauen. Alle Zahlen kommen aus der Notiz (lib.js, money).
import * as L from "./lib.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ICONS = {
  wallet: "M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 9.5h18M16 14h2", trend: "M3 17l6-6 4 4 8-8M15 7h6v6", alert: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 7.5v5M12 16.5h.01",
  up: "M12 19V5M6 11l6-6 6 6", down: "M12 5v14M18 13l-6 6-6-6", clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  piggy: "M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5zM2 9v1c0 1.1.9 2 2 2h1M16 11h.01",
  coins: "M12 2v20M17 5.5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6", receipt: "M5 2v20l2.5-1.5L10 22l2-1.5 2 1.5 2.5-1.5L19 22V2l-2.5 1.5L14 2l-2 1.5L10 2 7.5 3.5zM9 8h6M9 12h6M9 16h4",
  camera: "M14.5 4h-5L7.5 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3.5zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", monitor: "M3 4h18v12H3zM8 20h8M12 16v4", car: "M5 17h14v-5l-2-5H7l-2 5zM5 12h14M7.500 17v2.500M16.500 17v2.500",
  trophy: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4", image: "M3 5h18v14H3zM8.500 10.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM21 15l-5-5L5 19",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.900M16 3.100a4 4 0 0 1 0 7.800", user: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z", food: "M4 2v7a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2V2M7 2v20M20 15V2a4 4 0 0 0-4 4v7a2 2 0 0 0 2 2h2v7",
};
const CAT = { Equipment: "camera", Zubehör: "camera", "Kamera & Objektive": "camera", Abos: "monitor", "Software & Abos": "monitor", Reisen: "car", Reisekosten: "car", Verpflegung: "food", Privat: "user", Fussballspiel: "trophy", Bildverkauf: "image", Fotoauftrag: "camera", Verein: "users" };
const ic = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const LOGO = `<svg class="gd-brand" width="22" height="22" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="gdL" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#4f7cff"/><stop offset="1" stop-color="#142a80"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#gdL)"/><circle cx="32" cy="32" r="19" fill="none" stroke="#fff" stroke-opacity=".92" stroke-width="3"/><g fill="#fff" fill-opacity=".9">${[0, 60, 120, 180, 240, 300].map((r) => `<path transform="rotate(${r} 32 32)" d="M32 15.500a16.500 16.500 0 0 1 14.300 8.250L36.500 29.500z"/>`).join("")}</g><circle cx="32" cy="32" r="4.500" fill="#142a80"/></svg>`;

const today = () => L.iso(new Date());
const mkey = (n = 0) => { const d = new Date(); return L.iso(new Date(d.getFullYear(), d.getMonth() + n, 1)).slice(0, 7); };
const nf = (v, dec) => new Intl.NumberFormat("de-CH", { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v).replace(/[\u2019\u02BC]/g, "'");
const chf = (v, { signed = false, dec = 2 } = {}) => `${v < -0.004 ? "-" : signed && v > 0.004 ? "+" : ""}${nf(Math.abs(v), dec)} CHF`;
const dateDE = (s, o = { day: "2-digit", month: "2-digit", year: "numeric" }) => L.parseIso(s).toLocaleDateString("de-CH", o);
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const f1 = (v) => v.toFixed(1);

const st = { side: "bal", span: "1M", goal: false };
let D = null, root = null;

// ---------- Kurven ----------
function smooth(p) { // schiesst nie über die Punkte hinaus
  const n = p.length, dx = [], m = [], t = [];
  if (n < 2) return "";
  for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0]; m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${f1(p[0][0])},${f1(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3; d += ` C${f1(p[i][0] + h)},${f1(p[i][1] + t[i] * h)} ${f1(p[i + 1][0] - h)},${f1(p[i + 1][1] - t[i + 1] * h)} ${f1(p[i + 1][0])},${f1(p[i + 1][1])}`; }
  return d;
}
function spark(vals, c) {
  const w = 140, h = 48, min = Math.min(...vals), r = Math.max(...vals) - min;
  const pts = vals.map((v, i) => [(i / (vals.length - 1)) * w, r ? h - 6 - ((v - min) / r) * (h - 14) : h / 2]);
  return `<svg class="gd-spark" viewBox="0 0 ${w} ${h}" width="120" height="44" aria-hidden="true"><defs><linearGradient id="gdS" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${w}" y2="0"><stop stop-color="${c}" stop-opacity="0"/><stop offset=".5" stop-color="${c}" stop-opacity=".7"/><stop offset="1" stop-color="${c}"/></linearGradient></defs><path d="${smooth(pts)}" fill="none" stroke="url(#gdS)" stroke-width="2.200" stroke-linecap="round"/></svg>`;
}
const delta = (now, prev, goodUp = true) => {
  const d = Math.round((now - prev) * 100) / 100;
  return Math.abs(d) < 0.005 ? `<p class="gd-d">± 0</p>` : `<p class="gd-d ${(d > 0) === goodUp ? "pos" : "neg"}">${ic(d > 0 ? "up" : "down", 15)} ${chf(d, { signed: true, dec: 0 })}</p>`;
};
const cnt = (v, kind = "chf") => `<span data-count="${v}" data-kind="${kind}">${COUNT[kind](v)}</span>`;
const COUNT = { chf: (v) => chf(v), chf0: (v) => chf(v, { dec: 0 }), n: (v) => nf(v, 0), pct: (v) => `${Math.round(v)}%` };

// ---------- Teile ----------
function bank() {
  const t = today(), sv = st.side === "sv", at = sv ? D.savedAt : D.balanceAt, prev = L.addDays(`${mkey()}-01`, -1), v = at(t), all = D.savedAt("9999-12-31");
  return `<button class="gd-bank ${sv ? "sv" : v < -0.004 ? "minus" : ""}" data-g="flip" aria-label="${sv ? "Sparkonto" : "Dein Kontostand"}: ${chf(v)}. Tippen dreht die Karte um."><i class="gd-chip"></i>${LOGO}<i class="gd-sweep"></i><i class="gd-shine"></i>
    <span class="gd-l">${sv ? `${ic("piggy", 15)} Sparkonto` : "Dein Kontostand"}</span><b class="gd-v">${cnt(v)}</b>${!sv && all > 0.005 ? `<span class="gd-saved">${ic("piggy", 14)} ${chf(all)} im Sparziel</span>` : ""}${delta(v, at(prev)).replace(/^<p/, "<span").replace(/p>$/, "span>")}
    ${spark(range(30, (i) => at(L.addDays(t, i - 29))), sv ? "#9ff5d2" : "#cfe0ff")}<span class="gd-dots"><i></i><i></i></span></button>`;
}
const kpi = (cls, icon, label, v, d) => `<div class="gd-card gd-kpi ${cls}"><i class="gd-ico">${ic(icon, 18)}</i><p class="gd-l">${label}</p><b class="gd-v ${cls === "profit" && v < -0.004 ? "neg" : ""}">${v === null ? "–" : cnt(v)}</b>${d}</div>`;
function goal() {
  const g = D.goal, now = D.earnedIn(mkey()), pct = (now / g) * 100, ok = now >= g, first = D.first.slice(0, 7) || mkey();
  let run = 0;
  for (let i = 0; i < 36 && mkey(-i) >= first; i++) { if (D.earnedIn(mkey(-i)) >= g) run++; else if (i) break; }
  return `<button class="gd-card gd-goal ${ok ? "ok" : ""}" data-g="goal" aria-expanded="${st.goal}"><span class="gd-cap">Monatsziel · ${dateDE(`${mkey()}-01`, { month: "long", year: "numeric" })} <em>${st.goal ? "▴" : "▾"}</em></span>
    <span class="gd-gt"><span><b class="gd-now">${cnt(now, "n")}</b> <span class="gd-of">/ ${chf(g, { dec: 0 })}</span></span><b class="gd-pct">${cnt(pct, "pct")}</b></span>
    <span class="gd-bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></span><span class="gd-foot">${ok ? `🎉 Ziel erreicht${now > g ? ` · +<b>${chf(now - g, { dec: 0 })}</b>` : ""}` : `Noch <b>${chf(g - now, { dec: 0 })}</b>`}</span>
    ${st.goal ? `<span class="gd-hist">${range(6, (i) => mkey(i - 5)).map((k) => { const na = k < first, p = Math.round((D.earnedIn(k) / g) * 100); return `<span class="${!na && p >= 100 ? "ok" : ""} ${k === mkey() ? "cur" : ""} ${na ? "na" : ""}">${dateDE(`${k}-01`, { month: "short" })}<b>${na ? "–" : `${p >= 100 ? "✓ " : ""}${p}%`}</b></span>`; }).join("")}</span>${run >= 2 ? `<span class="gd-run">🔥 ${run} Monate in Folge geschafft</span>` : ""}` : ""}</button>`;
}
const seg = (g, list, on) => `<div class="gd-seg">${list.map(([k, t]) => `<button data-g="${g}" data-v="${k}" aria-pressed="${k === on}">${t}</button>`).join("")}</div>`;
const row = (icon, col, title, sub, amt, cls) => `<div class="gd-row"><i class="gd-ri ${col}">${icon.length > 2 ? ic(icon) : esc(icon)}</i><span class="gd-rm"><b>${esc(title)}</b><small>${esc(sub)}</small></span><b class="gd-ra ${cls}">${amt}</b></div>`;
function openCard() {
  const l = [...D.open].sort((a, b) => b.amount - a.amount).slice(0, 3);
  return l.length ? `<div class="gd-card"><div class="gd-h">${ic("wallet", 24)}<h3>Schulden Übersicht</h3></div>${l.map((x) => { const n = x.name || (x.mine ? "Schulden" : "Forderungen"); return row(n.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase(), "av", n, x.mine ? "Du schuldest" : "Schuldet dir", chf(x.amount), x.mine ? "neg" : "amb"); }).join("")}</div>` : "";
}
function feed() {
  const l = D.feed().slice(0, 3);
  return l.map((x) => {
    const K = { income: [CAT[x.cat] ?? "coins", "green", "pos", x.cat || "Einnahme"], expenses: [CAT[x.cat] ?? "receipt", "red", "neg", x.cat || "Ausgabe"], moves: ["piggy", "violet", "vio", "Sparen"], got: ["coins", "amber", "amb", "Zahlung erhalten"], paid: ["alert", "violet", "neg", "Schuld abbezahlt"] }[x.kind];
    const title = x.kind === "moves" ? `${x.amount > 0 ? "Ins" : "Aus"} Sparziel: ${D.goalName}` : x.name || K[3];
    return row(K[0], K[1], title, `${K[3]} · ${dateDE(x.date)}`, chf(x.value, { signed: true }), K[2]);
  }).join("") || `<p class="gd-empty">Noch keine Transaktionen</p>`;
}

// ---------- Finanzverlauf ----------
const niceStep = (x) => { const e = 10 ** Math.floor(Math.log10(x)), m = x / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; };
function series() {
  const t = today(), old = L.addDays(t, -29), diff = (a) => Math.round((L.parseIso(t) - L.parseIso(a)) / 864e5);
  let [start, n] = { "1W": [L.addDays(t, -6), 7], "1M": [old, 30], "3M": [L.addDays(t, -89), 46], "1J": [L.addDays(t, -364), 53] }[st.span] ?? [];
  if (!start) { const f = D.firstAny; start = f && f < old ? L.addDays(f, -1) : old; n = Math.min(60, diff(start) + 1); }
  const span = diff(start);
  return { span, s: range(n, (i) => { const d = L.addDays(start, Math.round((i * span) / (n - 1))); return { d, v: D.balanceAt(d) }; }) };
}
function chart(anim) {
  const box = root.querySelector(".gd-chart"), W = box.clientWidth, H = box.clientHeight, P = { l: 50, r: 16, t: 50, b: 30 };
  if (!W) return;
  const { s, span } = series(), vals = s.map((x) => x.v);
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  if (hi - lo < 1) hi = lo + 1000;
  const step = niceStep((hi - lo) / 4); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const X = (i) => P.l + (i * (W - P.l - P.r)) / (s.length - 1), Y = (v) => P.t + ((hi - v) / (hi - lo)) * (H - P.t - P.b), pts = s.map((x, i) => [X(i), Y(x.v)]), line = smooth(pts), base = Y(lo);
  let g = "";
  for (let v = lo; v <= hi + step / 2; v += step) { const y = f1(Y(v)), a = Math.abs(v); g += `<line class="gl ${a < 1e-6 && lo < 0 ? "zero" : ""}" x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}"/><text x="${P.l - 12}" y="${+y + 4}" text-anchor="end">${a >= 1000 ? `${+(v / 1000).toFixed(1)}k` : Math.round(v)}</text>`; }
  const k = Math.min(W < 500 ? 4 : 6, s.length), fmt = (d) => dateDE(d, span > 70 && ["1J", "All"].includes(st.span) ? { month: "short", year: "2-digit" } : { day: "2-digit", month: "2-digit" });
  for (let j = 0; j < k; j++) { const i = Math.round((j * (s.length - 1)) / (k - 1)), x = f1(X(i)); g += `<line class="gl" x1="${x}" x2="${x}" y1="${P.t}" y2="${f1(base)}" opacity=".5"/><text x="${x}" y="${H - 6}" text-anchor="${j === 0 ? "start" : j === k - 1 ? "end" : "middle"}">${fmt(s[i].d)}</text>`; }
  box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kontostand heute: ${chf(vals.at(-1))}"><defs><linearGradient id="gdN" gradientUnits="userSpaceOnUse" x1="${P.l}" y1="0" x2="${W}" y2="0"><stop stop-color="#2a4cc4"/><stop offset=".55" stop-color="#2f55d4"/><stop offset="1" stop-color="#4f9bff"/></linearGradient><linearGradient id="gdA" gradientUnits="userSpaceOnUse" x1="0" y1="${P.t}" x2="0" y2="${base}"><stop stop-color="#2f55d4" stop-opacity=".38"/><stop offset="1" stop-color="#2f55d4" stop-opacity="0"/></linearGradient></defs>${g}
    <path d="${line} L${f1(pts.at(-1)[0])},${f1(base)} L${f1(pts[0][0])},${f1(base)} Z" fill="url(#gdA)"/><path class="gd-line" d="${line}" fill="none" stroke="url(#gdN)" stroke-width="3" stroke-linecap="round"/><line class="hl" y1="${P.t - 6}" y2="${f1(base)}"/><circle class="hd" r="6"/></svg><div class="gd-tip"></div>`;
  const [hl, hd, tip] = [".hl", ".hd", ".gd-tip"].map((q) => box.querySelector(q));
  const at = (i) => {
    const [x, y] = pts[i];
    hl.setAttribute("x1", x); hl.setAttribute("x2", x); hd.setAttribute("cx", x); hd.setAttribute("cy", y);
    tip.innerHTML = `<b>${chf(s[i].v)}</b><small>${dateDE(s[i].d, { day: "numeric", month: "long", year: "numeric" })}</small>`;
    tip.style.left = `${Math.max(70, Math.min(W - 70, x))}px`; tip.style.top = `${y}px`;
  };
  at(s.length - 1);
  const path = box.querySelector(".gd-line"), len = anim && !calm() ? path.getTotalLength() : 0;
  if (len) {
    path.animate([{ strokeDasharray: len, strokeDashoffset: len }, { strokeDasharray: len, strokeDashoffset: 0 }], { duration: 1100, easing: "cubic-bezier(.4,0,.2,1)" });
    for (const e of [hl, hd, tip, path.previousElementSibling]) e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: 1300 });
  }
  box.onpointermove = box.onpointerdown = (e) => at(Math.max(0, Math.min(s.length - 1, Math.round(((e.clientX - box.getBoundingClientRect().left - P.l) / (W - P.l - P.r)) * (s.length - 1)))));
  box.onpointerleave = () => at(s.length - 1);
}

// ---------- Seite ----------
/** bar: Zeile oben mit dem Stand vom Abgleich */
export function page(files, bar) {
  D = L.money(files);
  if (!D) return `<section class="gd">${bar}<p class="gd-empty">Die Notiz «Manushots Geld» ist noch nicht da.</p></section>`;
  const h = new Date().getHours(), inc = D.earnedIn(mkey()), old = D.earnedIn(mkey(-1)), ring = Math.max(0, Math.min(1, inc / D.goal));
  return `<section class="gd"><div class="gd-top">${bar}<span class="gd-me" aria-hidden="true">M<svg viewBox="0 0 54 54"><circle cx="27" cy="27" r="25" stroke="#7f9cf229"/><circle cx="27" cy="27" r="25" stroke="${ring >= 1 ? "#2ee6a0" : "#4f7cff"}" stroke-linecap="round" stroke-dasharray="${ring ? ring * 157.1 : 0} 157.1" ${ring ? "" : 'opacity="0"'}/></svg></span></div>
    <p class="gd-hi">${h < 5 ? "Gute Nacht" : h < 11 ? "Guten Morgen" : h < 17 ? "Hallo" : h < 22 ? "Guten Abend" : "Gute Nacht"},</p><h1>Manuel</h1>
    <div class="gd-grid"><div class="gd-bw" data-part="bank">${bank()}</div>${kpi("violet", "wallet", "Einnahmen diesen Monat", inc, delta(inc, old))}${kpi("profit", "trend", "Gewinn diesen Monat", inc - D.spentIn(mkey()), delta(inc - D.spentIn(mkey()), old - D.spentIn(mkey(-1))))}${kpi("red", "alert", "Offene Schulden", D.debt, D.debt === null ? `<p class="gd-d">Steht noch nicht in der Notiz</p>` : "")}</div>
    <div data-part="goal">${goal()}</div>
    <div class="gd-card"><div class="gd-h"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><g fill="#5877dc"><rect x="2" y="14" width="6" height="12" rx="2"/><rect x="11" y="8" width="6" height="18" rx="2"/><rect x="20" y="2" width="6" height="24" rx="2"/></g></svg><h3>Finanzverlauf</h3><div class="gd-sw" data-part="span">${spanSeg()}</div></div><div class="gd-chart"></div></div>
    ${openCard()}<div class="gd-card"><div class="gd-h">${ic("clock", 24)}<h3>Letzte Transaktionen</h3></div>${feed()}</div></section>`;
}
const spanSeg = () => seg("span", ["1W", "1M", "3M", "1J", "All"].map((x) => [x, x]), st.span);
const PARTS = { bank, goal, span: spanSeg };
const draw = (k) => { root.querySelector(`[data-part="${k}"]`).innerHTML = PARTS[k](); };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function count(el) {
  if (calm()) return;
  for (const x of el.querySelectorAll("[data-count]")) {
    const to = Number(x.dataset.count), f = COUNT[x.dataset.kind], t0 = performance.now();
    const step = (t) => { const p = Math.min(1, Math.max(0, t - t0) / 1000); x.textContent = f(to * (1 - (1 - p) ** 4)); if (p < 1 && x.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}
const on = {
  flip(b) {
    const turn = () => { st.side = st.side === "bal" ? "sv" : "bal"; draw("bank"); };
    if (calm()) return turn();
    b.style.transition = "transform .2s cubic-bezier(.5,0,.9,.5)"; b.style.transform = "perspective(900px) rotateY(90deg)";
    setTimeout(() => {
      if (!b.isConnected) return;
      turn();
      const n = root.querySelector(".gd-bank"); n.style.transform = "perspective(900px) rotateY(-90deg)"; n.offsetWidth;
      n.style.transition = "transform .45s cubic-bezier(.2,1.25,.35,1)"; n.style.transform = "perspective(900px) rotateY(0deg)"; count(n);
    }, 200);
  },
  goal() { st.goal = !st.goal; draw("goal"); },
  span(b) { st.span = b.dataset.v; draw("span"); chart(true); },
};
/** Bankkarte kippt unter dem Finger, das Licht wandert mit */
function tilt(w) {
  if (calm()) return;
  w.onpointermove = w.onpointerdown = (e) => {
    const r = w.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    w.classList.add("held"); w.style.setProperty("--ry", `${(x - 0.5) * 18}deg`); w.style.setProperty("--rx", `${(0.5 - y) * 18}deg`); w.style.setProperty("--sx", `${x * 100}%`); w.style.setProperty("--sy", `${y * 100}%`);
  };
  w.onpointerleave = w.onpointerup = w.onpointercancel = () => { w.classList.remove("held"); w.style.setProperty("--ry", "0deg"); w.style.setProperty("--rx", "0deg"); };
}
/** Nach dem Einsetzen: Verlauf zeichnen, Knöpfe verbinden. fresh = Seite wurde gerade geöffnet */
export function mount(el, fresh) {
  root = el.querySelector(".gd");
  if (!D || !root) return;
  chart(fresh);
  if (fresh) count(root);
  tilt(root.querySelector(".gd-bw"));
  root.addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b) on[b.dataset.g](b); });
}
let rz = 0;
addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (D && root?.isConnected) chart(); }, 150); });
