// Reine Logik ohne Bildschirm und ohne Netz: Notizen lesen und verändern.
// Die Formate stehen in der CLAUDE.md im privaten Repository mit den Notizen.

export const PATHS = {
  habits: "Ziele/Gewohnheiten.md",
  timetable: "Schule & Lehre/Stundenplan.md",
  homework: "Schule & Lehre/Hausaufgaben.md",
  todos: "Inbox/To-dos.md",
  acts: "Fitness/Aktivitäten.md",
  body: "Fitness/Schlaf und Schritte.md",
  money: "Manushots/Manushots Geld.md",
  routines: "Fitness/Routinen.md",
};
/** Hauptnotiz pro Ordner (typ: bereich): Darauf verlinkt ein neuer Termin */
export function hub(files, folder) {
  for (const [p, t] of files) if (p.startsWith(`${folder}/`) && frontmatter(t).typ === "bereich") return p.slice(folder.length + 1, -3);
  return folder === "Freunde" ? "freunde" : folder;
}
export const DOW = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
export const DAYS = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
export const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

// ---------- Datum ----------
export const pad = (n) => String(n).padStart(2, "0");
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseIso(s); d.setDate(d.getDate() + n); return iso(d); };
export const dow = (s) => parseIso(s).getDay();
export const chDate = (s) => { const [y, m, d] = s.split("-"); return `${d}.${m}.${y}`; };

export function normDate(v) {
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : null;
}
export function normTime(v) {
  const m = String(v ?? "").match(/(\d{1,2})[:.](\d{2})/);
  return m ? `${pad(m[1])}:${m[2]}` : "";
}

// ---------- Frontmatter (nur was die App braucht) ----------
function splitTop(s) {
  const out = []; let q = "", cur = "";
  for (const c of s) {
    if (q) { cur += c; if (c === q) q = ""; }
    else if (c === '"' || c === "'") { q = c; cur += c; }
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  if (cur.trim()) out.push(cur);
  return out;
}
function scalar(raw) {
  let s = String(raw).trim();
  if (!s || s.startsWith("#")) return null;
  let m;
  if (s[0] === '"' && (m = s.match(/^"((?:[^"\\]|\\.)*)"/))) return m[1].replace(/\\(.)/g, "$1");
  if (s[0] === "'" && (m = s.match(/^'((?:[^']|'')*)'/))) return m[1].replace(/''/g, "'");
  if (s[0] === "[" && s.includes("]")) return splitTop(s.slice(1, s.lastIndexOf("]"))).map(scalar).filter((v) => v !== null);
  if (s[0] === "{" && s.includes("}")) return Object.fromEntries(splitTop(s.slice(1, s.lastIndexOf("}"))).map((p) => {
    const i = p.lastIndexOf(":"); return [String(scalar(p.slice(0, i))), scalar(p.slice(i + 1))];
  }));
  s = s.replace(/\s+#.*$/, "").trim();
  if (s === "true") return true;
  if (s === "false") return false;
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s;
}
function fmRange(lines) {
  if (lines[0]?.trim() !== "---") return null;
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  return end < 0 ? null : [1, end];
}
const toLines = (t) => t.replace(/\r\n/g, "\n").split("\n");

export function frontmatter(text) {
  const lines = toLines(text), r = fmRange(lines), out = {};
  if (!r) return out;
  for (let i = r[0]; i < r[1]; i++) {
    const m = lines[i].match(/^([^\s#:-][^:]*):(.*)$/);
    if (!m) continue;
    const v = scalar(m[2]);
    if (v !== null) { out[m[1].trim()] = v; continue; }
    const block = [];
    while (i + 1 < r[1] && /^(\s+\S|-\s)/.test(lines[i + 1])) block.push(lines[++i]);
    if (!block.length) { out[m[1].trim()] = null; continue; }
    out[m[1].trim()] = /^\s*-/.test(block[0])
      ? block.filter((l) => /^\s*-/.test(l)).map((l) => scalar(l.replace(/^\s*-\s*/, ""))).filter((x) => x !== null)
      : Object.fromEntries(block.map((l) => { const j = l.indexOf(":"); return [l.slice(0, j).trim(), scalar(l.slice(j + 1))]; }));
  }
  return out;
}

const quote = (s) => `"${String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/** Setzt einen Schlüssel im Frontmatter. value: fertige YAML-Zeile(n), null = entfernen. */
export function setFm(text, key, value) {
  const lines = toLines(text), r = fmRange(lines);
  const neu = value === null ? [] : Array.isArray(value) ? [`${key}:`, ...value] : [`${key}: ${value}`];
  if (!r) return ["---", ...neu, "---", ...lines].join("\n");
  const at = lines.findIndex((l, i) => i >= r[0] && i < r[1] && l.startsWith(key + ":"));
  if (at < 0) lines.splice(r[1], 0, ...neu);
  else {
    let end = at + 1;
    while (end < r[1] && /^(\s+\S|-\s)/.test(lines[end])) end++;
    lines.splice(at, end - at, ...neu);
  }
  return lines.join("\n");
}

/** Link- und Fett-Zeichen aus einer Notizzeile entfernen */
export const plain = (s) => s
  .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1")
  .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*|`/g, "").replace(/\s{2,}/g, " ").trim();

export const area = (path) => (path.includes("/") ? path.slice(0, path.indexOf("/")) : "");
const base = (path) => path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/, "");

/** Braucht die App den Inhalt dieser Notiz? Sonst wird sie nicht auf dem iPhone gespeichert. */
export const wantsPath = (p) => p.endsWith(".md") && !/^(\.|CLAUDE\.md$)/.test(p);
const JOURNAL = /^Journal\/(\d{4}-\d{2}-\d{2})\.md$/;
export function isRelevant(path, text) {
  if (JOURNAL.test(path) && doneList(text).length) return true;
  if (Object.values(PATHS).includes(path)) return true;
  const fm = frontmatter(text);
  return !!(fm.wiederholung || fm.geburtstag || (fm.datum && fm.typ !== "journal"));
}

/** Vom Journal braucht die App nur «Heute gemacht»: spart Platz auf dem iPhone. Die App schreibt nie ins Journal. */
export const slim = (path, text) => (JOURNAL.test(path) && !/\[ \]/.test(text) ? `## Heute gemacht\n${doneRaw(text).map((l) => `- ${l}`).join("\n")}\n` : text);
/** Stichpunkte unter «Heute gemacht», so wie sie in der Notiz stehen */
function doneRaw(text) {
  const lines = toLines(text), s = section(lines, "Heute gemacht");
  return s ? lines.slice(...s).map((l) => l.match(/^[-*+] (?!\[ \])(?:\[x\] )?(.+)$/i)?.[1]).filter(Boolean) : [];
}
/** Text ohne Verweise am Schluss, dazu die verlinkten Notizen (die am Schluss zuerst) */
function doneList(text) {
  return doneRaw(text).map((l) => {
    const at = l.search(/\s*→\s*\[\[/), names = (s) => [...s.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()), head = at < 0 ? l : l.slice(0, at);
    return { text: plain(head), links: [...(at < 0 ? [] : names(l.slice(at))), ...names(head)] };
  }).filter((x) => x.text);
}
const FILL = new Set("der die das den dem des ein eine einen einem einer eines mein meine meinen meinem meiner sein seine ich mir mich wir uns hab habe haben hat war bin ist sind wurde mit für fürs von vom zum zur zu im in ins an am ans auf aus bei beim nach über um als wie wo es auch noch nochmals sehr viel viele viel alles alle dann heute claude".split(" "));
/** Höchstens n Stichwörter aus einem Satz: ohne Uhrzeit, Klammern und Füllwörter, nur bis zum ersten Komma oder Doppelpunkt */
export function keywords(s, n = 4) {
  const t = s.replace(/^\d{1,2}:\d{2} /, "").replace(/\s*\([^)]*\)/g, "").replace(/[«»„“”"]/g, "").trim(), first = t.split(/[:;,](?:\s|$)| – /)[0].trim() || t, out = [];
  let k = 0;
  const words = first.split(/\s+/), rest = words.filter((w) => !FILL.has(w.toLowerCase()));
  for (const w of rest.length ? rest : words) {
    const glue = /^(und|oder|&|\+|S\.|Nr\.)$/.test(w);
    if (!glue && k === n) break;
    if (!glue) k++;
    out.push(w);
  }
  while (out.length && /^(und|oder|&|\+)$/.test(out.at(-1))) out.pop();
  while (out.length && /^(und|oder|&|\+)$/.test(out[0])) out.shift();
  return cap(out.join(" ").replace(/\.$/, "")) || cap(t);
}
/** Einträge vom gleichen Tag unter einem Überbegriff sammeln: die verlinkte Notiz, sonst Stichwörter. Das Neuste zuerst. */
export function topics(did, isPerson = () => false) {
  const out = new Map();
  for (const x of did) {
    const link = x.links.find((l) => !isPerson(l)), name = keywords(link?.split(/ [-–] /)[0] ?? x.text), key = `${x.date}|${name}`;
    if (!out.has(key)) out.set(key, { key, date: x.date, name, items: [] });
    out.get(key).items.push(x);
  }
  return [...out.values()].reverse().sort((a, b) => b.date.localeCompare(a.date));
}

// ---------- Termine ----------
export function parseRule(s, fallback) {
  const m = String(s).trim().match(/^(mo|di|mi|do|fr|sa|so)[a-zä]*\.?,?\s*(?:(\d{1,2})[:.](\d{2})(?:\s*(?:-|–|bis)\s*(\d{1,2})[:.](\d{2}))?)?\s*(.*)$/i);
  if (!m) return null;
  return {
    day: DOW.findIndex((d) => d.toLowerCase() === m[1].toLowerCase()),
    time: m[2] ? `${pad(m[2])}:${m[3]}` : "", end: m[4] ? `${pad(m[4])}:${m[5]}` : "",
    title: m[6].trim() || fallback,
  };
}

/** Alle Termine von–bis (JJJJ-MM-TT, beide inklusive), sortiert */
export function events(files, from, to) {
  const out = [];
  for (const [path, text] of files) {
    const fm = frontmatter(text), a = area(path), name = base(path);
    if (fm.wiederholung) {
      const until = normDate(fm.pause_bis);
      const rules = [].concat(fm.wiederholung).map((x) => parseRule(x, name)).filter(Boolean);
      for (let d = from; d <= to; d = addDays(d, 1)) {
        if (fm.pausiert === true && (!until || d <= until)) continue;
        for (const r of rules) if (r.day === dow(d)) out.push({ path, area: a, date: d, time: r.time, end: r.end, title: r.title, kind: "woche" });
      }
    }
    const bd = String(fm.geburtstag ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/) ;
    const bdCh = bd ? null : String(fm.geburtstag ?? "").match(/^(\d{1,2})\.(\d{1,2})\.?(\d{4})?/);
    if (bd || bdCh) {
      const md = bd ? `${bd[2]}-${bd[3]}` : `${pad(bdCh[2])}-${pad(bdCh[1])}`, y0 = Number(bd ? bd[1] : bdCh[3] || 0);
      for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
        const d = `${y}-${md}`;
        if (d >= from && d <= to) out.push({ path, area: a, date: d, time: "", end: "", title: y0 ? `${name} wird ${y - y0}` : `${name} hat Geburtstag`, kind: "geburtstag" });
      }
    }
    const date = normDate(fm.datum);
    if (date && fm.typ !== "journal" && date >= from && date <= to) {
      out.push({ path, area: a, date, time: normTime(fm.zeit), end: "", title: String(fm.titel ?? (name.replace(/^\d{4}-\d{2}-\d{2}\s*/, "") || name)), kind: "termin" });
    }
  }
  return out.sort((x, y) => (x.date + (x.time || "00:00") + x.title).localeCompare(y.date + (y.time || "00:00") + y.title));
}

/** Schulstunden an einem Tag; in den Ferien leer (Frontmatter ferien: "JJJJ-MM-TT bis JJJJ-MM-TT Name") */
export function lessons(files, date) {
  const text = files.get(PATHS.timetable);
  if (!text) return { list: [], holiday: "" };
  const fm = frontmatter(text);
  for (const f of [].concat(fm.ferien ?? [])) {
    const m = String(f).match(/^(\d{4}-\d{2}-\d{2})\s*(?:bis|-|–)\s*(\d{4}-\d{2}-\d{2})\s*(.*)$/);
    if (m && date >= m[1] && date <= m[2]) return { list: [], holiday: m[3] || "Ferien" };
  }
  return { list: [].concat(fm.stunden ?? []).map((s) => parseRule(s, "Schule")).filter((r) => r && r.day === dow(date)), holiday: "" };
}

const TEST = /prüfung|test|probe|klausur|lernkontrolle/i;
/** Gehört ein Text zu diesem Fach? «Matheprüfung» zu mathe, «Französisch» zu Franz; kurze Fächer wie LL nur als ganzes Wort. */
const ofSubject = (text, subject) => { const s = subject.toLowerCase(); return text.toLowerCase().split(/[^\p{L}\d]+/u).some((w) => w === s || (s.length > 2 && w.startsWith(s)) || (w.length > 3 && s.startsWith(w))); };
/** Was für ein Fach an einem Tag ansteht: Prüfungen, offene und erledigte Hausaufgaben. state: test, offen, fertig oder leer */
export function due(files, date, subject) {
  const ha = (re) => todos(files, re).filter((t) => t.kind === "ha" && t.due === date && t.subject && ofSubject(t.subject, subject));
  const tests = events(files, date, date).filter((e) => e.area === "Schule & Lehre" && TEST.test(e.title) && ofSubject(e.title, subject)), open = ha(TODO_RE), done = ha(DONE_RE);
  return { tests, open, done, state: tests.length ? "test" : open.length ? "offen" : done.length ? "fertig" : "" };
}
/** Punkte im Monat: Test, offene und erledigte Hausaufgaben pro Tag */
export const isTest = (e) => e.area === "Schule & Lehre" && TEST.test(e.title);
export function homeworkDays(files) {
  const out = new Map(), put = (re, v) => { for (const t of todos(files, re)) if (t.kind === "ha" && t.due) out.set(t.due, v); };
  put(DONE_RE, "fertig"); put(TODO_RE, "offen"); // offen geht vor
  return out;
}
/** Der ganze Tag nach Uhrzeit: Termine und Lektionen gemischt, ohne Uhrzeit zuerst. Ein Training, das im Stundenplan und im Trainingsplan steht, kommt nur einmal. */
export function dayPlan(files, date) {
  const ev = events(files, date, date), same = (l) => ev.some((e) => e.time && e.title.toLowerCase() === l.title.toLowerCase() && e.time < (l.end || "24") && (e.end || e.time) >= l.time);
  const school = lessons(files, date).list.filter((l) => !same(l)).map((l) => { const sport = /training/i.test(l.title); return { date, time: l.time, end: l.end, title: cap(l.title), kind: "lektion", area: sport ? "Fussball" : "Schule & Lehre", hint: sport ? "" : "Schule", due: sport ? null : due(files, date, l.title) }; });
  return [...ev, ...school].sort((a, b) => (a.time || "").localeCompare(b.time || ""));
}
const EVENING = "20:00"; // ab dann gelten Termine ohne Uhrzeit für heute als vorbei
/** Was steht als Nächstes an, Schule eingerechnet? Ist heute nichts mehr, kommt das Erste von morgen (first = null: morgen ist frei). */
export function upNext(files, today, now) {
  const day = (d) => dayPlan(files, d).map((e) => (e.hint ? { ...e, title: `${e.hint}, ${e.title}` } : e)).sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
  const left = day(today).find((e) => (e.time ? (e.end || e.time) >= now : now < EVENING));
  if (left) return { over: false, first: left };
  return { over: true, first: day(addDays(today, 1))[0] ?? null };
}

/** Wann klingelt der Wecker? WHOOP gibt ihn nicht heraus. wecker: "07:00" ist der Vorschlag für Schultage (set: false), wecker_am: "JJJJ-MM-TT HH:MM" (oder "aus") nur für einen Tag. */
export function alarm(files, date) {
  const fm = frontmatter(files.get(PATHS.routines) ?? ""), school = normTime(fm.wecker), one = String(fm.wecker_am ?? "");
  return { time: one.startsWith(date) ? normTime(one.slice(10)) : lessons(files, date).list.length ? school : "", school, set: one.startsWith(date) };
}
const BED_FROM = "18:00", READY = 60; // ab wann der Hinweis erscheint; so viele Minuten vor dem ersten Termin, wenn kein Wecker eingetragen ist
/** Wann heute ins Bett? Vom Wecker zurückgerechnet, nie später als das Ziel. null: noch nicht Abend. */
export function bedtime(files, today, now) {
  if (now < BED_FROM) return null;
  const H = habits(files.get(PATHS.habits)), min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), limit = min(normTime(H.list.find(isBed)?.name) || "23:00");
  const next = addDays(today, 1), first = dayPlan(files, next).find((e) => e.time) ?? null, { time: wake, set } = alarm(files, next);
  const up = wake ? min(wake) : first ? min(first.time) - READY : null, at = up === null ? limit : Math.max(20 * 60, Math.min(limit, Math.floor((up + 1440 - H.sleepGoal * 60) / 5) * 5));
  return { at: `${pad(Math.floor(at / 60))}:${pad(at % 60)}`, first, wake, set, sleep: wake ? up + 1440 - at : 0 };
}
/** Wecker speichern: für Schultage und für einen einzelnen Tag (leer = aus) */
export function saveAlarm(text, { date, time, school }) {
  if (school !== undefined) text = setFm(text, "wecker", quote(school));
  return date ? setFm(text, "wecker_am", quote(`${date} ${time || "aus"}`)) : text;
}
export const safeName = (s) => s.replace(/[\\/:*?"<>|#^[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);

export function newEvent({ title, date, time, folder, hub: main = folder }) {
  const t = title.trim().replace(/\s+/g, " "), name = safeName(t) || "Termin";
  return {
    path: `${folder}/${date} ${name}.md`,
    text: `---\ndatum: ${date}\n${time ? `zeit: "${time}"\n` : ""}typ: termin\n${name !== t ? `titel: ${quote(t)}\n` : ""}---\n# ${t}\n\nGehört zu [[${main}]].\n`,
  };
}
export function editEvent(text, { title, date, time }) {
  let t = setFm(text, "datum", date);
  t = setFm(t, "zeit", time ? quote(time) : null);
  return title ? setFm(t, "titel", quote(title)) : t;
}

// ---------- To-dos ----------
const TODO_RE = /^\s*[-*+]\s*\[ \]\s*(.+)$/, DONE_RE = /^\s*[-*+]\s*\[x\]\s*(.+)$/i;
const DUE = /\s*📅\s*(\d{4}-\d{2}-\d{2})/;
/** Offene To-dos und Hausaufgaben. Hausaufgaben sehen so aus: "Fach: Titel – Teil · Teil 📅 Datum" */
export function todos(files, re = TODO_RE) {
  const out = [];
  for (const [kind, path] of [["ha", PATHS.homework], ["todo", PATHS.todos]]) {
    for (const raw of toLines(files.get(path) ?? "")) {
      const m = raw.match(re);
      if (!m) continue;
      const src = m[1].replace(DUE, "").trim(), text = plain(src), t = { kind, path, raw, src, text, due: m[1].match(DUE)?.[1] ?? "", subject: "", title: text, parts: [] };
      const f = kind === "ha" && text.match(/^([^:]{1,30}):\s*(.+)$/);
      if (f) {
        const [title, ...rest] = f[2].split(" – ");
        Object.assign(t, { subject: f[1], title, parts: rest.join(" – ").split(" · ").map((x) => x.trim()).filter(Boolean) });
      }
      out.push(t);
    }
  }
  return out.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
}
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Schulfächer aus dem Stundenplan, jedes nur einmal */
export function subjects(files) {
  const out = new Map();
  for (const r of [].concat(frontmatter(files.get(PATHS.timetable) ?? "").stunden ?? []).map((x) => parseRule(x, ""))) {
    if (r?.title && !/training/i.test(r.title) && !out.has(r.title.toLowerCase())) out.set(r.title.toLowerCase(), cap(r.title));
  }
  return [...out.values()].sort((a, b) => a.localeCompare(b, "de"));
}
export function setTodo(text, raw, on) {
  const lines = toLines(text), done = raw.replace("[ ]", "[x]");
  const i = lines.indexOf(on ? raw : done);
  if (i < 0) return text;
  lines[i] = on ? done : raw;
  return lines.join("\n");
}
const TODO_NOTE = "---\ntyp: notiz\n---\n# To-dos\n\nMeine allgemeine To-do-Liste aus der App. Gehört zu [[Inbox]].\n\n## Offen\n";
export const todoLine = (text, due) => `- [ ] ${text.trim().replace(/\s+/g, " ")}${due ? ` 📅 ${due}` : ""}`;
export const addTodo = (text, line) => appendUnder(text ?? TODO_NOTE, "Offen", line);

/** Zeile ans Ende eines Abschnitts setzen, Abschnitt bei Bedarf anlegen */
export function appendUnder(text, heading, line) {
  const lines = toLines(text);
  const h = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (h < 0) return `${text.replace(/\s*$/, "")}\n\n## ${heading}\n${line}\n`;
  let end = h + 1;
  while (end < lines.length && !/^#{1,2} /.test(lines[end])) end++;
  let at = end;
  while (at > h + 1 && !lines[at - 1].trim()) at--;
  lines.splice(at, 0, line);
  if (at === lines.length - 1) lines.push("");
  return lines.join("\n");
}

// ---------- Gewohnheiten ----------
const LOG_RE = /^\s*-\s*(\d{4}-\d{2}-\d{2})\s*[·:]\s*(.*)$/;
function section(lines, heading) {
  const h = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (h < 0) return null;
  let end = h + 1;
  while (end < lines.length && !/^#{1,2} /.test(lines[end])) end++;
  return [h + 1, end];
}
/** Tag → Inhalt aus einem Abschnitt mit einer Zeile pro Tag. Doppelte Zeilen zum gleichen Tag werden zusammengelegt. */
function dayLog(text, heading) {
  const lines = toLines(text), s = section(lines, heading), out = new Map();
  for (let i = s?.[0] ?? 0; s && i < s[1]; i++) {
    const m = lines[i].match(LOG_RE);
    if (m) out.set(m[1], [out.get(m[1]), m[2]].filter(Boolean).join(", "));
  }
  return out;
}
const HABIT_NOTE = "---\ntyp: gewohnheiten\ngewohnheiten: []\n---\n# Gewohnheiten\n\nGehört zu [[Ziele]].\n\n## Getrunken\n\n## Protein\n\n## Verlauf\n";
/** Zeile eines Tages neu schreiben (leer = entfernen), neuste Tage zuoberst */
function setDay(text, heading, date, value) {
  const lines = toLines(text), s = section(lines, heading);
  if (!s) return value ? appendUnder(text, heading, `- ${date} · ${value}`) : text;
  let at = -1, end = s[1];
  for (let i = end - 1; i >= s[0]; i--) if (lines[i].match(LOG_RE)?.[1] === date) { lines.splice(i, 1); at = i; end--; }
  if (!value) return lines.join("\n");
  if (at < 0) {
    at = lines.findIndex((l, i) => i >= s[0] && i < end && (l.match(LOG_RE)?.[1] ?? "9") < date);
    if (at < 0) { at = end; while (at > s[0] && !lines[at - 1].trim()) at--; }
  }
  lines.splice(at, 0, `- ${date} · ${value}`);
  if (at === lines.length - 1) lines.push("");
  return lines.join("\n");
}
const names = (s) => [...new Set((s ?? "").split(/\s*[,·]\s*/).filter(Boolean))];
export function parseHabit(s) {
  const [name, days = "", hint = ""] = String(s).split("|").map((x) => x.trim());
  const list = [...days.matchAll(/\b(mo|di|mi|do|fr|sa|so)\b/gi)].map((m) => DOW.findIndex((d) => d.toLowerCase() === m[1].toLowerCase()));
  return { name, hint, days: list.length && list.length < 7 ? [...new Set(list)] : [0, 1, 2, 3, 4, 5, 6] };
}
const cleanPart = (s) => s.replace(/[|,·]/g, " ").replace(/\s+/g, " ").trim();
export function habitString(h) {
  const days = h.days.length === 7 || !h.days.length ? "täglich" : [1, 2, 3, 4, 5, 6, 0].filter((d) => h.days.includes(d)).map((d) => DOW[d]).join(" ");
  const hint = h.hint.replace(/\|/g, " ").replace(/\s+/g, " ").trim();
  return `${cleanPart(h.name)} | ${days}${hint ? ` | ${hint}` : ""}`;
}
export function habits(text) {
  const fm = text ? frontmatter(text) : {}, list = [].concat(fm.gewohnheiten ?? []).map(parseHabit).filter((h) => h.name);
  const num = (v) => Number(String(v ?? "").replace(",", ".")), meters = {}, first = new Map();
  const log = new Map([...dayLog(text ?? "", "Verlauf")].map(([d, s]) => [d, new Set(names(s))]));
  for (const [key, m] of Object.entries(METERS)) {
    const days = new Map([...dayLog(text ?? "", m.heading)].map(([d, s]) => [d, m.parse(s)]).filter((x) => x[1].n > 0));
    const goal = Math.round((num(fm[m.goalKey]) || m.goal) * m.scale), h = list.find((x) => meterOf(x) === key);
    if (h) for (const [d, x] of days) if (x.n >= goal) log.set(d, (log.get(d) ?? new Set()).add(h.name)); // Ziel erreicht = erledigt
    meters[key] = { days, goal, habit: h };
  }
  // seit wann es eine Gewohnheit gibt: der erste eingetragene Tag
  for (const d of [...log.keys()].sort()) for (const n of log.get(d)) if (!first.has(n)) first.set(n, d);
  for (const { days, habit: h } of Object.values(meters)) {
    const d = [...days.keys()].sort()[0];
    if (h && d && !(first.get(h.name) < d)) first.set(h.name, d);
  }
  return { list, log, meters, sleepGoal: num(fm.schlafziel) || SLEEP_GOAL, watchGoals: { steps: num(fm.schritteziel) || 10000, kcal: num(fm.kalorienziel) || 2500 }, first };
}
export function toggleHabit(text, date, name, on) {
  const n = names(dayLog(text, "Verlauf").get(date)).filter((x) => x !== name);
  return setDay(text, "Verlauf", date, (on ? [...n, name] : n).join(", "));
}

// ---------- Trinken und Protein: Mengen, die sich über den Tag zusammenzählen ----------
const UNIT = { ml: 1, cl: 10, dl: 100, l: 1000, liter: 1000 };
/** "Wasser 1.5 l, Kaffee 2 dl, 2x Cola 0,33 l" → { n, items: [[Name, ml]] } */
export function parseDrinks(s) {
  const items = new Map();
  for (const m of String(s ?? "").matchAll(/([^,·]*?)\s*(\d+(?:[.,]\d+)?)\s*(ml|cl|dl|liter|l)(?![a-zäöü])/gi)) {
    let times = 1;
    const name = m[1].replace(/^\s*(\d+)\s*[x×]\s*|\s*(\d+)\s*[x×]\s*$/i, (_, a, b) => { times = Number(a ?? b); return ""; }).trim() || "Getränk";
    items.set(name, (items.get(name) ?? 0) + Math.round(times * Number(m[2].replace(",", ".")) * UNIT[m[3].toLowerCase()]));
  }
  return total(items);
}
function total(items) {
  const list = [...items].filter((x) => x[1] > 0);
  return { n: list.reduce((a, x) => a + x[1], 0), items: list };
}
/** "Shake 30 g, Poulet 45 g" → { n, items: [[Name, Gramm]] } */
export function parseProtein(s) {
  const items = new Map();
  for (const m of String(s ?? "").matchAll(/([^,·]*?)\s*(\d+(?:[.,]\d+)?)\s*g(?![a-zäöü])/gi)) {
    const name = m[1].trim() || "Protein";
    items.set(name, (items.get(name) ?? 0) + Math.round(Number(m[2].replace(",", "."))));
  }
  return total(items);
}
export const litres = (ml) => String(Math.round(ml) / 1000);
/** goal: Ziel pro Tag, wenn in der Notiz keines steht. scale: von der Einheit in der Notiz (Liter, Gramm) zur gezählten (ml, Gramm) */
export const METERS = {
  drink: { is: /trink/i, heading: "Getrunken", goalKey: "trinkziel", goal: 2.5, scale: 1000, parse: parseDrinks, fmt: (n) => `${litres(n)} l`, other: "Getränk" },
  protein: { is: /protein|eiwei/i, heading: "Protein", goalKey: "proteinziel", goal: 100, scale: 1, parse: parseProtein, fmt: (n) => `${n} g`, other: "Protein" },
};
export const meterOf = (h) => Object.keys(METERS).find((k) => METERS[k].is.test(h.name)) ?? "";
/** Menge dazuzählen (oder mit Minus wieder wegnehmen) */
export function addAmount(text, key, date, name, n) {
  const m = METERS[key], items = new Map(m.parse(dayLog(text, m.heading).get(date)).items), k = cleanPart(name) || m.other;
  items.set(k, (items.get(k) ?? 0) + n);
  return setDay(text, m.heading, date, [...items].filter((x) => x[1] > 0).map(([a, v]) => `${a} ${m.fmt(v)}`).join(", "));
}

/** Eine Gewohnheit ändern, anlegen (old = "") oder entfernen (habit = null). Der Verlauf bleibt. */
export function saveHabit(text, old, habit) {
  const list = habits(text).list, i = list.findIndex((h) => h.name === old);
  if (habit) { const h = { ...habit, name: cleanPart(habit.name) }; if (i < 0) list.push(h); else list[i] = h; } else if (i >= 0) list.splice(i, 1);
  let t = setFm(text, "gewohnheiten", list.length ? list.map((h) => `  - ${quote(habitString(h))}`) : "[]");
  if (habit && old && cleanPart(habit.name) !== old) {
    for (const [d, s] of dayLog(t, "Verlauf")) if (names(s).includes(old)) t = setDay(t, "Verlauf", d, names(s).map((n) => (n === old ? cleanPart(habit.name) : n)).join(", "));
  }
  const m = habit && METERS[meterOf(habit)];
  if (m && habit.goal) t = setFm(t, m.goalKey, habit.goal);
  return t;
}
/** Serie: wie viele fällige Tage hintereinander erledigt (heute offen bricht die Serie nicht) */
/** «Vor 23:00 ins Bett» weiss man erst am nächsten Tag: Das Häkchen von heute gilt dort für gestern Abend. Alle anderen Gewohnheiten zählen für heute. */
export const isBed = (h) => /\bbett\b/i.test(h.name);
export const tickDay = (h, today) => (isBed(h) ? addDays(today, -1) : today);
export function streak(h, log, today) {
  const cur = tickDay(h, today);
  let n = 0;
  for (let d = today, i = 0; i < 730; d = addDays(d, -1), i++) {
    if (log.get(d)?.has(h.name)) n++;
    else if (h.days.includes(dow(d)) && d < cur) break;
  }
  return n;
}

export function replaceLine(text, raw, neu) {
  const lines = toLines(text), i = lines.indexOf(raw);
  if (i < 0) return text;
  if (neu === null) lines.splice(i, 1); else lines[i] = neu;
  return lines.join("\n");
}

// ---------- Übersicht: Woche, Monat, Jahr ----------
const dayMonth = (s) => `${Number(s.slice(8))}. ${MONTHS[Number(s.slice(5, 7)) - 1]}`;
/** Zeitraum mit Spalten fürs Diagramm. back = wie viele Wochen, Monate oder Jahre zurück */
export function span(kind, today, back = 0) {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1;
  if (kind === "jahr") return { from: `${y - back}-01-01`, to: `${y - back}-12-31`, label: String(y - back), cols: MONTHS.map((x, i) => ({ label: x[0], title: x, from: iso(new Date(y - back, i, 1)), to: iso(new Date(y - back, i + 1, 0)) })) };
  if (kind === "tag") {
    const d = addDays(today, -back);
    return { from: d, to: d, label: `${back < 2 ? ["Heute", "Gestern"][back] : DAYS[dow(d)]}, ${dayMonth(d)}`, cols: [{ label: DOW[dow(d)], title: dayMonth(d), from: d, to: d }] };
  }
  const month = kind === "monat", from = month ? iso(new Date(y, m - back, 1)) : addDays(today, -((dow(today) + 6) % 7) - 7 * back);
  const to = month ? iso(new Date(y, m - back + 1, 0)) : addDays(from, 6), cols = [];
  for (let d = from; d <= to; d = addDays(d, 1)) cols.push({ label: month ? (Number(d.slice(8)) % 7 === 1 ? String(Number(d.slice(8))) : "") : DOW[dow(d)], title: `${DOW[dow(d)]}, ${dayMonth(d)}`, from: d, to: d });
  return { from, to, cols, label: month ? `${MONTHS[Number(from.slice(5, 7)) - 1]} ${from.slice(0, 4)}` : `${from.slice(0, 7) === to.slice(0, 7) ? `${Number(from.slice(8))}.` : dayMonth(from)} bis ${dayMonth(to)}` };
}
/** Wie weit jede Gewohnheit an einem Tag kam. p: 0 bis 1, miss: was bis zum Ziel gefehlt hat (nur wo gezählt wird) */
export function dayProgress(H, date, today) {
  return habitStats(H, date, date, today, true).per.filter((x) => x.due).map(({ h, done }) => {
    const key = meterOf(h), m = key && H.meters[key], n = m ? m.days.get(date)?.n ?? 0 : 0;
    return { h, key, done: done > 0, n, goal: m ? m.goal : 0, miss: m && !done ? m.goal - n : 0, p: done ? 1 : m ? Math.min(0.99, n / m.goal) : 0 };
  });
}
/** Erledigt von fällig. Zählt pro Gewohnheit ab ihrem ersten Tag; was heute noch offen ist, zählt nur mit open = true schon als fällig. */
export function habitStats({ list, log, first }, from, to, today, open = false) {
  const per = list.map((h) => {
    const start = first.get(h.name), cur = tickDay(h, today);
    let done = 0, due = 0;
    if (start) for (let d = from > start ? from : start; d <= to && d <= today; d = addDays(d, 1)) {
      if (log.get(d)?.has(h.name)) { done++; due++; } else if ((d < cur || (open && d === cur)) && h.days.includes(dow(d))) due++;
    }
    return { h, done, due, start };
  });
  return { per, done: per.reduce((a, p) => a + p.done, 0), due: per.reduce((a, p) => a + p.due, 0) };
}
/** Durchschnitt pro eingetragenem Tag. Heute zählt erst, wenn es sonst keinen Tag gibt, weil der Tag noch läuft. */
export function meterMean({ days }, from, to, today) {
  const all = [...days.keys()].filter((d) => d >= from && d <= to), past = all.filter((d) => d !== today), l = past.length ? past : all;
  return { days: l.length, n: l.length ? l.reduce((a, d) => a + days.get(d).n, 0) / l.length : 0 };
}
// ---------- Routinen: "Abend 20:00 | Creme | 2 an, 1 Pause, ab 2026-12-27 | Hinweis | Timer 10 min" ----------
export const SLOTS = ["Morgen", "Abend"];
/** Ab wann eine Routine erscheint, wenn nichts anderes dabeisteht */
export const SLOT_FROM = { Morgen: "06:00", Abend: "20:00" };
const ROUTINE_NOTE = "---\ntyp: routinen\nroutinen: []\n---\n# Routinen\n\nGehört zu [[Fitness]].\n\n## Verlauf\n";
export const routineKey = (r) => `${r.slot} ${r.name}`;
function parseRoutine(s) {
  const [slot, name = "", rule = "", hint = "", timer = ""] = String(s).split("|").map((x) => x.trim()), m = rule.match(/(\d+)\s*an\D+(\d+)\s*Pause\D*(\d{4}-\d{2}-\d{2})?/i);
  const part = SLOTS.find((x) => slot.toLowerCase().startsWith(x.toLowerCase())) ?? "Morgen";
  return { slot: part, time: normTime(slot) || SLOT_FROM[part], name, hint, timer: Number(timer.match(/\d+/)?.[0] ?? 0), hasTimer: /timer/i.test(timer), on: m && Number(m[1]) ? Number(m[1]) : 1, off: m && Number(m[1]) ? Number(m[2]) : 0, from: m?.[3] ?? "2026-01-01" };
}
const routineString = (r) => [`${r.slot} ${r.time || SLOT_FROM[r.slot]}`, cleanPart(r.name), r.off ? `${r.on} an, ${r.off} Pause, ab ${r.from}` : "täglich", r.hint.replace(/\|/g, " ").replace(/\s+/g, " ").trim(), r.timer || r.hasTimer ? `Timer ${r.timer} min` : ""].join(" | ").replace(/[\s|]+$/, "");
export function routines(text) {
  const list = [].concat(text ? frontmatter(text).routinen ?? [] : []).map(parseRoutine).filter((r) => r.name);
  return { list: SLOTS.flatMap((s) => list.filter((r) => r.slot === s)), log: new Map([...dayLog(text ?? "", "Verlauf")].map(([d, s]) => [d, new Set(names(s))])) };
}
/** Der wievielte Tag im Rhythmus: 1, 2 … oder 0 an einem Pausentag */
export function routineDay(r, date) {
  if (!r.off) return 1;
  const n = r.on + r.off, i = ((Math.round((parseIso(date) - parseIso(r.from)) / 864e5) % n) + n) % n;
  return i < r.on ? i + 1 : 0;
}
/** Was jetzt dasteht: jedes ab seiner Uhrzeit. Abgehaktes vom Morgen bleibt bis 10 Uhr, Offenes bis 13 Uhr, der Abend bis Mitternacht. In der Nacht nichts. */
const MORNING_END = "10:00", MORNING_LATE = "13:00";
export function routinesNow({ list, log }, date, now) {
  const due = list.filter((r) => routineDay(r, date) && now >= r.time), slot = due.some((r) => r.slot === "Abend") ? "Abend" : "Morgen", all = due.filter((r) => r.slot === slot), ok = (r) => !!log.get(date)?.has(routineKey(r));
  return { slot, done: all.filter(ok).length, of: all.length, show: all.filter((r) => slot === "Abend" || now < (ok(r) ? MORNING_END : MORNING_LATE)).map((r) => ({ ...r, ok: ok(r) })) };
}
/** Anlegen (old = ""), ändern, entfernen (r = null) oder eins nach oben (up). Der Verlauf bleibt. */
export function saveRoutine(text, old, r, up = false) {
  const list = routines(text).list, i = list.findIndex((x) => routineKey(x) === old);
  if (up) { if (i > 0 && list[i - 1].slot === list[i].slot) list.splice(i - 1, 2, list[i], list[i - 1]); }
  else if (r) { const x = { ...r, name: cleanPart(r.name) }; if (i < 0) list.push(x); else list[i] = x; } else if (i >= 0) list.splice(i, 1);
  let t = setFm(text, "routinen", list.length ? list.map((x) => `  - ${quote(routineString(x))}`) : "[]");
  const neu = r && routineKey({ ...r, name: cleanPart(r.name) });
  if (neu && old && neu !== old) for (const [d, s] of dayLog(t, "Verlauf")) if (names(s).includes(old)) t = setDay(t, "Verlauf", d, names(s).map((n) => (n === old ? neu : n)).join(", "));
  return t;
}
// ---------- Aktivitäten ----------
export const KINDS = ["Fussball", "Gym", "Joggen", "Polysport"];
/** Alles, was nicht Fussball, Gym oder Joggen ist, zählt als Polysport (Padel, Tennis, Velo …) */
export const kindOf = (name) => (/fu(ss|ß)ball|soccer|futsal|\bballen\b/i.test(name) ? "Fussball" : /\bgym|kraft|weightlifting|strength|functional fitness/i.test(name) ? "Gym" : /\bjogg|^lauf|running/i.test(name) ? "Joggen" : "Polysport");
/** Dauer in Minuten: "90 min", "1.5 h", "1 h 30 min" */
export function minutes(s) {
  const n = (x) => Number(x.replace(",", ".")), h = s.match(/(\d+(?:[.,]\d+)?)\s*(?:h|std)(?![a-z])/i), m = s.match(/(\d+(?:[.,]\d+)?)\s*min/i) ?? s.match(/\d\s*h\s*(\d{1,2})(?!\d)/i);
  return Math.round((h ? n(h[1]) * 60 : 0) + (m ? n(m[1]) : 0));
}
export const duration = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`);
/** Zeilen wie "- 2026-12-26 · Joggen · 40 min · 6.5 km", neuste zuerst. Von der Uhr kommen Zeilen mit "· 19:02 · WHOOP" am Schluss. */
export function activities(text) {
  const lines = toLines(text ?? ""), s = section(lines, "Verlauf"), out = [];
  for (const raw of s ? lines.slice(...s) : []) {
    const m = raw.match(LOG_RE), p = m?.[2].split("·").map((x) => x.trim()).filter(Boolean);
    if (!p?.length) continue;
    const rest = p.slice(1).join(" · "), km = rest.match(/(\d+(?:[.,]\d+)?)\s*km/i);
    out.push({ raw, date: m[1], name: plain(p[0]), kind: kindOf(p[0]), min: minutes(rest), km: km ? Number(km[1].replace(",", ".")) : 0, time: rest.match(/(?:^|· )(\d{1,2}:\d{2})(?= |$)/)?.[1] ?? "", auto: /· WHOOP$/.test(rest) });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
export const actLine = ({ date, name, min, km, time, auto }) => `- ${date} · ${cleanPart(name)} · ${min} min${km ? ` · ${km} km` : ""}${time ? ` · ${time}` : ""}${auto ? " · WHOOP" : ""}`;
const ACT_NOTE = "---\ntyp: notiz\n---\n# Aktivitäten\n\nGehört zu [[Fitness]].\n\n## Verlauf\n";
export function addActivity(text, line) {
  const lines = toLines(text ?? ACT_NOTE), s = section(lines, "Verlauf"), date = line.match(LOG_RE)?.[1];
  const at = s ? lines.findIndex((l, i) => i >= s[0] && i < s[1] && (l.match(LOG_RE)?.[1] ?? "9") <= date) : -1;
  if (at < 0) return appendUnder(lines.join("\n"), "Verlauf", line);
  lines.splice(at, 0, line);
  return lines.join("\n");
}
const clock = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t); return m ? m[1] * 60 + +m[2] : null; };
/** Steht das Gleiche am gleichen Tag von Hand und von der Uhr da, zählt es nur einmal: das von Hand. Beginn und Dauer für sameTime() kommen dann von der Uhr. */
export function noDoubles(list) {
  const out = new Set(list);
  for (const a of list) Object.assign(a, { at: a.time, from: clock(a.time), len: a.min });
  for (const same of [(a, b) => a.kind === b.kind, (a, b) => b.name === "Aktivität"]) for (const a of list) {
    if (a.auto || a.found) continue;
    const twin = [...out].filter((b) => b.auto && b.date === a.date && same(a, b)).sort((x, y) => Math.abs(x.min - a.min) - Math.abs(y.min - a.min))[0];
    if (!twin) continue;
    out.delete(twin); a.found = true;
    if (a.from === null) Object.assign(a, { at: twin.at, from: twin.from, len: twin.min });
  }
  return [...out];
}
/** Gleiche Aktivität am gleichen Tag mit weniger als einer Stunde Pause (z. B. Aufwärmen und Spiel) zählt als 1×: Die Fortsetzung bekommt in "part" den Beginn des ersten Teils. */
function sameTime(list) {
  const last = new Map();
  for (const a of list.filter((x) => x.from != null).sort((x, y) => x.from - y.from)) {
    const key = `${a.date} ${a.kind === "Polysport" ? a.name : a.kind}`, s = last.get(key), goesOn = s && a.from - s.end < 60;
    if (goesOn) a.part = s.start;
    last.set(key, { start: goesOn ? s.start : a.at, end: Math.max(goesOn ? s.end : 0, a.from + a.len) });
  }
  return list;
}
/** Aktivitäten im Zeitraum */
export function activityStats(files, from, to) {
  const all = sameTime(noDoubles(activities(files.get(PATHS.acts))));
  const list = all.filter((a) => a.date >= from && a.date <= to).sort((a, b) => b.date.localeCompare(a.date) || (b.from ?? 0) - (a.from ?? 0)), sum = (l, k) => l.reduce((a, x) => a + x[k], 0), times = (l) => l.filter((a) => !a.part).length;
  return { list, n: times(list), min: sum(list, "min"), per: KINDS.map((kind) => { const l = list.filter((a) => a.kind === kind); return { kind, n: times(l), min: sum(l, "min"), km: Math.round(sum(l, "km") * 10) / 10, names: [...new Set(l.map((a) => a.name))].map((n) => [n, times(l.filter((a) => a.name === n))]) }; }) };
}
// ---------- Schlaf und Schritte (kommen von der Uhr) ----------
/** Zeilen wie "- 2026-12-26 · Schlaf 7 h 30 min · Schritte 8432" */
export function body(text) {
  const lines = toLines(text ?? ""), s = section(lines, "Verlauf"), days = new Map();
  for (const raw of s ? lines.slice(...s) : []) {
    const m = raw.match(LOG_RE), sleep = m?.[2].match(/Schlaf ([^·]+)/), steps = m?.[2].match(/Schritte (\d+)/), kcal = m?.[2].match(/Kalorien (\d+)/), strain = m?.[2].match(/Belastung (\d+(?:[.,]\d+)?)/);
    if (sleep || steps || kcal || strain) days.set(m[1], { sleep: sleep ? minutes(sleep[1]) : null, steps: steps ? Number(steps[1]) : null, kcal: kcal ? Number(kcal[1]) : null, strain: strain ? Number(strain[1].replace(",", ".")) : null });
  }
  return { days, stand: (text ?? "").match(/^stand:\s*"?(\d{4}-\d{2}-\d{2} \d{2}:\d{2})/m)?.[1] ?? "" };
}
const SLEEP_GOAL = 8; // Stunden für eine gute Nacht, wenn bei den Gewohnheiten kein schlafziel steht
/** Durchschnitt pro Tag und wie viele Nächte gut waren. Die Schritte von heute zählen noch nicht, der Tag läuft ja noch. */
export function bodyMean({ days }, from, to, today, goal = SLEEP_GOAL) {
  const l = [...days].filter(([d]) => d >= from && d <= to), mean = (v) => (v.length ? Math.round(v.reduce((a, x) => a + x, 0) / v.length) : 0);
  const sleep = l.map(([, x]) => x.sleep).filter((x) => x), steps = l.filter(([d, x]) => d < today && x.steps !== null).map(([, x]) => x.steps), kcal = l.filter(([d, x]) => d < today && x.kcal).map(([, x]) => x.kcal);
  return { sleep: mean(sleep), nights: sleep.length, good: sleep.filter((x) => x >= Math.round(goal * 60)).length, steps: mean(steps), days: steps.length, kcal: mean(kcal), kcalDays: kcal.length };
}
/** Alles für die Übersicht in einem Zeitraum */
export function overview(files, kind, today, back = 0) {
  const s = span(kind, today, back), prev = span(kind, today, back + 1), B = body(files.get(PATHS.body)), H = habits(files.get(PATHS.habits)), inside = (d) => d >= s.from && d <= s.to;
  const stats = habitStats(H, s.from, s.to, today), before = habitStats(H, prev.from, prev.to, today);
  const did = [...files].flatMap(([p, t]) => { const d = p.match(JOURNAL)?.[1]; return d && inside(d) ? doneList(t).map((x) => ({ date: d, ...x })) : []; }).sort((a, b) => b.date.localeCompare(a.date));
  return {
    ...s, kind, stats, before, body: bodyMean(B, s.from, s.to, today, H.sleepGoal), bodyBefore: bodyMean(B, prev.from, prev.to, today, H.sleepGoal), hasBody: B.days.size > 0, sleepGoal: H.sleepGoal, meters: Object.fromEntries(Object.entries(H.meters).map(([k, m]) => [k, meterMean(m, s.from, s.to, today)])), metersBefore: Object.fromEntries(Object.entries(H.meters).map(([k, m]) => [k, meterMean(m, prev.from, prev.to, today)])), list: H.list,
    chart: s.cols.map((c) => ({ ...c, ...habitStats(H, c.from, c.to, today, c.from === c.to) })),
    acts: activityStats(files, s.from, s.to), actsBefore: activityStats(files, prev.from, prev.to), did,
  };
}

// ---------- Änderungen (werden gesammelt und dann hochgeladen) ----------
/** Wendet eine Änderung auf den Text einer Notiz an. text = null: Notiz gibt es noch nicht. Ergebnis null = löschen. */
export function applyOp(text, op) {
  if (op.type === "create") return text ?? op.text;
  if (op.type === "delete") return null;
  if (op.type === "todo.add") return addTodo(text, op.line);
  if (op.type === "act.add") return addActivity(text, op.line);
  if (["habit", "amount", "habit.save"].includes(op.type)) text ??= HABIT_NOTE;
  if (op.type.startsWith("routine")) text ??= ROUTINE_NOTE;
  if (text === null) return null;
  switch (op.type) {
    case "routine": return toggleHabit(text, op.date, op.name, op.on);
    case "routine.wecker": return saveAlarm(text, op);
    case "routine.save": return saveRoutine(text, op.old, op.routine, op.up);
    case "habit": return toggleHabit(text, op.date, op.name, op.on);
    case "amount": return addAmount(text, op.meter, op.date, op.name, op.n);
    case "habit.save": return saveHabit(text, op.old, op.habit);
    case "todo": return setTodo(text, op.raw, op.on);
    case "event.edit": return editEvent(text, op);
    case "line": return replaceLine(text, op.raw, op.neu);
  }
  return text;
}

// ---------- Geld (nur lesen, geschrieben wird in Manu Finance) ----------
const MONEY = [["einnahmen", "income"], ["ausgaben", "expenses"], ["ins sparziel", "moves"], ["erhaltene zahlungen", "got"], ["abbezahlte schulden", "paid"], ["schulden und forderungen", "open"]];
const francs = (s) => Number(s.replace(/['’]/g, "").replace(",", ".").replace(/\.$/, ""));
/** Zeilen wie "- TT.MM.JJJJ: 50 Fr. – wofür %%art:Verein%% %%mf:ID%%". Durchgestrichene zählen nicht. debt/owed = null: steht nicht in der Notiz. */
export function money(files) {
  const text = files.get(PATHS.money);
  if (text == null) return null;
  const M = { income: [], expenses: [], moves: [], got: [], paid: [], open: [], debt: null, owed: null, goal: 500, goalName: text.match(/Sparziel \[\[([^\]|]+)/)?.[1] ?? "Sparziel" };
  let part = "";
  for (const l of toLines(text)) {
    const h = l.match(/^#+\s+(.*)$/)?.[1].trim().toLowerCase();
    if (h) {
      part = MONEY.find(([k]) => h.startsWith(k))?.[1] ?? "";
      const g = h.match(/^monatsziel:\s*([\d'’.,]+)/);
      if (g && francs(g[1]) > 0) M.goal = francs(g[1]);
      if (part === "open") { M.debt ??= 0; M.owed ??= 0; }
      continue;
    }
    const m = part && l.match(/^\s*[-*]\s*([^:~]+):\s*([-−–]?)\s*(\d[\d'’.,]*)\s*(?:Fr\.?|CHF)?\s*(.*)$/);
    if (!m) continue;
    const amount = francs(m[3]) * (m[2] ? -1 : 1), name = plain(m[4].replace(/%%.*?%%/g, "").replace(/^[-–]\s*/, "").replace(/\s*\([^)]*\)\s*$/, "")), date = normDate(m[1]);
    if (!Number.isFinite(amount)) continue;
    if (part === "open") {
      const mine = /^ich schulde/i.test(m[1]);
      if (!mine && !/^(mir )?schuldet/i.test(m[1])) continue;
      M[mine ? "debt" : "owed"] += amount;
      if (amount > 0) M.open.push({ mine, name, amount });
    } else if (date) M[part].push({ date, amount, name, cat: m[4].match(/%%art:(.*?)%%/)?.[1].trim() ?? "", id: m[4].match(/%%mf:(.*?)%%/)?.[1] ?? "" });
  }
  const sum = (list, ok = () => true) => list.reduce((s, x) => (ok(x.date) ? s + x.amount : s), 0), round = (n) => Math.round(n * 100) / 100, first = (...l) => l.flat().map((x) => x.date).sort()[0] ?? "";
  const upTo = (t) => (d) => d <= t, within = (p) => (d) => d.startsWith(p);
  return Object.assign(M, {
    first: first(M.income, M.got), firstAny: first(M.income, M.expenses, M.got, M.paid),
    savedAt: (t) => round(sum(M.moves, upTo(t))),
    balanceAt: (t) => round(sum(M.income, upTo(t)) + sum(M.got, upTo(t)) - sum(M.expenses, upTo(t)) - sum(M.paid, upTo(t)) - sum(M.moves, upTo(t))),
    earnedIn: (p) => round(sum(M.income, within(p)) + sum(M.got, within(p))), spentIn: (p) => round(sum(M.expenses, within(p))), savedIn: (p) => round(sum(M.moves, within(p))),
    feed: () => ["income", "expenses", "moves", "got", "paid"].flatMap((kind) => M[kind].map((x) => ({ ...x, kind, value: ["income", "got"].includes(kind) ? x.amount : -x.amount }))).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
  });
}
