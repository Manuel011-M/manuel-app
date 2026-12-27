import * as L from "./lib.js";
import * as S from "./sync.js";
import * as Geld from "./geld.js";
import * as M from "./motion.js";
import { openUniverse } from "./universe.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const today = () => L.iso(new Date());
const n2 = (n, d = 2) => (Math.round(n * 10 ** d + 1e-9) / 10 ** d).toFixed(d);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const icon = (p, s = 24, w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  heute: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  kalender: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 2.8v4M16 2.8v4"/>',
  todos: '<path d="M3.5 6.5l1.8 1.8 3-3.3M3.5 16.5l1.8 1.8 3-3.3M12.5 7h8M12.5 17h8"/>',
  gewohnheiten: '<path d="M20 11.5A8 8 0 1 0 18 17.3"/><path d="M20.5 5.5v6h-6"/>',
  koerper: '<path d="M12 20.2C6.500 16.200 3.500 13 3.500 9.300A4.600 4.600 0 0 1 12 6.900a4.600 4.600 0 0 1 8.500 2.400c0 3.700-3 6.900-8.500 10.900z"/><path d="M6.800 12h2.700l1.500-2.600 2.200 4.400 1.300-1.800h2.700"/>',
  geld: '<rect x="3" y="5.500" width="18" height="13" rx="3"/><path d="M3 10h18M7 14.500h4"/>',
  moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', left: '<path d="M14.500 5.500L8 12l6.500 6.500"/>', right: '<path d="M9.500 5.500L16 12l-6.500 6.500"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', dots: '<circle cx="5.500" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18.500" cy="12" r="1"/>',
};
const TABS = [["heute", "Heute"], ["kalender", "Kalender"], ["todos", "To-dos"], ["gewohnheiten", "Gewohnheiten"], ["koerper", "Körper"], ["geld", "Geld"]];
const FOLDERS = [["Termine", "Allgemein"], ["Schule & Lehre", "Schule"], ["Fussball", "Fussball"], ["Fitness", "Gym"], ["Manushots", "Shooting"], ["Freunde", "Freunde"], ["Projekte", "Projekte"]];
const AREAS = { "schule & lehre": "schule", fussball: "fussball", fitness: "fitness", manushots: "manushots", freunde: "freunde", projekte: "projekte", ziele: "ziele", termine: "termine" };
const color = (a) => `--c:var(--${AREAS[a.toLowerCase()] ?? "inbox"})`;

const ui = { span: "woche", back: 0, tab: "heute", day: today(), month: today().slice(0, 7), lastDay: today(), open: new Set(), body: { span: "woche", back: 0 } };
let F = S.files();

const relDay = (d) => {
  const diff = Math.round((L.parseIso(d) - L.parseIso(today())) / 864e5);
  if (diff === 0) return "Heute"; if (diff === 1) return "Morgen"; if (diff === -1) return "Gestern";
  const x = L.parseIso(d), short = `${x.getDate()}. ${L.MONTHS[x.getMonth()]}`;
  return diff > 1 && diff < 7 ? L.DAYS[x.getDay()] : `${L.DOW[x.getDay()]}, ${short}`;
};

// ---------- Himmel im Kopf: Kern mit Zahl, jede Gewohnheit ist ein Planet ----------
const STARS = [[18, 70, 1.2], [60, 24, 1], [96, 118, 1.4], [142, 52, 1], [170, 150, 1.1], [34, 170, 1], [120, 204, 1.2], [206, 22, 1], [268, 40, 1.3], [286, 236, 1.1], [222, 190, 1]];
const ANGLE = [168, 58, 234, 112, 132, 88];
/** Belastung vom Tag (WHOOP, 0 bis 21) als Ring um die Sonne */
const strainRing = (v, r) => { const len = 2 * Math.PI * r; return `<svg class="strain" viewBox="0 0 300 260" aria-hidden="true"><g fill="none" stroke-width="5" stroke-linecap="round" transform="rotate(-90 214 142)"><circle cx="214" cy="142" r="${r}" stroke="#ffffff1f"/><circle class="arc" cx="214" cy="142" r="${r}" stroke="#fff" stroke-dasharray="${(len * Math.min(1, v / 21)).toFixed(1)} ${len.toFixed(1)}"/></g></svg><button class="load" data-act="body">Belastung <b>${n2(v, 1)}</b></button>`; };
/** planets: [{ c: Farbe, p: 0–1 }] kreisen um sun: { big, small, act }. act macht die Sonne zum Knopf. */
function sky(planets, sun, size = 34, strain = null) {
  const n = planets.length, step = n > 1 ? Math.min(26, 62 / (n - 1)) : 0, r0 = size + (strain === null ? 16 : 24), rings = n ? planets.map((_, i) => r0 + i * step) : [r0, r0 + 26, r0 + 54];
  const face = sun && `<b class="${sun.big.length > 3 ? "long" : ""}">${esc(sun.big)}</b>${sun.small ? `<small>${esc(sun.small)}</small>` : ""}`, style = `style="--s:${size * 2}px"`;
  const orbs = n ? planets.map(({ c, p }, i) => `<span class="orb ${p === 1 ? "full" : ""}" style="--r:${rings[i]}px;--a:${ANGLE[i % 6]}deg;--t:${64 + i * 34}s;--c:${c};--p:${Math.min(1, p)}"><i></i></span>`).join("") : `<span class="orb moon" style="--r:${rings[1]}px;--a:200deg;--t:70s"><i></i></span><span class="orb moon small" style="--r:${rings[2]}px;--a:80deg;--t:120s"><i></i></span>`;
  return `<div class="sky"><svg viewBox="0 0 300 260" aria-hidden="true"><g fill="#fff">${STARS.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" class="${i % 3 ? "" : "tw"}" opacity=".55"/>`).join("")}</g><g fill="none" stroke="#fff" stroke-opacity=".13">${rings.map((r) => `<circle cx="214" cy="142" r="${r}"/>`).join("")}</g></svg>${strain === null ? "" : strainRing(strain, size + 6)}${orbs}${sun ? (sun.act ? `<button class="sun" data-act="${sun.act}" aria-label="${esc(`${sun.big} ${sun.small ?? ""}. Dein Universum öffnen`)}" ${style}>${face}</button>` : `<span class="sun" ${style}>${face}</span>`) : ""}</div>`;
}
const PLANETS = ["#7d96ff", "#9fc4ff", "#4fe0d0", "#a9b8cf", "#5a8bff", "#6fd0a8"], WATER = "#4cc2ff", PROTEIN = "#3ddbc1";
/** Jede Gewohnheit behält ihre Farbe, Trinken ist immer blau, Protein grün */
const habitColor = (h, list) => { const k = L.meterOf(h); return k ? METERS[k].c : PLANETS[Math.max(0, list.filter((x) => !L.meterOf(x)).findIndex((x) => x.name === h.name)) % PLANETS.length]; };
/** Was über den Tag zusammengezählt wird. Die Mengen selbst stehen in lib.js. */
const METERS = {
  drink: { c: WATER, cls: "", big: L.litres, unit: "Liter getrunken", quick: [300, 500, 1000], quickTitle: "Wasser dazu", std: "Wasser", kinds: ["Wasser", "Tee", "Kaffee", "Milch", "Saft", "Shake"], sizes: [200, 250, 300, 330, 500, 750, 1000, 1500], size: 300, own: "Andere Menge in Liter", goal: "Ziel pro Tag in Liter", min: 10, max: 5000, bad: "Die Menge muss zwischen 0.01 und 5 Liter liegen.", what: "Was hast du getrunken?" },
  protein: { c: PROTEIN, cls: "prot", big: String, unit: "g Protein", quick: [20, 30, 40], quickTitle: "Protein dazu", std: "Protein", kinds: ["Protein", "Shake", "Poulet", "Fleisch", "Fisch", "Eier", "Quark", "Skyr"], sizes: [10, 15, 20, 25, 30, 40, 50, 60], size: 30, own: "Andere Menge in Gramm", goal: "Ziel pro Tag in Gramm", min: 1, max: 300, bad: "Die Menge muss zwischen 1 und 300 Gramm liegen.", what: "Was hast du gegessen?" },
};
const amount = (k, n) => L.METERS[k].fmt(n);

// ---------- Bausteine ----------
function syncLine() {
  const s = S.status, i = S.info();
  const t = s.state === "sync" ? "Wird abgeglichen" : s.state === "offline" ? "Kein Internet" : s.state === "token" ? "Schlüssel erneuern" : s.state === "error" ? "Problem beim Abgleich"
    : i.pending ? "Wird gleich gespeichert" : i.last ? `Aktuell, ${new Date(i.last).toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" })} Uhr` : "Noch nie abgeglichen";
  return `<button class="sync ${s.state === "sync" ? "sync-run" : ["offline", "token", "error"].includes(s.state) ? "warn" : ""}" data-act="${s.state === "token" || s.state === "error" ? "settings" : "sync"}"><i></i>${t}</button>`;
}
const card = (html, empty) => `<div class="card">${html || `<p class="empty">${empty}</p>`}</div>`;
const head = (title, sub, extra = "") => `<header class="top">${sky([])}<div class="bar">${syncLine()}<span class="grow"></span>${extra}</div><h1>${esc(title)}</h1><p>${esc(sub)}</p></header>`;
const addBtn = (act, label) => `<button class="ib" data-act="${act}" aria-label="${label}">${icon(I.plus)}</button>`;

const eventRow = (e, i) => `<button class="row" data-act="event" data-path="${esc(e.path)}" data-date="${e.date}" data-title="${esc(e.title)}" data-kind="${e.kind}">
  <span class="time">${e.time || "–"}${e.end ? `<small>${e.end}</small>` : ""}</span><i class="dot" style="${color(e.area)}"></i>
  <span class="t"><b>${esc(e.title)}</b>${i ? `<small>${esc(i)}</small>` : ""}</span></button>`;
/** Lektion. Test = rot, Hausaufgaben = orange, alle erledigt = grün; antippen zeigt, was genau. */
function lessonRow(l) {
  const x = l.due, st = x?.state, tags = st ? [x.tests.length && "Test", (x.open.length || x.done.length) && "HA"].filter(Boolean) : [];
  const body = `<span class="time">${l.time}<small>${l.end}</small></span><i class="dot" style="${color(l.area)}"></i><span class="t"><b>${esc(l.title)}</b>${l.hint ? `<small>${l.hint}</small>` : ""}</span>${tags.map((t) => `<em class="tag ${t === "Test" ? "test" : x.open.length ? "offen" : "fertig"}">${t}${t === "HA" && !x.open.length ? icon(I.check, 14, 3.4) : ""}</em>`).join("")}`;
  return st ? `<button class="row due ${st}" data-act="lesson" data-date="${l.date}" data-title="${esc(l.title)}">${body}</button>` : `<div class="row">${body}</div>`;
}
const dayRows = (date) => ({ html: L.dayPlan(F, date).map((e) => (e.kind === "lektion" ? lessonRow(e) : eventRow(e))).join("") });
function dueText(t) {
  const late = t.due && t.due < today(), more = t.parts.length > 1 ? plural(t.parts.length, "Aufgabe", "Aufgaben") : "";
  const l = [t.due ? `<span class="${late ? "late" : ""}">${late ? "Überfällig, " : ""}${esc(relDay(t.due))}</span>` : "", more].filter(Boolean).join(" · ");
  return (t.subject ? `<small>${esc(t.title)}</small>` : "") + (l ? `<small>${l}</small>` : "");
}
/** Eine Zeile zum Aufklappen. lead steht davor (z. B. das Häkchen). */
const fold = (k, line, more, lead = "") => `<div class="fold" data-key="${esc(k)}"><div class="row">${lead}<button class="f" data-act="fold" data-k="${esc(k)}" aria-expanded="${ui.open.has(k)}">${line}${icon(I.right, 18, 2.4)}</button></div><div class="fb"><div>${more}</div></div></div>`;
const shortDay = (d) => { const x = relDay(d); return /^(heute|morgen|gestern)$/i.test(x) ? x : `${L.parseIso(d).getDate()}. ${L.MONTHS[L.parseIso(d).getMonth()].slice(0, 3)}`; };
/** Hausaufgabe: Fach und Stichwort auf einer Zeile, aufgeklappt alles genau */
function haRow(t) {
  const d = `data-path="${esc(t.path)}" data-raw="${esc(t.raw)}"`, late = t.due && t.due < today(), title = t.title.replace(/^\d+[a-z]?\s+(?=\p{L}{3})/u, ""), name = t.subject ? L.cap(t.subject) : L.keywords(title), hint = t.subject ? L.keywords(title.split(/ (?:&|und) /)[0], 2) : "";
  return fold(`ha|${t.raw}`, `<b>${esc(name)}</b><span>${esc(hint)}</span>${t.due ? `<small class="${late ? "late" : ""}">${esc(shortDay(t.due))}</small>` : ""}`,
    `<p><b>${esc(t.title)}</b></p>${t.parts.length ? `<ul>${t.parts.map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ul>` : ""}${t.due ? `<p class="${late ? "late" : ""}">${late ? "Überfällig, " : "Bis "}${esc(relDay(t.due))}</p>` : ""}<button class="edit" data-act="edit-todo" ${d}>Bearbeiten</button>`,
    `<button class="tick" data-act="todo" ${d} aria-pressed="false" aria-label="Erledigt: ${esc(`${name} ${hint}`.trim())}"><i>${icon(I.check, 18, 3)}</i></button>`);
}
/** Häkchen links erledigt, der Text öffnet das Blatt zum Anschauen und Ändern */
const todoRow = (t) => { if (t.kind === "ha") return haRow(t); const d = `data-path="${esc(t.path)}" data-raw="${esc(t.raw)}"`, name = L.cap(t.subject || t.title); return `<div class="row"><button class="tick" data-act="todo" ${d} aria-pressed="false" aria-label="Erledigt: ${esc(name)}"><i>${icon(I.check, 18, 3)}</i></button><button class="t" data-act="edit-todo" ${d}><b>${esc(name)}</b>${dueText(t)}</button></div>`; };
const habitRow = (h, log, now, c) => {
  const date = L.tickDay(h, now), bed = date !== now, name = bed ? `Gestern ${h.name.replace(/^Vor/, "vor")}` : h.name, on = !!log.get(date)?.has(h.name);
  return `<div class="row ${on ? "is-done" : ""}"><button class="tick" data-act="habit" data-date="${date}" data-name="${esc(h.name)}" aria-pressed="${on}" aria-label="${esc(name)}" style="--h:${c}"><i>${icon(I.check, 18, 3)}</i></button><span class="t"><b>${esc(name)}</b>${h.hint ? `<small>${esc(h.hint)}</small>` : ""}</span></div>`;
};

/** Zähler heute: Karte füllt sich */
function meterCard(k, { days, goal }, date) {
  const m = METERS[k], x = days.get(date) ?? { n: 0 }, left = goal - x.n, p = Math.min(1, x.n / goal), f = (n) => amount(k, n);
  return `<section class="card water ${m.cls}" style="--p:${(p * 100).toFixed(1)}%"><div class="sea" aria-hidden="true"><svg viewBox="0 0 800 14" preserveAspectRatio="none"><path d="M0 8Q100 -2 200 8T400 8T600 8T800 8V15H0z"/></svg><svg viewBox="0 0 800 14" preserveAspectRatio="none"><path d="M0 8Q100 -2 200 8T400 8T600 8T800 8V15H0z"/></svg></div>
    <button class="wt" data-act="meter" data-k="${k}" data-date="${date}"><span><b data-roll="${m.big(x.n)}">${m.big(x.n)}</b> ${m.unit}</span><small>${left > 0 ? x.n ? `Noch ${f(left)} bis zum Ziel von ${f(goal)}` : `Ziel heute: ${f(goal)}` : `Ziel ${f(goal)} erreicht`}</small></button>
    <div class="quick">${m.quick.map((n) => `<button data-act="plus" data-k="${k}" data-n="${n}" aria-label="${m.quickTitle}: ${f(n)}">+${f(n)}</button>`).join("")}<button data-act="meter" data-k="${k}" data-date="${date}">Anderes</button></div></section>`;
}
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, "’");
/** 7 h 32 min mit kleinen Einheiten für grosse Zahlen */
const bigTime = (min) => L.duration(min).replace(/ (h|min)/g, "<em>$1</em>");
/** Schlaf der letzten Nacht und Schritte von heute, sobald die Uhr verbunden ist */
function bodyCard(d) {
  const B = L.body(F.get(L.PATHS.body)), x = B.days.get(d) ?? {}, [day, time] = B.stand.split(" ");
  if (!B.days.size) return "";
  return `<div class="tiles duo"><button class="tile t5" data-act="body"><small>Schlaf</small><b>${x.sleep ? bigTime(x.sleep) : "–"}</b><span>${x.sleep ? "letzte Nacht" : "noch nicht da"}</span></button><button class="tile t6" data-act="body"><small>Schritte heute</small><b>${x.steps != null ? thousands(x.steps) : "–"}</b><span>${time ? `Stand ${day === d ? "" : `${relDay(day).toLowerCase() === "gestern" ? "gestern" : relDay(day)} `}${time}` : ""}</span></button></div>`;
}
/** Diagramme, die man zuklappen kann: zu ist es nur ein schmales Rechteck mit dem Namen. Die App merkt sich, was zu ist. */
const shutCards = new Set((() => { try { return JSON.parse(localStorage.getItem("mn-shut")) ?? []; } catch { return []; } })());
const shutTile = (k, name, cls) => `<button class="shut ${cls}" data-key="card-${k}" data-act="card" data-k="${k}" aria-label="${esc(name)} aufklappen"><i></i><b>${esc(name)}</b></button>`;
const minus = (k, name) => `<button class="minus" data-act="card" data-k="${k}" aria-label="${esc(name)} zuklappen"></button>`;
/** Schritte und verbrannte Kalorien der letzten 7 Tage. Der Durchschnitt rechnet ohne heute, der Tag läuft ja noch. */
const WATCH = { steps: { name: "Schritte", unit: "Schritte", cls: "steps" }, kcal: { name: "Kalorien verbrannt", unit: "kcal", cls: "kcal" } };
function watchWeek(days, d) {
  const B = L.body(F.get(L.PATHS.body)), goals = L.habits(F.get(L.PATHS.habits)).watchGoals;
  return Object.entries(WATCH).map(([k, m]) => {
    if (shutCards.has(k)) return shutTile(k, m.name.split(" ")[0], m.cls);
    const val = (x) => B.days.get(x)?.[k] ?? 0, full = days.filter((x) => x < d && val(x)), mean = full.length ? Math.round(full.reduce((a, x) => a + val(x), 0) / full.length) : 0, goal = goals[k], max = Math.max(goal, ...days.map(val)) * 1.12;
    return `<section class="card habit ${m.cls}" data-key="card-${k}"><header><div><b>${m.name}</b><small>${mean ? `Im Schnitt ${thousands(mean)} pro Tag` : "Kommt von selbst, sobald deine WHOOP verbunden ist"}</small></div>${minus(k, m.name)}</header>
    ${days.some(val) ? `<div class="bars"><div class="plot"><u style="bottom:${(goal / max) * 100}%"></u>${days.map((x) => { const n = val(x); return `<button data-act="body" aria-label="${esc(relDay(x))}: ${n ? `${thousands(n)} ${m.unit}` : "nicht gemessen"}"><i style="height:${(n / max) * 100}%">${n ? `<b>${thousands(n)}</b>` : ""}</i></button>`; }).join("")}</div>
    <div class="axis">${days.map((x) => `<span class="${x === d ? "now" : ""}">${L.DOW[L.dow(x)]}</span>`).join("")}</div></div>` : ""}</section>`;
  }).join("");
}
/** Körper, ein einzelner Tag: die genauen Werte statt Durchschnitt */
function bodyDay(o, tile) {
  const d = o.from, B = L.body(F.get(L.PATHS.body)), x = B.days.get(d) ?? {}, y = B.days.get(L.addDays(d, -1)) ?? {}, now = d === today(), goal = Math.round(o.sleepGoal * 60), miss = goal - (x.sleep ?? 0), M2 = L.habits(F.get(L.PATHS.habits)).meters;
  const stand = now && B.stand.startsWith(d) ? `Stand ${B.stand.split(" ")[1]}` : "", none = now ? "noch nicht da" : "nicht gemessen";
  const meter = (k, big, name) => { const n = M2[k].days.get(d)?.n ?? 0, old = M2[k].days.get(L.addDays(d, -1))?.n; return `<button class="tile" data-act="meter" data-k="${k}" data-date="${d}"><small>${name}</small><b>${big(n)}</b><span>${WAS.tag}: ${old ? amount(k, old) : "–"}</span></button>`; };
  const watch = o.hasBody ? `<div class="tiles">${tile("t5", x.sleep ? bigTime(x.sleep) : "–", "Schlaf", x.sleep ? (y.sleep ? `${WAS.tag}: ${L.duration(y.sleep)}` : "letzte Nacht") : none)}${tile("t6", x.steps != null ? thousands(x.steps) : "–", "Schritte", x.steps != null ? stand || (y.steps != null ? `${WAS.tag}: ${thousands(y.steps)}` : "ganzer Tag") : none)}${tile("t1", x.sleep ? `${Math.round((x.sleep / goal) * 100)}<em> %</em>` : "–", "Schlafziel", x.sleep ? (miss > 0 ? `Es fehlten ${L.duration(miss)} bis ${o.sleepGoal} Stunden` : `${o.sleepGoal} Stunden erreicht`) : none)}</div>`
    : `<div class="card"><p class="empty">Schlaf und Schritte erscheinen hier, sobald deine WHOOP verbunden ist.</p></div>`;
  const old = (v) => `${WAS.tag}: ${v ? thousands(v) : "–"}`;
  const four = tile("", x.steps != null ? thousands(x.steps) : "–", "Schritte", old(y.steps)) + tile("", x.kcal ? `${thousands(x.kcal)}<em> kcal</em>` : "–", "Kalorien verbrannt", old(y.kcal));
  return head("Körper", "Schlaf, Schritte und Sport", addBtn("add-act", "Neue Aktivität")) + `<main>${period(o)}${watch}<h2>Meine Werte</h2><div class="tiles">${four}${meter("drink", (n) => `${n2(n / 1000, 1)}<em> l</em>`, "Getrunken")}${meter("protein", (n) => `${Math.round(n)}<em> g</em>`, "Protein")}</div>${actCard(o)}</main>`;
}
/** Zähler pro Tag, letzte 7 Tage */
function meterWeek(k, { days: log, goal, habit: h }, days, d) {
  const m = METERS[k], val = (x) => log.get(x)?.n ?? 0, max = Math.max(goal * 1.2, ...days.map(val)), mean = L.meterMean({ days: log }, days[0], d, d), short = (n) => (k === "drink" ? n2(n / 1000, 1) : String(Math.round(n)));
  if (shutCards.has(k)) return shutTile(k, h.name, m.cls);
  return `<section class="card habit ${m.cls}" data-key="card-${k}"><header><div><b>${esc(h.name)}</b><small>${mean.days ? `Im Schnitt ${short(mean.n)} ${k === "drink" ? "Liter" : "g"} pro Tag` : "Noch nichts eingetragen"}</small></div><button class="ib" data-act="edit-habit" data-name="${esc(h.name)}" aria-label="${esc(h.name)} ändern">${icon(I.dots)}</button>${minus(k, h.name)}</header>
    <div class="bars"><div class="plot"><u style="bottom:${(goal / max) * 100}%"><small>Ziel ${amount(k, goal)}</small></u>${days.map((x) => { const n = val(x); return `<button data-act="meter" data-k="${k}" data-date="${x}" aria-label="${esc(relDay(x))}: ${amount(k, n)}"><i style="height:${(n / max) * 100}%">${n ? `<b>${short(n)}</b>` : ""}</i></button>`; }).join("")}</div>
    <div class="axis">${days.map((x) => `<span class="${x === d ? "now" : ""}">${L.DOW[L.dow(x)]}</span>`).join("")}</div></div></section>`;
}

const KIND_COLOR = { Fussball: "#5a8bff", Gym: "#3ddbc1", Joggen: "#9fc4ff", Polysport: "#8b9bb5" }, KIND_NAME = { Polysport: "Anderes" };
/** Aktivitäten im Zeitraum: wie oft und wie lange */
function actCard(o) {
  const max = Math.max(1, ...o.acts.per.map((p) => p.min)), was = WAS[o.kind], n = o.actsBefore.n;
  return `<h2>Sport <button data-act="add-act">Eintragen</button></h2><div class="card lc ac"><p class="sum"><b>${o.acts.n}×</b><span>${o.acts.min ? `${L.duration(o.acts.min)} Sport` : "Sport"}${n ? `<small>${was}: ${n}×, ${L.duration(o.actsBefore.min)}</small>` : ""}</span></p>${o.acts.per.map((p) => {
    const sub = p.kind === "Polysport" ? (p.n ? p.names.map(([k, c]) => `${k} ${c}×`).join(", ") : "Alles, was sonst noch Sport ist") : p.km ? `${String(p.km)} km` : "";
    return `<button class="lh" data-act="acts" data-kind="${p.kind}" style="--h:${KIND_COLOR[p.kind]}"><p><b>${KIND_NAME[p.kind] ?? p.kind}</b><span>${p.n ? `<b>${p.n}×</b> ${p.min ? L.duration(p.min) : ""}` : "0×"}</span></p><div><i style="width:${(p.min / max) * 100}%"></i></div>${sub ? `<small>${esc(sub)}</small>` : ""}</button>`;
  }).join("")}</div>`;
}
const WAS = { tag: "Tag davor", woche: "Woche davor", monat: "Monat davor", jahr: "Jahr davor" };
/** Zeitraum wählen. Körper hat eine eigene Auswahl, dort gibt es auch den einzelnen Tag. */
const period = (o) => `<div class="seg">${[...(ui.tab === "koerper" ? [["tag", "Tag"]] : []), ["woche", "Woche"], ["monat", "Monat"], ["jahr", "Jahr"]].map(([k, t]) => `<button data-act="span" data-k="${k}" aria-pressed="${o.kind === k}">${t}</button>`).join("")}</div>
    <div class="per"><button class="ib" data-act="back" data-n="1" aria-label="Zurück">${icon(I.left)}</button><b>${esc(o.label)}</b><button class="ib" data-act="back" data-n="-1" aria-label="Weiter" ${zoom().back ? "" : "disabled"}>${icon(I.right)}</button></div>`;
const zoom = () => (ui.tab === "koerper" ? ui.body : ui);
const overview = () => (overview.o = L.overview(F, zoom().span, today(), zoom().back));
/** Alle Gewohnheiten im gewählten Zeitraum */
function habitChart(o) {
  const H = L.habits(F.get(L.PATHS.habits)), d = today(), year = o.kind === "jahr", when = { woche: "Woche", monat: "Monat", jahr: "Jahr" }[o.kind];
  if (!o.chart.some((c) => c.due)) return `<div class="card lc"><p class="empty">${ui.back ? "In dieser Zeit ist nichts eingetragen." : "Hak eine Gewohnheit ab, dann wächst hier dein Diagramm."}</p></div>`;
  // Anteile pro Balken: am Tag nach Menge, im Jahr nach geschafften Tagen
  const parts = (c) => (year ? c.per.filter((x) => x.due).map((x) => ({ h: x.h, p: x.done / x.due, ok: x.done === x.due, text: `${x.done} von ${plural(x.due, "Tag", "Tagen")}` }))
    : L.dayProgress(H, c.from, d).map((x) => ({ h: x.h, p: x.p, ok: x.done, text: x.done ? (x.key && x.n ? `${amount(x.key, x.n)}, geschafft` : "geschafft") : x.key ? `${amount(x.key, x.n)}, ${c.from === d ? "es fehlen noch" : "es fehlten"} ${amount(x.key, x.miss)}` : c.from === L.tickDay(x.h, d) ? "noch offen" : "nicht geschafft" })));
  const cols = o.chart.map((c) => ({ c, l: parts(c) })), has = cols.filter((x) => x.l.length), sel = has.find((x) => x.c.from === ui.pick); // nichts angetippt: nur die ganze Woche
  const sum = (l) => l.reduce((a, x) => a + x.p, 0) / l.length;
  const bar = ({ c, l }) => `<button data-act="pick" data-d="${c.from}" ${l.length ? "" : "disabled"} aria-pressed="${c === sel?.c}" aria-label="${esc(c.title)}: ${l.length ? `${Math.round(sum(l) * 100)} Prozent geschafft` : "nichts"}"><span class="${l.length && l.every((x) => x.ok) ? "all" : ""}"><i style="height:${l.length ? sum(l) * 100 : 0}%">${l.filter((x) => x.p > 0).map((x) => `<u style="flex-grow:${x.p};--h:${habitColor(x.h, o.list)}"></u>`).reverse().join("")}</i></span></button>`;
  const line = (x) => `<div class="lh ${x.ok ? "ok" : ""}" style="--h:${habitColor(x.h, o.list)}"><p><b>${esc(x.h.name)}</b><span>${x.ok ? icon(I.check, 15, 3.2) : ""}${esc(x.text)}</span></p><div><i style="width:${x.p * 100}%"></i></div></div>`;
  const ok = sel?.l.filter((x) => x.ok).length, title = !sel ? "" : year ? L.MONTHS[Number(sel.c.from.slice(5, 7)) - 1] : `${L.DAYS[L.dow(sel.c.from)]}, ${Number(sel.c.from.slice(8))}. ${L.MONTHS[Number(sel.c.from.slice(5, 7)) - 1]}`;
  return `<div class="card lc hc"><div class="days" style="--n:${cols.length}"><small>alles geschafft</small>${cols.map(bar).join("")}</div><div class="cl" style="--n:${cols.length}">${o.chart.map((c) => `<span class="${(sel ? c === sel.c : d >= c.from && d <= c.to) ? "now" : ""}">${c.label}</span>`).join("")}</div>${sel ? `<section data-key="${sel.c.from}"><h3>${title}</h3><p>${year ? "" : ok === sel.l.length ? "Alles geschafft" : `${ok} von ${sel.l.length} geschafft`}</p>${sel.l.map(line).join("")}</section>` : ""}</div>
    <div class="card lc"><b>${year ? "Ganzes" : when === "Woche" ? "Ganze" : "Ganzer"} ${when}</b>${o.stats.per.map(({ h, done, due, start }) => line({ h, p: due ? done / due : 0, ok: due > 0 && done === due, text: due ? `${done} von ${plural(due, "Tag", "Tagen")}` : start && start <= o.to ? "heute gestartet" : "noch nicht angefangen" })).join("")}</div>`;
}
const clock = (t) => t.match(/^\d{1,2}:\d{2}(?= )/)?.[0] ?? "";
/** Überbegriff mit Anzahl, aufgeklappt alle Einträge mit Uhrzeit */
const doneRows = (l) => l.map((t) => fold(`did|${t.key}`, `<b>${esc(t.name)}</b>${t.items.length > 1 ? `<small>${t.items.length}</small>` : ""}`,
  `<ul>${t.items.map((x) => `<li>${clock(x.text) ? `<time>${clock(x.text)}</time>` : ""}<span>${esc(x.text.replace(/^\d{1,2}:\d{2} /, ""))}</span></li>`).join("")}</ul>`)).join("");
const doneTopics = (l) => L.topics(l, (n) => S.exists(`Freunde/${n}.md`));

/** Was man heute abhaken kann, und ob es abgehakt ist (Bett: gestern Abend) */
const dueToday = (list, d) => list.filter((h) => h.days.includes(L.dow(L.tickDay(h, d))));
const isDone = (h, log, d) => !!log.get(L.tickDay(h, d))?.has(h.name);
/** Alles Geschaffte als Sterne, dazu was heute noch offen ist */
function starList() {
  const { list, log } = L.habits(F.get(L.PATHS.habits)), d = today(), out = [];
  for (const [date, set] of log) if (date <= d) for (const name of set) { const h = list.find((x) => x.name === name); out.push({ date, name, c: h ? habitColor(h, list) : "#a9b8cf", size: 13 }); }
  for (const a of L.activities(F.get(L.PATHS.acts))) if (a.date <= d) out.push({ date: a.date, name: a.name, c: KIND_COLOR[a.kind], size: Math.min(26, 15 + a.min / 9), text: a.min ? L.duration(a.min) : "" });
  for (const h of dueToday(list, d)) if (!isDone(h, log, d)) out.push({ date: L.tickDay(h, d), name: h.name, c: habitColor(h, list), size: 12, open: true });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

const TESTDOT = "--c:#ff4d55", HADOT = { offen: "--c:#ff9a3d", fertig: "--c:#35cf7c" };
/** Timer nach dem Abhaken, z. B. bis die Säure eingezogen ist. Er steht im Speicher vom Handy und läuft weiter, auch wenn die App zu war. */
const TIMER = "mn-timer", RING = 2 * Math.PI * 21;
const timerGet = () => { try { const t = JSON.parse(localStorage.getItem(TIMER)); return t && Date.now() < t.end + 30 * 6e4 ? t : null; } catch { return null; } };
const timerSet = (t) => { try { t ? localStorage.setItem(TIMER, JSON.stringify(t)) : localStorage.removeItem(TIMER); } catch { /* Speicher voll: dann ohne Timer */ } };
const timerLeft = (t) => Math.max(0, Math.ceil((t.end - Date.now()) / 1000)), mmss = (s) => `${Math.floor(s / 60)}:${L.pad(s % 60)}`;
function timerCard() {
  const t = timerGet();
  if (!t) return "";
  const s = timerLeft(t), x = L.routinesNow(L.routines(F.get(L.PATHS.routines)), today(), new Date().toTimeString().slice(0, 5)).show, next = x.slice(x.findIndex((r) => L.routineKey(r) === t.key) + 1).find((r) => !r.ok)?.name;
  return `<section class="card timer ${s ? "" : "over"}" data-key="timer"><svg viewBox="0 0 50 50" width="54" height="54" aria-hidden="true"><g fill="none" stroke-width="5" stroke-linecap="round" transform="rotate(-90 25 25)"><circle cx="25" cy="25" r="21" stroke="#ffffff1a"/><circle class="arc" cx="25" cy="25" r="21" stroke="var(--go)" stroke-dasharray="${((s / (t.min * 60)) * RING).toFixed(1)} 200"/></g></svg>
    <span><b>${s ? mmss(s) : "Fertig"}</b><small>${esc(s ? `${t.name}${next ? `, danach ${next}` : ""}` : next ? `Jetzt ${next}` : t.name)}</small></span><button class="ib" data-act="timer-stop" aria-label="Timer beenden">${icon(I.close, 20)}</button></section>`;
}
let rang = 0;
setInterval(() => {
  const t = timerGet(), el = $(".timer");
  if (!t) { if (el) render(); return; }
  const s = timerLeft(t);
  if (!s) { if (rang !== t.end) { rang = t.end; render(); M.buzz(); if (ui.tab !== "heute") toast(`${t.name}: Zeit ist um`); } return; }
  if (el) { $("b", el).textContent = mmss(s); $(".arc", el).setAttribute("stroke-dasharray", `${((s / (t.min * 60)) * RING).toFixed(1)} 200`); }
}, 1000);
/** Ab 18 Uhr: kurz, wann es heute ins Bett geht und warum */
function bedCard(d, now) {
  const b = L.bedtime(F, d, now);
  if (!b) return "";
  const any = L.dayPlan(F, L.addDays(d, 1))[0], what = b.first ? `${b.first.time} ${b.first.title}` : any?.title ?? "", why = b.wake ? `Wecker ${b.set ? "um" : "meistens"} ${b.wake}${what ? `, dann ${b.first?.title ?? what}` : ""}` : what ? `Morgen ${what}` : "Morgen kein Wecker";
  return `<button class="card bed" data-act="alarm">${icon(I.moon, 22)}<span><b>Heute um ${b.at} ins Bett</b><small>${esc(why)}</small>${b.sleep ? `<small class="zz">Gibt dir etwa ${L.duration(b.sleep)} Schlaf</small>` : ""}</span>${icon(I.right, 18, 2.4)}</button>`;
}
/** Routine, die gerade dran ist, zum Abhaken. full: mit Hinweisen, auf der Seite To-dos */
function routineCard(d, now, full = false) {
  const x = L.routinesNow(L.routines(F.get(L.PATHS.routines)), d, now), edit = full ? `<button data-act="routines">Bearbeiten</button>` : "";
  if (!x.show.length) return full ? `<h2>Routine ${edit}</h2>` : "";
  const row = (r) => { const k = esc(L.routineKey(r)); return `<div class="row ${r.ok ? "is-done" : ""}" data-key="${k}"><button class="tick" data-act="routine" data-key="${k}" aria-pressed="${r.ok}" aria-label="${k}"><i>${icon(I.check, 18, 3)}</i></button><button class="t" data-act="edit-routine" data-key="${k}"><b>${esc(r.name)}</b>${full && r.hint ? `<small>${esc(r.hint)}</small>` : ""}</button></div>`; };
  return `<h2>Routine am ${x.slot} ${edit || `<small>${x.done === x.of ? "geschafft" : `${x.done} von ${x.of}`}</small>`}</h2>${card(x.show.map(row).join(""))}`;
}

// ---------- Seiten ----------
const pages = {
  heute() {
    const d = today(), x = L.parseIso(d), now = new Date().toTimeString().slice(0, 5);
    const H = L.habits(F.get(L.PATHS.habits)), { list, log } = H, meters = Object.entries(H.meters).filter(([, m]) => m.habit);
    const due = dueToday(list, d), done = due.filter((h) => isDone(h, log, d)).length;
    const { over, first } = L.upNext(F, d, now), t1 = L.parseIso(L.addDays(d, 1));
    const day = dayRows(d), tomorrow = dayRows(L.addDays(d, 1)), all = L.todos(F), did = L.overview(F, "woche", d).did;
    const soon = all.filter((t) => t.due && t.due <= L.addDays(d, 7)), show = soon.length ? soon : all.slice(0, 3);
    const planets = due.map((h) => ({ c: habitColor(h, list), p: isDone(h, log, d) ? 1 : L.meterOf(h) ? Math.min(0.95, (H.meters[L.meterOf(h)].days.get(d)?.n ?? 0) / H.meters[L.meterOf(h)].goal) : 0 }));
    return `<header class="top tall">${sky(planets, due.length ? { big: `${done}/${due.length}`, small: "geschafft", act: "universe" } : { big: String(x.getDate()), act: "universe" }, 36, L.body(F.get(L.PATHS.body)).days.get(d)?.strain ?? null)}<div class="bar">${syncLine()}<span class="grow"></span><button class="ib" data-act="settings" aria-label="Einstellungen">${icon(I.gear)}</button>${addBtn("add", "Neu")}</div>
      <h1>${L.DAYS[x.getDay()]}</h1><p>${x.getDate()}. ${L.MONTHS[x.getMonth()]}</p>
      <p class="next">${over ? `Morgen, ${L.DAYS[t1.getDay()]}` : "Als Nächstes, Heute"}${first?.time ? ` ${first.time}` : ""}<b>${first ? esc(first.title) : "Nichts geplant"}</b></p></header>
      <main>${timerCard()}${bedCard(d, now)}<div class="stack">${meters.map(([k, m]) => meterCard(k, m, d)).join("")}</div>${bodyCard(d)}${routineCard(d, now)}
      <h2>Gewohnheiten</h2>${card(due.filter((h) => !L.meterOf(h)).map((h) => habitRow(h, log, d, habitColor(h, list))).join(""), "Für heute ist keine Gewohnheit geplant.")}
      ${over ? `<h2>Morgen</h2>${card(tomorrow.html, "Morgen ist nichts geplant.")}${day.html ? `<h2>Heute</h2>${card(day.html)}` : ""}` : `<h2>Heute</h2>${card(day.html)}${tomorrow.html ? `<h2>Morgen</h2>${card(tomorrow.html)}` : ""}`}
      <h2>To-dos <button data-act="tab" data-tab="todos">Alle ${all.length}</button></h2>${card(show.map(todoRow).join(""), "Alles erledigt.")}
      <h2>Heute gemacht ${did.length ? `<button data-act="did">Ganze Woche</button>` : ""}</h2>${card(doneRows(doneTopics(did.filter((x) => x.date === d))), "-")}</main>`;
  },

  kalender() {
    const [y, m] = ui.month.split("-").map(Number), first = `${ui.month}-01`;
    const start = L.addDays(first, -((L.dow(first) + 6) % 7)), end = L.addDays(start, 41), by = new Map(), hw = L.homeworkDays(F);
    for (const e of L.events(F, start, end)) by.set(e.date, [...(by.get(e.date) ?? []), e]);
    let grid = [1, 2, 3, 4, 5, 6, 0].map((d) => `<span>${L.DOW[d]}</span>`).join("");
    for (let i = 0, d = start; i < 42; i++, d = L.addDays(d, 1)) {
      if (i === 35 && d.slice(0, 7) !== ui.month) break;
      const ev = by.get(d) ?? [], dots = [...new Set([...(ev.some(L.isTest) ? [TESTDOT] : []), ...(hw.has(d) ? [HADOT[hw.get(d)]] : []), ...ev.filter((e) => !L.isTest(e)).map((e) => color(e.area))])].slice(0, 3);
      grid += `<button data-act="day" data-date="${d}" class="${d.slice(0, 7) !== ui.month ? "off" : ""} ${d === today() ? "today" : ""} ${d === ui.day ? "sel" : ""}" aria-label="${esc(relDay(d))}, ${plural(ev.length, "Termin", "Termine")}${ev.some(L.isTest) ? ", Test" : ""}${hw.has(d) ? (hw.get(d) === "offen" ? ", Hausaufgaben offen" : ", Hausaufgaben gemacht") : ""}"><b>${Number(d.slice(8))}</b><i>${dots.map((a) => `<u style="${a}"></u>`).join("")}</i></button>`;
    }
    const { html } = dayRows(ui.day), hol = L.lessons(F, ui.day).holiday, sel = L.parseIso(ui.day);
    const nav = `<button class="ib" data-act="month" data-n="-1" aria-label="Voriger Monat">${icon(I.left)}</button><button class="ib" data-act="month" data-n="1" aria-label="Nächster Monat">${icon(I.right)}</button>${addBtn("add-event", "Neuer Termin")}`;
    return head(L.MONTHS[m - 1], String(y), nav) + `<main><div class="card cal" data-key="${ui.month}">${grid}</div>
      <h2>${L.DAYS[sel.getDay()]}, ${sel.getDate()}. ${L.MONTHS[sel.getMonth()]}${ui.day !== today() ? `<button data-act="today">Heute</button>` : ""}</h2>
      ${hol ? `<p class="note">Schulferien: ${esc(hol)}</p>` : ""}${card(html, "Nichts geplant.")}</main>`;
  },

  todos() {
    const all = L.todos(F), d = today(), mine = all.filter((t) => t.kind === "todo"), ha = all.filter((t) => t.kind === "ha");
    const groups = (l) => [["Überfällig", l.filter((t) => t.due && t.due < d)], ["Heute", l.filter((t) => t.due === d)], ["Mit Datum", l.filter((t) => t.due > d)], ["Ohne Datum", l.filter((t) => !t.due)]].filter((x) => x[1].length);
    const part = (title, l, empty) => { const g = groups(l); return `<h2>${title} <small>${l.length || ""}</small></h2>${g.length > 1 ? g.map(([t, x]) => `<p class="gl ${t === "Überfällig" ? "late" : ""}">${t}</p>${card(x.map(todoRow).join(""))}`).join("") : card(l.map(todoRow).join(""), empty)}`; };
    return head("To-dos", all.length ? `${all.length} offen` : "Alles erledigt", addBtn("add-todo", "Neues To-do")) + `<main>${routineCard(d, new Date().toTimeString().slice(0, 5), true)}${part("Meine To-dos", mine, "Nichts offen. Mit dem Plus oben legst du eines an.")}${part("Hausaufgaben", ha, "Keine Hausaufgaben offen.")}</main>`;
  },

  gewohnheiten() {
    const H = L.habits(F.get(L.PATHS.habits)), { list, log } = H, d = today(), days = Array.from({ length: 7 }, (_, i) => L.addDays(d, i - 6));
    const from = [...H.first.values()].sort()[0] ?? d, o = overview();
    let due = 0, ok = 0;
    for (const h of list) for (const x of days) if (x >= from && x <= L.tickDay(h, d) && h.days.includes(L.dow(x))) { due++; if (log.get(x)?.has(h.name)) ok++; }
    return head("Gewohnheiten", list.length ? `${ok} von ${due} in den letzten 7 Tagen` : "Noch keine angelegt", addBtn("add-habit", "Neue Gewohnheit")) + `<main><div class="gw">${watchWeek(days, d)}${Object.entries(H.meters).filter(([, m]) => m.habit).map(([k, m]) => meterWeek(k, m, days, d)).join("")}</div>${list.map((h) => {
      const k = L.meterOf(h);
      if (k && H.meters[k].habit === h) return "";
      const n = L.streak(h, log, d);
      return `<section class="card habit" style="--h:${habitColor(h, list)}"><header><div><b>${esc(h.name)}</b><small>${n > 1 ? `Serie: ${n} Tage` : h.days.length === 7 ? "Jeden Tag" : [1, 2, 3, 4, 5, 6, 0].filter((x) => h.days.includes(x)).map((x) => L.DOW[x]).join(", ")}</small></div><button class="ib" data-act="edit-habit" data-name="${esc(h.name)}" aria-label="${esc(h.name)} ändern">${icon(I.dots)}</button></header>
      <div class="week">${days.map((x) => `<button data-act="habit" data-date="${x}" data-name="${esc(h.name)}" aria-pressed="${!!log.get(x)?.has(h.name)}" class="${h.days.includes(L.dow(x)) && x <= L.tickDay(h, d) ? "" : "rest"} ${x === L.tickDay(h, d) ? "now" : ""}" ${x > L.tickDay(h, d) ? "disabled" : ""} aria-label="${esc(h.name)}, ${esc(relDay(x))}">${L.DOW[L.dow(x)]}<i>${icon(I.check, 18, 3)}</i></button>`).join("")}</div></section>`;
    }).join("") || `<p class="empty">Leg mit dem Plus deine erste Gewohnheit an.</p>`}<button class="uni-card" data-act="universe"><span><b>Dein Universum</b><small>${plural(starList().filter((s) => !s.open).length, "Stern", "Sterne")} gesammelt</small></span><i></i>${icon(I.right, 22)}</button>${list.length ? `<h2>Überblick</h2>${period(o)}${habitChart(o)}` : ""}</main>`;
  },

  koerper() {
    const o = overview(), O = o.body, V = o.bodyBefore, was = WAS[o.kind], pace = (now, old, f) => `${was}: ${old ? f(old) : "–"}`;
    const tile = (cls, big, name, sub) => `<button class="tile ${cls}" data-act="body"><small>${name}</small><b>${big}</b><span>${esc(sub)}</span></button>`;
    const mean = (k, big, name) => { const x = o.meters[k]; return `<div class="tile"><small>${name}</small><b>${x.days ? big(x.n) : "–"}</b><span>${pace(x.n, o.metersBefore[k].n, (n) => amount(k, k === "drink" ? Math.round(n / 100) * 100 : Math.round(n)))}</span></div>`; };
    if (o.kind === "tag") return bodyDay(o, tile);
    const watch = o.hasBody ? `<div class="tiles">${tile("t5", O.nights ? bigTime(O.sleep) : "–", "Schlaf pro Nacht", O.nights ? pace(O.sleep, V.sleep, L.duration) : "keine Nacht gemessen")}${tile("t6", O.days ? thousands(O.steps) : "–", "Schritte pro Tag", O.days ? pace(O.steps, V.steps, thousands) : "noch kein ganzer Tag")}${tile("t1", O.nights ? `${O.good}<em> von ${O.nights}</em>` : "–", "Gute Nächte", O.nights ? `ab ${o.sleepGoal} Stunden Schlaf` : "keine Nacht gemessen")}</div>`
      : `<div class="card"><p class="empty">Schlaf und Schritte erscheinen hier, sobald deine WHOOP verbunden ist.</p></div>`;
    const four = tile("", O.days ? thousands(O.steps) : "–", "Schritte pro Tag", O.days ? pace(O.steps, V.steps, thousands) : "noch kein ganzer Tag") + tile("", O.kcalDays ? `${thousands(O.kcal)}<em> kcal</em>` : "–", "Kalorien pro Tag", O.kcalDays ? pace(O.kcal, V.kcal, thousands) : "noch kein ganzer Tag");
    return head("Körper", "Schlaf, Schritte und Sport", addBtn("add-act", "Neue Aktivität")) + `<main>${period(o)}${watch}<h2>Meine Werte</h2><div class="tiles">${four}${mean("drink", (n) => `${n2(n / 1000, 1)}<em> l</em>`, "Trinken pro Tag")}${mean("protein", (n) => `${Math.round(n)}<em> g</em>`, "Protein pro Tag")}</div>${actCard(o)}</main>`;
  },

  geld: () => Geld.page(F, syncLine()),
};

function setupPage() {
  const link = "https://github.com/settings/personal-access-tokens/new?name=Manuel-App&description=Zugriff+der+App+Manuel+auf+dem+Handy&expires_in=366&contents=write";
  return `<header class="top tall">${sky(PLANETS.slice(0, 3).map((c) => ({ c, p: 1 })), { big: "M" })}<h1 style="margin-top:44px;font-size:30px">Willkommen</h1><p>Einmal verbinden, dann siehst du alles aus deinem Manuverse.</p></header>
    <main>${navigator.standalone === false ? `<div class="card" style="padding:14px 16px"><b>Zuerst auf den Home-Bildschirm</b><p>Tipp in Safari auf «Teilen», dann auf «Zum Home-Bildschirm». Öffne die App von dort und mach erst dann hier weiter.</p></div>` : ""}<ol><li>Öffne <a href="${link}" target="_blank" rel="noopener">GitHub: neuer Schlüssel</a> und melde dich an.</li><li>Wähl bei «Repository access» <b>Only select repositories</b> und dort nur <b>manuverse</b>.</li><li>Tipp unten auf <b>Generate token</b> und kopier den Schlüssel.</li><li>Füg ihn hier ein.</li></ol>
    <form id="setup"><label>Schlüssel<input name="token" type="password" autocomplete="off" placeholder="github_pat_…"></label><div class="err" hidden></div><button class="go">Verbinden</button></form>
    <p class="note">Der Schlüssel bleibt nur auf diesem Gerät. Schick ihn niemandem, auch nicht Claude.</p></main>`;
}

let shown = { tab: "", html: "" };
function render() {
  F = S.files();
  const app = $("#app"), on = S.connected(), tab = on ? ui.tab : "setup";
  if (!on && $("#setup")) return; // Eingaben nicht überschreiben
  const fresh = shown.tab !== tab;
  // Geld zeichnet sich selbst: nur neu, wenn sich Notiz oder Tag geändert haben
  const key = tab === "geld" ? today() + F.get(L.PATHS.money) : "";
  if (key && !fresh && key === shown.html) $(".gd .sync").outerHTML = syncLine();
  else {
    const html = on ? pages[tab]() : setupPage();
    if (fresh || key) app.innerHTML = html;
    else if (html !== shown.html) { const neu = document.createElement("div"); neu.innerHTML = html; M.morphKids(app, neu); }
    if (key) Geld.mount(app, fresh);
    if (fresh) enter(app, shown.tab, tab);
    shown = { tab, html: key || html };
  }
  tabs(on);
}
const order = (t) => TABS.findIndex(([k]) => k === t);
const slide = (n) => document.documentElement.style.setProperty("--dir", n < 0 ? -1 : 1);
/** Seite gleitet aus der Richtung herein, in der sie in der Leiste liegt */
let enterT = 0;
function enter(app, from, to) {
  slide(order(to) - order(from));
  app.classList.remove("enter"); app.offsetWidth; app.classList.add("enter");
  clearTimeout(enterT); enterT = setTimeout(() => app.classList.remove("enter"), 1300);
  for (const el of app.querySelectorAll("[data-roll]")) M.roll(el);
}
/** Diagramme nochmals wachsen lassen */
function again() { const app = $("#app"); app.classList.remove("again"); app.offsetWidth; app.classList.add("again"); setTimeout(() => app.classList.remove("again"), 900); }
function tabs(on) {
  const nav = $("#tabs"); nav.hidden = !on;
  if (!on) return;
  if (!nav.children.length) nav.innerHTML = `<i class="pill"></i>${TABS.map(([k, t]) => `<button data-act="tab" data-tab="${k}">${icon(I[k])}${t}</button>`).join("")}`;
  for (const b of nav.querySelectorAll("button")) {
    if (b.dataset.tab !== ui.tab) { b.removeAttribute("aria-current"); continue; }
    b.setAttribute("aria-current", "page");
    Object.assign($(".pill", nav).style, { width: `${b.offsetWidth}px`, transform: `translateX(${b.offsetLeft}px)` });
  }
}
new ResizeObserver(() => tabs(S.connected())).observe($("#tabs"));

// ---------- Blätter ----------
const sheet = $("#sheet");
let ctx = {};
function open(title, html, data = {}) {
  ctx = data;
  sheet.innerHTML = `<div class="sh"><i class="grab"></i><div class="bar"><h2>${esc(title)}</h2><button class="ib" data-act="close" aria-label="Schliessen">${icon(I.close)}</button></div>${html}</div>`;
  leaving?.cancel(); leaving = null;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
let leaving = null;
function close() {
  if (!sheet.open || leaving) return;
  if (M.calm()) return sheet.close();
  const a = (leaving = sheet.animate([{}, { transform: "translateY(100%)" }], { duration: 230, easing: "cubic-bezier(.5,0,.9,.6)", fill: "forwards" }));
  sheet.classList.add("bye");
  a.onfinish = () => { leaving = null; sheet.close(); a.cancel(); sheet.classList.remove("bye"); sheet.style.transform = ""; };
  a.oncancel = () => { sheet.classList.remove("bye"); sheet.style.transform = ""; };
}
sheet.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
// Am Kopf nach unten ziehen schliesst das Blatt
{
  let y0 = null, d = 0, t0 = 0;
  sheet.addEventListener("pointerdown", (e) => { if (e.target.closest("button") || !e.target.closest(".sh>.bar,.grab")) return; y0 = e.clientY; d = 0; t0 = e.timeStamp; sheet.setPointerCapture(e.pointerId); });
  sheet.addEventListener("pointermove", (e) => { if (y0 === null) return; d = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${d}px)`; });
  const up = (e) => {
    if (y0 === null) return; y0 = null;
    if (d > 110 || (d > 24 && d / (e.timeStamp - t0) > 0.6)) return close();
    if (d && !M.calm()) sheet.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 320, easing: M.SPRING });
    sheet.style.transform = "";
  };
  sheet.addEventListener("pointerup", up); sheet.addEventListener("pointercancel", up);
}
const chips = (name, list, val) => `<div class="chips" data-chips="${name}">${list.map(([k, t]) => `<button type="button" data-act="chip" data-v="${esc(k)}" aria-pressed="${k === val}">${esc(t)}</button>`).join("")}</div>`;
const chipVal = (name) => $(`[data-chips="${name}"] [aria-pressed=true]`, sheet)?.dataset.v ?? "";

function eventSheet(e) {
  const edit = !!e?.path;
  open(edit ? "Termin" : "Neuer Termin", `<form data-form="event"><label>Was<input name="title" required maxlength="80" autocomplete="off" value="${esc(e?.title ?? "")}" placeholder="Zum Beispiel Zahnarzt"></label>
    <div class="two"><label>Datum<input name="date" type="date" required value="${e?.date ?? ui.day}"></label><label>Zeit<input name="time" type="time" value="${e?.time ?? ""}"></label></div>
    ${edit ? "" : `<label>Bereich</label>${chips("folder", FOLDERS, "Termine")}`}<button class="go">${edit ? "Speichern" : "Eintragen"}</button>${edit ? `<button type="button" class="del" data-act="del-event">Termin löschen</button>` : ""}</form>
    ${edit && e.body ? `<div class="body">${esc(e.body)}</div>` : ""}`, { event: e });
}
const noteBody = (text) => text.replace(/^---[\s\S]*?\n---\n?/, "").split("\n").filter((l) => !/^# |^\s*- \[|^Gehört |^_Erstellt/.test(l)).map((l) => L.plain(l.replace(/^#+ /, "").replace(/^\s*[-*] /, "• "))).join("\n").replace(/\n{2,}/g, "\n").trim();

/** Aktivität eintragen oder ändern */
function actSheet(a) {
  const used = L.activities(F.get(L.PATHS.acts)).map((x) => x.name), kinds = [...new Set(["Gym", "Fussball", "Joggen", "Velo", ...(a ? [a.name] : []), ...used])].slice(0, 10), name = a?.name ?? "Gym", preset = [45, 60, 75, 90, 120];
  open(a ? "Aktivität ändern" : "Neue Aktivität", `<form data-form="act"><label>Was</label>${chips("act", [...kinds.map((k) => [k, k]), ["", "Anderes"]], name)}<label id="other" hidden>Name<input name="other" maxlength="30" autocomplete="off" placeholder="Zum Beispiel Tennis"></label>
    <label>Wie lange</label>${chips("min", preset.map((m) => [String(m), L.duration(m)]), a ? String(a.min) : "90")}<label>Andere Dauer in Minuten<input name="own" inputmode="numeric" autocomplete="off" placeholder="Darf leer sein" value="${a && !preset.includes(a.min) ? a.min : ""}"></label>
    <label id="km" ${L.kindOf(name) === "Joggen" ? "" : "hidden"}>Kilometer<input name="km" inputmode="decimal" autocomplete="off" placeholder="Darf leer sein" value="${a?.km || ""}"></label>
    <label>Datum<input name="date" type="date" required max="${today()}" value="${a?.date ?? today()}"></label><div class="err" hidden></div><button class="go">${a ? "Speichern" : "Eintragen"}</button>${a ? `<button type="button" class="del" data-act="del-act">Aktivität löschen</button>` : ""}</form>`, { activity: a });
}
/** Zähler eines Tages: Liste und Neues dazu */
function meterSheet(k, date) {
  const m = METERS[k], { days } = L.habits(F.get(L.PATHS.habits)).meters[k], x = days.get(date) ?? { n: 0, items: [] };
  const used = [...new Set([...days.values()].flatMap((v) => v.items.map((i) => i[0])))], kinds = [...new Set([...m.kinds, ...used])].slice(0, 12);
  open(relDay(date), `<div class="${m.cls}"><div class="big"><b class="wet">${m.big(x.n)}</b><span>${m.unit}</span></div><div>${x.items.map(([n, v]) => `<div class="row"><i class="dot" style="--c:${m.c}"></i><span class="t"><b>${esc(n)}</b></span><span class="v">${amount(k, v)}</span><button class="ib rm" data-act="minus" data-k="${k}" data-date="${date}" data-name="${esc(n)}" data-n="${v}" aria-label="${esc(n)} entfernen">${icon(I.close, 18)}</button></div>`).join("")}</div>
    <h2>Dazu</h2><form data-form="meter">${chips("kind", [...kinds.map((n) => [n, n]), ["", "Anderes"]], m.std)}<label id="other" hidden>Was<input name="other" maxlength="30" autocomplete="off"></label>
    <label>Wie viel</label>${chips("size", m.sizes.map((n) => [String(n), amount(k, n)]), String(m.size))}
    <label>${m.own}<input name="own" inputmode="decimal" autocomplete="off" placeholder="Darf leer sein"></label><div class="err" hidden></div><button class="go">Eintragen</button></form></div>`, { date, k });
}
/** To-do oder Hausaufgabe eintragen, anschauen und ändern */
function todoSheet(t, art = "todo") {
  const ha = (t?.kind ?? art) === "ha", list = L.subjects(F), text = t ? (t.subject ? t.src.slice(t.src.indexOf(":") + 1).trim() : t.src) : "";
  const known = list.find((x) => x.toLowerCase() === t?.subject.toLowerCase()) ?? t?.subject ?? "", all = known && !list.includes(known) ? [known, ...list] : list;
  open(t ? (ha ? L.cap(t.subject || "Hausaufgabe") : "To-do") : "Neu", `${t?.parts.length ? `<p class="tt">${esc(t.title)}</p><ul class="parts">${t.parts.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><h2>Ändern</h2>` : ""}<form data-form="todo">${t ? "" : chips("art", [["todo", "To-do"], ["ha", "Hausaufgabe"]], art)}
    <div id="fach" ${ha ? "" : "hidden"}><label>Fach</label>${chips("subject", [...all.map((x) => [x, x]), ["", "Anderes"]], known || (t ? "" : all[0] ?? ""))}<label id="other" ${known || (!t && all.length) ? "hidden" : ""}>Name vom Fach<input name="other" maxlength="30" autocomplete="off"></label></div>
    <label>Was<textarea name="text" required maxlength="600" rows="${text.length > 80 ? 5 : 2}" placeholder="${ha ? "Zum Beispiel Arbeitsheft S. 12" : "Zum Beispiel Schuhe putzen"}">${esc(text)}</textarea></label><label>Bis wann<input name="due" type="date" value="${t?.due ?? ""}"></label>
    <div class="err" hidden></div><button class="go">${t ? "Speichern" : "Eintragen"}</button>${t ? `<button type="button" class="del" data-act="del-todo">Löschen</button>` : ""}</form>`, { todo: t });
}
function habitSheet(h) {
  const days = h?.days ?? [0, 1, 2, 3, 4, 5, 6], k = h ? L.meterOf(h) : "";
  open(h ? "Gewohnheit ändern" : "Neue Gewohnheit", `<form data-form="habit"><label>Name<input name="name" required maxlength="40" autocomplete="off" value="${esc(h?.name ?? "")}" placeholder="Zum Beispiel 10 Seiten lesen"></label><label>Hinweis<input name="hint" maxlength="80" autocomplete="off" value="${esc(h?.hint ?? "")}" placeholder="Darf leer sein"></label>
    ${k ? `<label>${METERS[k].goal}<input name="goal" inputmode="decimal" required autocomplete="off" value="${L.habits(F.get(L.PATHS.habits)).meters[k].goal / L.METERS[k].scale}"></label>` : ""}
    <label>An welchen Tagen</label><div class="chips days">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button type="button" data-act="toggle" data-v="${d}" aria-pressed="${days.includes(d)}">${L.DOW[d]}</button>`).join("")}</div><div class="err" hidden></div>
    <button class="go">${h ? "Speichern" : "Anlegen"}</button>${h ? `<button type="button" class="del" data-act="del-habit">Gewohnheit entfernen</button>` : ""}</form>`, { habit: h });
}
const RHYTHM = [["1-0", "Jeden Tag"], ["1-1", "Jeden zweiten Tag"], ["2-1", "2 Tage, 1 Pause"], ["3-1", "3 Tage, 1 Pause"]];
function routineSheet(r) {
  const v = r ? `${r.on}-${r.off}` : "1-0", list = RHYTHM.some(([k]) => k === v) ? RHYTHM : [...RHYTHM, [v, `${r.on} Tage, ${r.off} Pause`]];
  open(r ? "Routine ändern" : "Neue Routine", `<form data-form="routine"><label>Was<input name="name" required maxlength="40" autocomplete="off" value="${esc(r?.name ?? "")}" placeholder="Zum Beispiel Gesicht waschen"></label><label>Wann</label>${chips("slot", L.SLOTS.map((s) => [s, s]), r?.slot ?? "Morgen")}<label>Erscheint ab<input name="time" type="time" required value="${r?.time ?? L.SLOT_FROM.Morgen}"></label>
    <label>Wie oft</label>${chips("rhythm", list, v)}<label id="from" ${r?.off ? "" : "hidden"}>Tag 1 ist am<input name="from" type="date" value="${r?.off ? r.from : today()}"></label>
    <label>Hinweis<input name="hint" maxlength="120" autocomplete="off" value="${esc(r?.hint ?? "")}" placeholder="Darf leer sein"></label>${r?.hasTimer ? `<label>Timer nach dem Abhaken, in Minuten<input name="timer" inputmode="numeric" autocomplete="off" value="${r.timer || ""}" placeholder="Leer heisst kein Timer"></label>` : ""}<div class="err" hidden></div><button class="go">${r ? "Speichern" : "Anlegen"}</button>${r ? `<button type="button" class="up" data-act="up-routine">Eins nach oben</button><button type="button" class="del" data-act="del-routine">Aus der Routine entfernen</button>` : ""}</form>`, { routine: r });
}
function settingsSheet() {
  const i = S.info(), s = S.status;
  open("Einstellungen", `${s.msg ? `<p class="err">${esc(s.msg)}</p>` : ""}<div class="row" style="border:0"><span class="t"><b>Verbunden mit</b><small>${esc(i.repo)}</small></span></div>
    <div class="row"><span class="t"><b>Letzter Abgleich</b><small>${i.last ? new Date(i.last).toLocaleString("de-CH") : "noch nie"}${i.pending ? ` · ${plural(i.pending, "Änderung wartet", "Änderungen warten")}` : ""}</small></span></div>
    <button class="go" data-act="sync">Jetzt abgleichen</button>
    <form data-form="renew"><label>Neuer Schlüssel (nur wenn der alte abgelaufen ist)<input name="token" type="password" autocomplete="off" placeholder="github_pat_…"></label><div class="err" hidden></div><button class="go" style="background:var(--soft);color:var(--ink);margin-top:10px">Schlüssel ersetzen</button></form>
    <button class="del" data-act="disconnect">Verbindung trennen</button>`);
}

let toastT = 0, undoFn = null;
function toast(msg, undo) {
  const t = $("#toast");
  undoFn = undo ?? null;
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button data-act="undo">Rückgängig</button>` : ""}`;
  t.classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("on"), undo ? 5000 : 2600);
}
const err = (form, msg) => { const e = $(".err", form); e.textContent = msg; e.hidden = !msg; };
const num = (s) => Number(String(s).trim().replace(",", "."));
/** Zweites Antippen bestätigt das Löschen */
function sure(btn, text) {
  if (btn.dataset.sure) return true;
  btn.dataset.sure = "1"; btn.textContent = text;
  setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = "Löschen abgebrochen, nochmals tippen"; } }, 4000);
  return false;
}

// ---------- Aktionen ----------
const acts = {
  tab: (d, btn) => {
    if (ui.tab === d.tab) return scrollTo({ top: 0, behavior: M.calm() ? "auto" : "smooth" });
    M.buzz(); ui.tab = d.tab; render(); scrollTo(0, 0);
    if (btn.closest("#tabs")) M.pop($("svg", btn), 1.18);
  },
  universe: () => {
    const l = starList(), first = l[0]?.date ?? today(), day = (x) => Math.round((L.parseIso(x) - L.parseIso(first)) / 864e5), r = ($(".sun") ?? $("#tabs")).getBoundingClientRect();
    M.buzz(); openUniverse($("#uni"), { stars: l.map((s) => ({ ...s, day: day(s.date) })), days: day(today()) + 1, when: (x) => relDay(x).toLowerCase().replace(/^(?!heute|gestern)./, (c) => c.toUpperCase()), from: { x: r.left + r.width / 2, y: r.top + r.height / 2 } });
  },
  sync: () => { if (sheet.open) close(); S.sync(); },
  settings: settingsSheet,
  close,
  undo: () => { undoFn?.(); $("#toast").classList.remove("on"); },
  add: () => open("Neu", `<div><button class="row" style="border:0" data-act="add-event"><i class="dot" style="${color("Termine")}"></i><span class="t"><b>Termin</b></span></button><button class="row" data-act="add-todo"><i class="dot" style="${color("Projekte")}"></i><span class="t"><b>To-do</b></span></button><button class="row" data-act="add-ha"><i class="dot" style="${color("Schule & Lehre")}"></i><span class="t"><b>Hausaufgabe</b></span></button><button class="row" data-act="add-act"><i class="dot" style="${color("Fitness")}"></i><span class="t"><b>Sport</b></span></button><button class="row" data-act="add-habit"><i class="dot" style="${color("Ziele")}"></i><span class="t"><b>Gewohnheit</b></span></button><button class="row" data-act="add-routine"><i class="dot" style="${color("Fitness")}"></i><span class="t"><b>Routine</b></span></button></div>`),
  "add-event": () => { if (ui.tab !== "kalender") ui.day = today(); eventSheet(null); },
  "add-todo": () => todoSheet(null),
  "add-ha": () => todoSheet(null, "ha"),
  card: (d) => {
    const at = () => new Map([...document.querySelectorAll(".gw>*")].map((e) => [e.dataset.key, e.getBoundingClientRect()])), before = at(), key = `card-${d.k}`;
    shutCards[shutCards.has(d.k) ? "delete" : "add"](d.k);
    try { localStorage.setItem("mn-shut", JSON.stringify([...shutCards])); } catch { /* Speicher voll: gilt nur bis zum Schliessen */ }
    M.buzz(); render();
    if (M.calm()) return;
    const after = at();
    for (const e of document.querySelectorAll(".gw>*")) {
      const a = before.get(e.dataset.key), b = after.get(e.dataset.key);
      if (e.dataset.key === key) e.animate([{ opacity: 0, scale: shutCards.has(d.k) ? 1.12 : 0.92 }, { opacity: 1, scale: 1 }], { duration: 360, easing: M.EASE });
      else if (a && (a.x !== b.x || a.y !== b.y)) e.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` }, { transform: "none" }], { duration: 420, easing: M.EASE });
    }
  },
  fold: (d, btn) => { const on = !ui.open.has(d.k); ui.open[on ? "add" : "delete"](d.k); btn.setAttribute("aria-expanded", on); M.buzz(); },
  lesson: (d) => {
    const x = L.due(F, d.date, d.title), part = (t, h) => (h ? `<h3 class="gl">${t}</h3><div>${h}</div>` : "");
    open(d.title, `<p class="note">${esc(relDay(d.date))}</p>${part("Test", x.tests.map((e) => eventRow(e)).join(""))}${part("Hausaufgaben", x.open.map(haRow).join(""))}${part("Schon gemacht", x.done.map((t) => `<div class="row"><span class="t">${esc(t.title)}</span></div>`).join(""))}`);
  },
  pick: (d) => { ui.pick = ui.pick === d.d ? null : d.d; M.buzz(); render(); },
  "edit-todo": (d) => { const t = L.todos(F).find((x) => x.path === d.path && x.raw === d.raw); if (t) todoSheet(t); },
  "del-todo": (d, btn) => { if (!sure(btn, "Wirklich löschen? Nochmals tippen")) return; S.push({ type: "line", path: ctx.todo.path, raw: ctx.todo.raw, neu: null, label: "To-do gelöscht" }); close(); toast("Gelöscht"); },
  "add-habit": () => habitSheet(null),
  "timer-stop": () => { timerSet(null); M.buzz(); render(); },
  "add-routine": () => routineSheet(null),
  alarm: () => {
    const date = L.addDays(today(), 1), a = L.alarm(F, date);
    open("Wecker", `<form data-form="alarm"><label>Morgen, ${L.DAYS[L.dow(date)]}<input name="time" type="time" value="${a.time}"></label><p class="note">Leer heisst: morgen kein Wecker.</p><label>An Schultagen meistens<input name="school" type="time" required value="${a.school || "07:00"}"></label><p class="note">Stell den Wecker trotzdem auf dem Handy. Die App rechnet damit nur aus, wann du ins Bett musst.</p><div class="err" hidden></div><button class="go">Speichern</button></form>`, { alarm: { date, ...a } });
  },
  routines: () => { // alle zum Ändern, auch was gerade nicht dran ist
    const { list } = L.routines(F.get(L.PATHS.routines)), often = (r) => (!r.off ? "jeden Tag" : `${plural(r.on, "Tag", "Tage")}, dann ${plural(r.off, "Tag", "Tage")} Pause`);
    open("Routinen", `${L.SLOTS.map((s) => { const l = list.filter((r) => r.slot === s); return l.length ? `<h3 class="gl">${s}</h3><div>${l.map((r) => `<button class="row" data-act="edit-routine" data-key="${esc(L.routineKey(r))}"><span class="t"><b>${esc(r.name)}</b><small>ab ${r.time}, ${often(r)}</small></span>${icon(I.right, 18, 2.4)}</button>`).join("")}</div>` : ""; }).join("") || `<p class="empty">Noch nichts angelegt.</p>`}<h3 class="gl">Wecker</h3><button class="row" data-act="alarm"><span class="t"><b>An Schultagen meistens</b><small>${L.alarm(F, today()).school || "nicht eingetragen"}</small></span>${icon(I.right, 18, 2.4)}</button><button class="go" data-act="add-routine">Neue Routine</button>`);
  },
  "edit-routine": (d) => { const r = L.routines(F.get(L.PATHS.routines)).list.find((x) => L.routineKey(x) === d.key); if (r) routineSheet(r); },
  "up-routine": () => { S.push({ type: "routine.save", path: L.PATHS.routines, old: L.routineKey(ctx.routine), up: true, label: "Routine geändert" }); close(); },
  "del-routine": (d, btn) => { if (!sure(btn, "Wirklich entfernen? Der Verlauf bleibt")) return; S.push({ type: "routine.save", path: L.PATHS.routines, old: L.routineKey(ctx.routine), routine: null, label: "Routine geändert" }); close(); toast("Entfernt"); },
  routine: (d, btn) => {
    const on = !L.routines(F.get(L.PATHS.routines)).log.get(today())?.has(d.key), r = $("i", btn).getBoundingClientRect();
    const op = { type: "routine", path: L.PATHS.routines, date: today(), name: d.key, label: "Routine abgehakt" };
    const { list } = L.routines(F.get(L.PATHS.routines)), me = list.find((x) => L.routineKey(x) === d.key), old = timerGet();
    // Abhaken startet den Timer, Häkchen weg oder den nächsten Schritt abhaken beendet ihn
    if (on && me?.timer) { timerSet({ key: d.key, name: me.name, min: me.timer, end: Date.now() + me.timer * 6e4 }); toast(`Timer läuft, ${me.timer} min`); if (ui.tab === "heute") scrollTo({ top: 0, behavior: M.calm() ? "auto" : "smooth" }); }
    else if (old && (old.key === d.key || (on && !timerLeft(old)))) timerSet(null);
    S.push({ ...op, on });
    if (on && !btn.isConnected) toast("Erledigt", () => S.push({ ...op, on: false })); // nach 10 Uhr verschwindet Abgehaktes vom Morgen gleich
    M.buzz(); if (on) { M.pop($("i", btn)); M.burst(r.left + r.width / 2, r.top + r.height / 2, "#6aa8ff"); }
  },
  day: (d) => { ui.day = d.date; if (d.date.slice(0, 7) !== ui.month) ui.month = d.date.slice(0, 7); render(); },
  today: () => { ui.day = today(); ui.month = ui.day.slice(0, 7); render(); },
  month: (d) => month(Number(d.n)),
  habit: (d, btn) => {
    const on = !L.habits(F.get(L.PATHS.habits)).log.get(d.date)?.has(d.name), r = $("i", btn).getBoundingClientRect(), c = getComputedStyle(btn).getPropertyValue("--h") || "#6aa8ff";
    S.push({ type: "habit", path: L.PATHS.habits, date: d.date, name: d.name, on, label: "Gewohnheiten abgehakt" });
    M.buzz(); if (!on) return;
    M.pop($("i", btn)); star(r, c, d.date);
  },
  todo: (d, btn) => {
    if (btn.closest("#sheet")) { // im Fenster bleibt die Zeile stehen, nochmals tippen nimmt das Häkchen weg
      const on = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", on); M.buzz(); if (on) M.pop($("i", btn));
      return S.push({ type: "todo", path: d.path, raw: d.raw, on, label: on ? "To-do erledigt" : "To-do wieder offen" });
    }
    if (btn.getAttribute("aria-pressed") === "true") return;
    btn.setAttribute("aria-pressed", "true");
    const op = { type: "todo", path: d.path, raw: d.raw, label: "To-do erledigt" }, row = btn.closest(".fold") ?? btn.closest(".row"), r = $("i", btn).getBoundingClientRect();
    const save = () => { S.push({ ...op, on: true }); toast("Erledigt", () => S.push({ ...op, on: false, label: "To-do wieder offen" })); };
    M.buzz(); if (M.calm()) return save();
    M.pop($("i", btn)); M.burst(r.left + r.width / 2, r.top + r.height / 2, "#6aa8ff");
    row.style.overflow = "hidden";
    row.animate([{ height: `${row.offsetHeight}px`, opacity: 1 }, { height: `${row.offsetHeight}px`, opacity: 0, transform: "translateX(24px)", offset: 0.5 }, { height: 0, minHeight: 0, paddingBlock: 0, opacity: 0, transform: "translateX(24px)" }], { duration: 380, delay: 260, easing: "ease-in-out" }).finished.then(() => { row.style.overflow = ""; save(); }, save);
  },
  event: (d) => {
    const text = F.get(d.path) ?? "";
    if (d.kind === "termin") { const e = L.events(new Map([[d.path, text]]), d.date, d.date).find((x) => x.kind === "termin"); if (e) eventSheet({ ...e, body: noteBody(text) }); return; }
    open(d.title, `<p class="note">${d.kind === "woche" ? "Jede Woche gleich" : "Geburtstag"}, aus der Notiz «${esc(d.path.replace(/^.*\//, "").replace(/\.md$/, ""))}». Zum Ändern oder Pausieren schreibst du es einfach Claude.</p><div class="body">${esc(noteBody(text))}</div>`);
  },
  span: (d) => { const z = zoom(); z.span = d.k; z.back = 0; M.buzz(); render(); again(); },
  back: (d) => { const z = zoom(); slide(-Number(d.n)); z.back = Math.max(0, z.back + Number(d.n)); render(); again(); },
  peek: (d) => toast(d.text),
  "add-act": () => actSheet(null),
  acts: (d) => {
    const l = overview.o.acts.list.filter((a) => a.kind === d.kind), p = overview.o.acts.per.find((x) => x.kind === d.kind);
    open(KIND_NAME[d.kind] ?? d.kind, `<p class="note">${esc(overview.o.label)}${p.n ? `: ${p.n}×, ${L.duration(p.min)}` : ""}</p><div>${l.map((a) => { const t = `<span class="t"><b>${esc(a.name)}</b><small>${esc(relDay(a.date))}${a.time ? `, ${a.time} Uhr` : ""}${a.km ? ` · ${a.km} km` : ""}</small>${a.part ? `<small>zählt zusammen mit ${a.part} Uhr als 1×</small>` : ""}</span><span class="v">${a.min ? L.duration(a.min) : "–"}</span>`; return a.raw ? `<button class="row" data-act="edit-act" data-raw="${esc(a.raw)}">${t}</button>` : `<div class="row">${t}</div>`; }).join("") || `<p class="empty">In dieser Zeit ist nichts eingetragen.</p>`}</div><button class="go" data-act="add-act">Aktivität eintragen</button>`);
  },
  body: () => {
    const B = L.body(F.get(L.PATHS.body)), l = [...B.days].sort().reverse().slice(0, 30);
    open("Schlaf, Schritte, Kalorien", `<p class="note">Kommt von selbst von deiner WHOOP, alle zwei Stunden.</p><div>${l.map(([date, x]) => `<div class="row"><span class="t"><b>${esc(relDay(date))}</b><small>${x.sleep ? `${L.duration(x.sleep)} geschlafen` : "kein Schlaf gemessen"}${x.kcal ? ` · ${thousands(x.kcal)} kcal` : ""}${x.strain ? ` · Belastung ${n2(x.strain, 1)}` : ""}</small></span><span class="v">${x.steps === null ? "–" : `${thousands(x.steps)}<small class="u">${date === today() ? "Schritte bisher" : "Schritte"}</small>`}</span></div>`).join("")}</div>`);
  },
  "edit-act": (d) => { const a = L.activities(F.get(L.PATHS.acts)).find((x) => x.raw === d.raw); if (a) actSheet(a); },
  "del-act": (d, btn) => { if (!sure(btn, "Wirklich löschen? Nochmals tippen")) return; S.push({ type: "line", path: L.PATHS.acts, raw: ctx.activity.raw, neu: null, label: "Aktivität gelöscht" }); close(); toast("Aktivität gelöscht"); },
  did: () => open("Diese Woche gemacht", ((l) => [...new Set(l.map((t) => t.date))].map((d) => [d, l.filter((t) => t.date === d)]))(doneTopics(L.overview(F, "woche", today()).did)).map(([d, l]) => `<h3 class="gl">${esc(relDay(d))}</h3><div>${doneRows(l)}</div>`).join("")),
  plus: (d) => add(d.k, today(), METERS[d.k].std, Number(d.n)),
  meter: (d) => meterSheet(d.k, d.date),
  minus: (d) => { close(); add(d.k, d.date, d.name, -Number(d.n)); },
  "edit-habit": (d) => habitSheet(L.habits(F.get(L.PATHS.habits)).list.find((h) => h.name === d.name)),
  chip: (d, btn) => {
    const g = btn.parentNode.dataset.chips, el = (q) => $(q, sheet);
    for (const b of btn.parentNode.children) b.setAttribute("aria-pressed", b === btn);
    if (["subject", "kind", "act"].includes(g) && el("#other")) el("#other").hidden = !!d.v;
    if (g === "slot") el("[name=time]").value = L.SLOT_FROM[d.v];
    if (g === "rhythm") el("#from").hidden = d.v.endsWith("-0");
    if (g === "act" && el("#km")) el("#km").hidden = L.kindOf(d.v) !== "Joggen";
    if (g === "art") { el("#fach").hidden = d.v !== "ha"; el("textarea").placeholder = d.v === "ha" ? "Zum Beispiel Arbeitsheft S. 12" : "Zum Beispiel Schuhe putzen"; }
    if (["size", "min"].includes(g)) el("[name=own]").value = "";
  },
  toggle: (d, btn) => btn.setAttribute("aria-pressed", btn.getAttribute("aria-pressed") !== "true"),
  "del-event": (d, btn) => { if (!sure(btn, "Wirklich löschen? Nochmals tippen")) return; S.push({ type: "delete", path: ctx.event.path, label: "Termin gelöscht" }); close(); toast("Termin gelöscht"); },
  "del-habit": (d, btn) => { if (!sure(btn, "Wirklich entfernen? Der Verlauf bleibt")) return; S.push({ type: "habit.save", path: L.PATHS.habits, old: ctx.habit.name, habit: null, label: "Gewohnheit entfernt" }); close(); toast("Gewohnheit entfernt"); },
  disconnect: (d, btn) => { if (!sure(btn, S.info().pending ? "Wartende Änderungen gehen verloren. Trotzdem trennen?" : "Wirklich trennen? Nochmals tippen")) return; close(); S.disconnect(); },
};
/** Geschafft: Der Stern fliegt in die Sonne. Ist alles vom Tag geschafft, feiert der Himmel. */
function star(r, c, date) {
  const x = r.left + r.width / 2, y = r.top + r.height / 2, sun = $(".sun"), H = L.habits(F.get(L.PATHS.habits)), due = dueToday(H.list, today());
  M.burst(x, y, c);
  if (!sun || date < L.addDays(today(), -1)) return;
  const all = due.length && due.every((h) => isDone(h, H.log, today())), s = sun.getBoundingClientRect(), tx = s.left + s.width / 2, ty = s.top + s.height / 2;
  M.fly(x, y, tx, ty, c, () => {
    M.pop(sun, all ? 1.35 : 1.14); M.burst(tx, ty, c, all ? 30 : 12, all ? 130 : 60);
    if (!all) return;
    M.buzz(); toast("Alles geschafft für heute");
    due.forEach((h, i) => setTimeout(() => M.burst(tx, ty, habitColor(h, H.list), 18, 90 + i * 30), 160 + i * 150));
  });
}
function add(k, date, name, n) {
  const op = { type: "amount", meter: k, path: L.PATHS.habits, date, name, label: `${L.METERS[k].heading} eingetragen` }, had = () => { const m = L.habits(F.get(L.PATHS.habits)).meters[k]; return (m.days.get(date)?.n ?? 0) >= m.goal; }, before = had();
  S.push({ ...op, n });
  toast(n > 0 ? `${name}, ${amount(k, n)}` : `${name} entfernt`, () => S.push({ ...op, n: -n, label: `${L.METERS[k].heading} geändert` }));
  M.buzz();
  const box = $(`.water [data-k="${k}"]`)?.closest(".water");
  if (!box || n < 0 || M.calm()) return;
  for (const w of box.querySelectorAll(".sea svg")) w.animate([{ scale: "1 1" }, { scale: "1 2.6", offset: 0.25 }, { scale: "1 .6", offset: 0.55 }, { scale: "1 1.5", offset: 0.78 }, { scale: "1 1" }], { duration: 1300, easing: "ease-in-out" });
  if (!before && had()) star(box.getBoundingClientRect(), METERS[k].c, date);
}
function month(n) {
  slide(n);
  const [y, m] = ui.month.split("-").map(Number), x = new Date(y, m - 1 + n, 1);
  ui.month = L.iso(x).slice(0, 7);
  ui.day = ui.month === today().slice(0, 7) ? today() : L.iso(x);
  render();
}

const forms = {
  act(e, f) {
    const name = chipVal("act") || e.other.value.trim(), own = e.own.value.trim(), min = own ? Math.round(num(own)) : Number(chipVal("min")), kmText = L.kindOf(name) === "Joggen" ? e.km.value.trim() : "", km = kmText ? num(kmText) : 0, date = e.date.value;
    if (!name) return err(f, "Was hast du gemacht?");
    if (!(min >= 1 && min <= 600)) return err(f, "Die Dauer muss zwischen 1 und 600 Minuten liegen.");
    if (!(km >= 0 && km <= 200)) return err(f, "Die Kilometer stimmen nicht.");
    if (!date || date > today()) return err(f, "Das Datum darf nicht in der Zukunft liegen.");
    const a = ctx.activity, line = L.actLine({ date, name, min, km, time: a?.time, auto: a?.auto });
    S.push(a ? { type: "line", path: L.PATHS.acts, raw: a.raw, neu: line, label: "Aktivität geändert" } : { type: "act.add", path: L.PATHS.acts, line, label: "Aktivität eingetragen" });
    close(); toast(`${name}, ${L.duration(min)}`, a ? null : () => S.push({ type: "line", path: L.PATHS.acts, raw: line, neu: null, label: "Aktivität gelöscht" }));
  },
  event(e, f) {
    const title = e.title.value.trim(), date = e.date.value, time = e.time.value;
    if (!title || !date) return;
    if (ctx.event) S.push({ type: "event.edit", path: ctx.event.path, title: title === ctx.event.title ? "" : title, date, time, label: "Termin geändert" });
    else {
      const neu = L.newEvent({ title, date, time, folder: chipVal("folder") || "Termine", hub: L.hub(F, chipVal("folder") || "Termine") });
      let path = neu.path, i = 2;
      while (S.exists(path)) path = neu.path.replace(/\.md$/, ` ${i++}.md`);
      S.push({ type: "create", path, text: neu.text, label: "Termin eingetragen" });
    }
    ui.day = date; ui.month = date.slice(0, 7);
    close(); render(); toast(ctx.event ? "Gespeichert" : `Eingetragen: ${relDay(date)}`);
  },
  todo(e, f) {
    const t = ctx.todo, ha = (t?.kind ?? chipVal("art")) === "ha", text = e.text.value.trim(), subject = ha ? chipVal("subject") || e.other.value.trim().replace(/:/g, "") : "";
    if (!text) return err(f, "Schreib zuerst, was es ist.");
    if (ha && !subject) return err(f, "Welches Fach ist es?");
    const path = ha ? L.PATHS.homework : L.PATHS.todos, line = L.todoLine(ha ? `${subject}: ${text}` : text, e.due.value);
    S.push(t ? { type: "line", path: t.path, raw: t.raw, neu: line, label: "To-do geändert" } : { type: "todo.add", path, line, label: ha ? "Hausaufgabe eingetragen" : "To-do eingetragen" });
    close(); toast(t ? "Gespeichert" : ha ? `${subject} eingetragen` : "To-do eingetragen");
  },
  meter(e, f) {
    const k = ctx.k, m = METERS[k], name = chipVal("kind") || e.other.value.trim(), own = e.own.value.trim(), n = own ? Math.round(num(own) * L.METERS[k].scale) : Number(chipVal("size"));
    if (!name) return err(f, m.what);
    if (!(n >= m.min && n <= m.max)) return err(f, m.bad);
    close(); add(k, ctx.date, name, n);
  },
  habit(e, f) {
    const days = [...sheet.querySelectorAll(".days [aria-pressed=true]")].map((b) => Number(b.dataset.v)), name = e.name.value;
    if (!name.trim()) return err(f, "Gib der Gewohnheit einen Namen.");
    if (!days.length) return err(f, "Wähl mindestens einen Tag.");
    const goal = e.goal ? num(e.goal.value) : 0;
    if (e.goal && L.meterOf(ctx.habit) === "drink" && !(goal >= 0.5 && goal <= 10)) return err(f, "Das Ziel muss zwischen 0.5 und 10 Liter liegen.");
    if (e.goal && L.meterOf(ctx.habit) === "protein" && !(goal >= 10 && goal <= 500)) return err(f, "Das Ziel muss zwischen 10 und 500 Gramm liegen.");
    if (name.trim() !== ctx.habit?.name && L.habits(F.get(L.PATHS.habits)).list.some((h) => h.name === name.trim())) return err(f, "Diese Gewohnheit gibt es schon.");
    S.push({ type: "habit.save", path: L.PATHS.habits, old: ctx.habit?.name ?? "", habit: { name, hint: e.hint.value, days, goal }, label: "Gewohnheit gespeichert" });
    close(); toast("Gespeichert");
  },
  alarm(e) {
    const { date, school } = ctx.alarm, neu = e.time.value, all = e.school.value;
    S.push({ type: "routine.wecker", path: L.PATHS.routines, date, time: neu, ...(all !== school ? { school: all } : {}), label: "Wecker geändert" });
    close(); toast("Gespeichert");
  },
  routine(e, f) {
    const old = ctx.routine ? L.routineKey(ctx.routine) : "", [on, off] = chipVal("rhythm").split("-").map(Number), r = { slot: chipVal("slot"), time: e.time.value, name: e.name.value.trim(), hint: e.hint.value, hasTimer: !!e.timer, timer: e.timer?.value.trim() ? Math.round(num(e.timer.value)) : 0, on, off, from: e.from.value || today() };
    if (!r.name) return err(f, "Schreib zuerst, was es ist.");
    if (!(r.timer >= 0 && r.timer <= 120)) return err(f, "Der Timer muss zwischen 1 und 120 Minuten liegen.");
    if (L.routineKey(r) !== old && L.routines(F.get(L.PATHS.routines)).list.some((x) => L.routineKey(x) === L.routineKey(r))) return err(f, `Das steht am ${r.slot} schon.`);
    S.push({ type: "routine.save", path: L.PATHS.routines, old, routine: r, label: "Routine gespeichert" });
    close(); toast("Gespeichert");
  },
  async renew(e, f) {
    if (!e.token.value.trim()) return err(f, "Bitte den Schlüssel einfügen.");
    try { await S.renew(e.token.value); close(); toast("Schlüssel ersetzt"); } catch (x) { err(f, x.message); }
  },
};

/** Der angetippte Tag im Überblick schliesst sich, sobald man sonst irgendwo hintippt oder die App verlässt. */
function unpick() { if (ui.pick) { ui.pick = null; render(); } }
document.addEventListener("visibilitychange", () => { if (document.hidden) unpick(); });
$("#app").addEventListener("click", () => {}); // sonst meldet das iPhone Tipper auf leere Stellen nicht
document.addEventListener("click", (ev) => {
  if (ev.target === sheet) return close();
  const b = ev.target.closest("[data-act]");
  if (b?.dataset.act !== "pick") unpick();
  if (b) acts[b.dataset.act]?.(b.dataset, b);
});
document.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  if (f.id !== "setup") return forms[f.dataset.form]?.(f.elements, f);
  const btn = $(".go", f);
  btn.disabled = true; btn.textContent = "Wird verbunden"; err(f, "");
  try { await S.connect(f.elements.token.value); $("#setup")?.remove(); render(); scrollTo(0, 0); }
  catch (e) { err(f, e.message); btn.disabled = false; btn.textContent = "Verbinden"; }
});

// Wischen im Kalender
let tx = null, ty = 0;
document.addEventListener("touchstart", (e) => { const t = e.touches[0]; tx = e.target.closest(".cal") ? t.clientX : null; ty = t.clientY; }, { passive: true });
document.addEventListener("touchend", (e) => {
  if (tx === null) return;
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
  tx = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) month(dx < 0 ? 1 : -1);
}, { passive: true });

// ---------- Start ----------
function wake() {
  if (document.visibilityState === "hidden") return S.flushSoon();
  if (ui.lastDay !== today()) { ui.lastDay = ui.day = today(); ui.month = ui.day.slice(0, 7); } // neuer Tag
  render(); S.sync();
}
S.onChange(render);
document.addEventListener("visibilitychange", wake);
addEventListener("online", () => S.sync());
setInterval(() => { if (document.visibilityState === "visible" && S.status.state !== "token") S.sync(); }, 60000);
render();
S.sync();
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
