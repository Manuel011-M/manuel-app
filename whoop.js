// Holt bei WHOOP die Erlaubnis und zeigt den Code. Er wird nirgends gespeichert und nirgendwohin geschickt.
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), HERE = "https://manuel011-m.github.io/manuel-app/whoop.html";
const fail = (t) => { $("err").textContent = t; $("err").hidden = false; };
if (q.has("code") || q.has("error")) {
  history.replaceState(null, "", location.pathname);
  const ok = q.get("state") && q.get("state") === sessionStorage.getItem("whoop-state");
  sessionStorage.removeItem("whoop-state");
  if (q.has("error")) fail(`WHOOP hat Nein gesagt (${q.get("error")}). Versuch es nochmals.`);
  else if (!ok) fail("Diese Antwort gehört nicht zu deiner Anfrage. Fang bitte hier nochmals an.");
  else { $("start").hidden = true; $("done").hidden = false; $("lead").textContent = "Schritt 2 von 2"; $("code").textContent = q.get("code"); }
}
$("copy").onclick = async () => { try { await navigator.clipboard.writeText($("code").textContent); $("copy").textContent = "Kopiert"; } catch { fail("Kopieren ging nicht. Markier den Code von Hand."); } };
$("start").onsubmit = (e) => {
  e.preventDefault();
  const id = $("id").value.trim();
  if (!/^[\w-]{16,}$/.test(id)) return fail("Das sieht nicht wie eine Client ID aus.");
  const state = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
  sessionStorage.setItem("whoop-state", state);
  location.href = `https://api.prod.whoop.com/oauth/oauth2/auth?${new URLSearchParams({ response_type: "code", client_id: id, redirect_uri: HERE, scope: "offline read:cycles read:sleep read:workout", state })}`;
};
