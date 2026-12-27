// Bewegung: Seiten weich ändern statt neu zeichnen, Zahlen hochzählen, Funken, Vibrieren.
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const SPRING = "cubic-bezier(.2,1.35,.4,1)", EASE = "cubic-bezier(.2,.85,.25,1)";

/** Gleicht den sichtbaren Baum an den neuen an. Was gleich bleibt, bleibt stehen: So laufen Übergänge und Bahnen weiter. */
export function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || a.dataset?.key !== b.dataset?.key) return a.replaceWith(b);
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.nodeType !== 1) return;
  const old = a.dataset?.roll;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  morphKids(a, b);
  if (old !== undefined && old !== b.dataset.roll) roll(a, Number(old));
}
export function morphKids(a, b) {
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => (x[i] ? morph(x[i], n) : a.append(n)));
  x.slice(y.length).forEach((n) => n.remove());
}
/** Zahl von from bis zum Wert in data-roll zählen */
export function roll(el, from = 0) {
  const to = Number(el.dataset.roll), end = el.textContent, dec = (end.split(".")[1] ?? "").length, t0 = performance.now(), id = (el.rollId = (el.rollId ?? 0) + 1);
  if (calm() || from === to) return;
  const step = (t) => {
    if (el.rollId !== id || !el.isConnected) return;
    const p = Math.min(1, Math.max(0, t - t0) / 700);
    el.textContent = p === 1 ? end : (from + (to - from) * (1 - (1 - p) ** 3)).toFixed(dec);
    if (p < 1) requestAnimationFrame(step);
  };
  el.textContent = from.toFixed(dec); requestAnimationFrame(step);
}
export function pop(el, k = 1.25) { if (el && !calm()) el.animate([{ scale: 1 }, { scale: k, offset: 0.35 }, { scale: 1 }], { duration: 420, easing: "ease-out" }); }

const spot = (x, y, css) => { const e = document.createElement("i"); e.className = "fx"; e.style.cssText = `left:${x}px;top:${y}px;${css}`; document.body.append(e); return e; };
const go = (e, frames, o) => { e.animate(frames, { fill: "both", ...o }).finished.finally(() => e.remove()); };
/** Funken rund um einen Punkt */
export function burst(x, y, c, n = 9, far = 34) {
  if (calm()) return;
  const r = spot(x, y, `width:34px;height:34px;margin:-17px;border:2px solid ${c}`);
  go(r, [{ transform: "scale(.6)", opacity: 0.9 }, { transform: "scale(1.9)", opacity: 0 }], { duration: 480, easing: "ease-out" });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + Math.random() * 0.4, d = far * (0.75 + Math.random() * 0.5), s = 3 + Math.random() * 3;
    go(spot(x, y, `width:${s}px;height:${s}px;margin:${-s / 2}px;background:${c}`), [{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.2)`, opacity: 0 }], { duration: 480 + Math.random() * 220, easing: "cubic-bezier(.1,.7,.3,1)" });
  }
}
/** Ein Stern fliegt im Bogen von einem Punkt zum anderen */
export function fly(x, y, tx, ty, c, done) {
  if (calm()) return done?.();
  for (let i = 0; i < 6; i++) {
    const s = 11 - i * 1.6, e = spot(0, 0, `width:${s}px;height:${s}px;margin:${-s / 2}px;background:${i ? c : "#fff"};opacity:0;box-shadow:0 0 14px ${c}`), mx = (x + tx) / 2 + (tx - x) * 0.25 - 50, my = Math.min(y, ty) + Math.abs(y - ty) * 0.35, f = [];
    for (let k = 0; k <= 16; k++) { const t = k / 16, u = 1 - t; f.push({ transform: `translate(${u * u * x + 2 * u * t * mx + t * t * tx}px,${u * u * y + 2 * u * t * my + t * t * ty}px)`, opacity: i ? 0.55 - i * 0.07 : 1 }); }
    const an = e.animate(f, { duration: 720, delay: i * 26, easing: "cubic-bezier(.5,0,.6,1)" });
    an.finished.then(() => { e.remove(); if (!i) done?.(); }, () => e.remove());
  }
}
let buzzer;
/** Kurzes Vibrieren. Auf dem iPhone löst das ein versteckter Schalter aus. */
export function buzz() {
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  if (navigator.vibrate) return void navigator.vibrate(10);
  if (!buzzer) {
    buzzer = document.createElement("label"); buzzer.className = "buzz"; buzzer.setAttribute("aria-hidden", "true"); buzzer.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    buzzer.addEventListener("click", (e) => e.stopPropagation()); document.body.append(buzzer);
  }
  buzzer.click();
}
