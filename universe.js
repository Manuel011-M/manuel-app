// Dein Universum: Jede geschaffte Gewohnheit und jedes Training ist ein Stern. Innen das Älteste, aussen heute.
import { calm, buzz, EASE } from "./motion.js";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rnd = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }; };
const sprites = new Map();
function sprite(c) {
  if (sprites.has(c)) return sprites.get(c);
  const s = document.createElement("canvas"), g = s.getContext("2d"); s.width = s.height = 64;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "#fff"); r.addColorStop(0.14, "#fff"); r.addColorStop(0.26, c); r.addColorStop(0.5, `${c}40`); r.addColorStop(1, `${c}00`);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); sprites.set(c, s); return s;
}
let raf = 0;
/** stars: [{ day, date, name, c, size, open }], day = Tage seit dem ersten Eintrag, days = Anzahl Tage */
export function openUniverse(dlg, { stars, days, when, from }) {
  const done = stars.filter((s) => !s.open), kinds = new Map();
  for (const s of done) { const k = kinds.get(s.name) ?? { n: 0, c: s.c }; k.n++; kinds.set(s.name, k); }
  dlg.innerHTML = `<canvas aria-hidden="true"></canvas><div class="ub"><div><h2>Dein Universum</h2><p>${done.length ? "Zieh zum Drehen, tipp auf einen Stern" : "Hak eine Gewohnheit ab, dann leuchtet hier dein erster Stern"}</p></div><button class="ib" data-u="close" aria-label="Schliessen"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="uf"><p class="us" role="status"></p><p class="un"><b>0</b> <span>${done.length === 1 ? "Stern" : "Sterne"} in ${days} ${days === 1 ? "Tag" : "Tagen"}</span></p><div class="uk">${[...kinds].sort((a, b) => b[1].n - a[1].n).map(([n, k]) => `<button data-u="kind" data-n="${esc(n)}" aria-pressed="false" style="--c:${k.c}"><i></i>${esc(n)} <b>${k.n}</b></button>`).join("")}</div></div>`;
  dlg.showModal();
  if (!calm()) dlg.animate([{ clipPath: `circle(30px at ${from.x}px ${from.y}px)` }, { clipPath: `circle(150% at ${from.x}px ${from.y}px)` }], { duration: 700, easing: EASE });
  const cv = dlg.querySelector("canvas"), g = cv.getContext("2d"), count = dlg.querySelector(".un b"), info = dlg.querySelector(".us");
  const place = (day, r) => { const a = day * 0.42 + (day % 2) * Math.PI, d = 62 + 26 * Math.sqrt(day * 1.6), j = 15 + d * 0.05; return [Math.cos(a) * d + (r() - 0.5) * j * 2, (r() - 0.5) * 18, Math.sin(a) * d + (r() - 0.5) * j * 2]; };
  const P = stars.map((s) => ({ ...s, p: place(s.day, rnd(s.date + s.name)), tw: rnd(s.name + s.date)() * 6 })), R = Math.max(170, 62 + 26 * Math.sqrt(days * 1.6) + 30);
  const seed = rnd("staub"), dust = Array.from({ length: 620 }, () => { const u = Math.sqrt(seed()), d = 30 + u * R * 1.25, a = (((d - 62) / 26) ** 2 / 1.6) * 0.42 * (d > 62 ? 1 : 0) + (seed() > 0.5 ? Math.PI : 0) + (seed() - 0.5) * 1.5; return [Math.cos(a) * d, (seed() - 0.5) * 24 * (1.3 - u), Math.sin(a) * d, 0.08 + seed() * 0.3, seed() > 0.7 ? 1.7 : 1]; });
  const far = Array.from({ length: 110 }, () => [seed(), seed(), 0.15 + seed() * 0.5]);
  let W = 0, H = 0, yaw = 0.6, tilt = 0.95, zoom = 1, vy = 0, vt = 0, pick = null, kind = "", held = false, last = 0;
  const t0 = performance.now(), quick = calm(), INTRO = quick ? 0 : 1900;
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = dlg.clientWidth; H = dlg.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); };
  size();
  const cam = {}, project = ([x, y, z]) => { const a = x * cam.c + z * cam.s, b = z * cam.c - x * cam.s, yy = y * cam.ct - b * cam.st, zz = y * cam.st + b * cam.ct, f = 900 / (900 + zz * 1.2); return [W / 2 + a * cam.k * f, H * 0.44 - yy * cam.k * f, f, zz]; };
  function frame(now) {
    if (!dlg.open) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0), t = now - t0, e = INTRO ? 1 - (1 - Math.min(1, Math.max(0, t) / INTRO)) ** 3 : 1; last = now;
    if (!held) { yaw += (quick ? 0 : 0.07) * dt + vy; tilt += vt; vy *= 0.94; vt *= 0.94; }
    tilt = Math.max(0.12, Math.min(1.5, tilt));
    const y = yaw - (1 - e) * 2.2, ti = 0.2 + (tilt - 0.2) * e;
    Object.assign(cam, { c: Math.cos(y), s: Math.sin(y), ct: Math.cos(ti), st: Math.sin(ti), k: ((Math.min(W, H * 0.7) / 2 / R) * 1.02 * zoom) * (0.12 + 0.88 * e) });
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter";
    g.fillStyle = "#cfe0ff";
    for (const [x, yy, a] of far) { g.globalAlpha = a * e; g.fillRect(((x + yaw * 0.02) % 1) * W, yy * H, 1.2, 1.2); }
    g.fillStyle = "#7fa8ff";
    for (const d of dust) { const [x, yy, f] = project(d); g.globalAlpha = d[3] * e; g.fillRect(x, yy, d[4] * f, d[4] * f); }
    const [cx, cy] = project([0, 0, 0]), cr = 74 * cam.k * (quick ? 1 : 1 + Math.sin(now / 900) * 0.04);
    g.globalAlpha = 0.95; g.drawImage(sprite("#6aa8ff"), cx - cr, cy - cr, cr * 2, cr * 2);
    let lit = 0;
    const born = (i) => (quick ? 1 : Math.max(0, Math.min(1, (t - 500 - (i / Math.max(1, P.length)) * 1700) / 420)));
    P.forEach((s, i) => { s.b = born(i); s.q = project(s.p); if (s.b > 0 && !s.open) lit++; });
    if (pick) { // Sternbild: alles vom gleichen Tag verbinden
      const l = P.filter((s) => s.date === pick.date && !s.open); g.globalAlpha = 0.5; g.strokeStyle = "#a9c8ff"; g.lineWidth = 1.2; g.beginPath(); l.forEach((s, i) => (i ? g.lineTo(s.q[0], s.q[1]) : g.moveTo(s.q[0], s.q[1]))); g.stroke();
    }
    for (const s of [...P].sort((a, b) => b.q[3] - a.q[3])) {
      if (!s.b) continue;
      const [x, yy, f] = s.q, dim = kind && s.name !== kind ? 0.12 : 1, grow = s.b < 1 ? 1 + Math.sin(s.b * Math.PI) * 1.4 : 1, tw = quick ? 1 : 1 + Math.sin(now / 700 + s.tw) * 0.1;
      if (s.open) { g.globalAlpha = dim * (0.45 + (quick ? 0 : Math.sin(now / 420) * 0.25)); g.strokeStyle = s.c; g.lineWidth = 1.5; g.beginPath(); g.arc(x, yy, 6 * f, 0, 7); g.stroke(); continue; }
      const r = s.size * f * grow * tw * (s === pick ? 1.5 : 1) * Math.min(1.25, 0.75 + cam.k * 0.4);
      g.globalAlpha = dim * s.b; g.drawImage(sprite(s.c), x - r, yy - r, r * 2, r * 2);
    }
    if (pick) { const [x, yy] = pick.q; g.globalAlpha = 0.9; g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, yy, 15, 0, 7); g.stroke(); }
    if (count.textContent !== String(lit)) count.textContent = lit;
    raf = requestAnimationFrame(frame);
  }
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  // Drehen, zoomen, antippen
  const pts = new Map(); let moved = 0, gap = 0;
  cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; held = true; vy = vt = 0; gap = 0; };
  cv.onpointermove = (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom = Math.max(0.6, Math.min(4, (zoom * d) / gap)); gap = d; return; }
    vy = -dx * 0.006; vt = dy * 0.004; yaw += vy; tilt += vt;
  };
  cv.onpointerup = cv.onpointercancel = (e) => {
    pts.delete(e.pointerId); gap = 0; if (pts.size) return; held = false;
    if (moved > 8 || e.type === "pointercancel") return;
    const r = cv.getBoundingClientRect(), near = P.filter((s) => s.q && (!kind || s.name === kind)).map((s) => [Math.hypot(s.q[0] - e.clientX + r.left, s.q[1] - e.clientY + r.top), s]).sort((a, b) => a[0] - b[0])[0];
    pick = near && near[0] < 34 ? near[1] : null; if (pick) buzz();
    info.textContent = pick ? `${pick.name}, ${when(pick.date)}${pick.open ? " noch offen" : pick.text ? `, ${pick.text}` : ""}` : "";
  };
  cv.onwheel = (e) => { e.preventDefault(); zoom = Math.max(0.6, Math.min(4, zoom * Math.exp(-e.deltaY * 0.002))); };
  dlg.onclick = (e) => {
    const b = e.target.closest("[data-u]"); if (!b) return;
    if (b.dataset.u === "close") return shut();
    kind = kind === b.dataset.n ? "" : b.dataset.n; pick = null; info.textContent = ""; buzz();
    for (const x of dlg.querySelectorAll("[data-u=kind]")) x.setAttribute("aria-pressed", x.dataset.n === kind);
  };
  const shut = () => {
    if (calm()) return dlg.close();
    dlg.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.06)" }], { duration: 220, easing: "ease-in", fill: "forwards" }).finished.then((a) => { dlg.close(); a.cancel(); });
  };
  dlg.oncancel = (e) => { e.preventDefault(); shut(); };
  dlg.onclose = () => { cancelAnimationFrame(raf); removeEventListener("resize", size); dlg.innerHTML = ""; };
  addEventListener("resize", size);
}
