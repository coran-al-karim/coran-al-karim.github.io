// Outils d'apprentissage : passage à répéter, texte caché, partage.
// Tout ce qui est noté ici reste sur l'appareil de l'élève.
const lirePref = (cle, defaut) => { try { const x = JSON.parse(localStorage.getItem(cle)); return x === null ? defaut : x; } catch { return defaut; } };
const garder = (cle, valeur) => { try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch {} };
// Message partagé : toujours en arabe puis en français, quelle que soit la langue du site
function deuxLangues(phrase, ...versetsCites) {
  const mettre = (s, nom) => s.replace(/\{(\d)\}/g, (_, k) => [nom, idx + 1, ...versetsCites][k]);
  return mettre(AR[phrase], sourates[idx][3]) + "\n" + mettre(phrase, sourates[idx][1]);
}
const titrePartage = () => sourates[idx][3] + " - " + sourates[idx][1];

/* ---------- Fenêtres ---------- */
// Anciens téléphones sans <dialog> : on ajoute nous-mêmes l'ouverture, la fermeture et le fond sombre
if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) {
  const fond = document.createElement("div"); fond.className = "fond-feuille"; fond.hidden = true; $("np").appendChild(fond);
  for (const d of document.querySelectorAll("dialog")) {
    d.classList.add("simulee");
    d.showModal = () => { d.setAttribute("open", ""); fond.hidden = false; fond.onclick = d.close; };
    d.close = () => { d.removeAttribute("open"); fond.hidden = true; };
  }
}
for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", e => {
  if (e.target === d || e.target.closest("[data-fermer]")) d.close();
});
function remplirVersets(select, choisi) {
  select.innerHTML = versets().map((_, i) => `<option value="${i}">${i + 1}</option>`).join("");
  select.value = choisi;
}
// Le dernier verset ne peut pas être avant le premier
function lierPassage(de, a) {
  de.onchange = () => { if (+a.value < +de.value) a.value = de.value; };
  a.onchange = () => { if (+a.value < +de.value) de.value = a.value; };
}
lierPassage($("pDe"), $("pA"));
lierPassage($("shDe"), $("shA"));

/* ---------- Répéter : un verset au choix, une partie ou toute la sourate ; 1 fois, 3 fois ou à l'infini ---------- */
const reglagesRepeter = () => {
  const r = { rv: 1, rp: 0, pause: 0, ...lirePref("repeter", {}) };
  return r;
};
let choix = { quoi: "verset", rp: 0 };
function majRepeter() {
  for (const b of document.querySelectorAll("[data-quoi]")) b.setAttribute("aria-pressed", b.dataset.quoi === choix.quoi);
  for (const b of document.querySelectorAll("[data-fois]")) b.setAttribute("aria-pressed", +b.dataset.fois === choix.rp);
  $("pUnBloc").hidden = choix.quoi !== "verset";
  $("pChamps").hidden = choix.quoi !== "partie";
  $("pVersetBloc").hidden = choix.quoi === "verset";
}
function ouvrirRepeter() {
  const ici = Math.max(0, v), r = reglagesRepeter();
  choix = { quoi: r.quoi || (r.partie ? "partie" : "verset"), rp: r.rp };
  remplirVersets($("pUn"), ici);   // proposé d'office : le verset en cours
  remplirVersets($("pDe"), ici);
  remplirVersets($("pA"), Math.min(ici + 2, versets().length - 1));
  $("pVerset").value = r.rv; $("pPause").value = r.pause;
  $("pPlus").open = r.rv > 1 || r.pause > 0;   // une option déjà choisie reste visible
  majRepeter();
  $("dlgRepeter").showModal();
  $("dlgRepeter").scrollTop = 0;
}
for (const b of document.querySelectorAll("[data-quoi]")) b.onclick = () => { choix.quoi = b.dataset.quoi; majRepeter(); };
for (const b of document.querySelectorAll("[data-fois]")) b.onclick = () => { choix.rp = +b.dataset.fois; majRepeter(); };

$("outils").onclick = () => {
  majReglages();
  $("dlgOutils").showModal();
  $("dlgOutils").scrollTop = 0;
};
$("pGo").onclick = () => {
  const r = { quoi: choix.quoi, rp: choix.rp, rv: +$("pVerset").value, pause: +$("pPause").value };
  garder("repeter", r);
  $("dlgRepeter").close();
  if (r.quoi === "sourate") demarrerSeance(premier(), versets().length - 1, r);   // depuis la basmala
  else if (r.quoi === "partie") demarrerSeance(+$("pDe").value, +$("pA").value, r);
  else demarrerSeance(+$("pUn").value, +$("pUn").value, { ...r, rv: 1 });
};

/* ---------- Réglages : vitesse et taille du texte ---------- */
let vitesse = lirePref("vitesse", 1), zoom = lirePref("zoom", 1), vue = lirePref("vue", "tajwid");
function appliquerVitesse() { audio.defaultPlaybackRate = audio.playbackRate = vitesse; }
appliquerVitesse();
function majReglages() {
  for (const b of document.querySelectorAll("[data-vitesse]")) b.setAttribute("aria-pressed", +b.dataset.vitesse === vitesse);
  for (const b of document.querySelectorAll("[data-zoom]")) b.setAttribute("aria-pressed", +b.dataset.zoom === zoom);
  for (const b of document.querySelectorAll("[data-vue]")) b.setAttribute("aria-pressed", b.dataset.vue === vue);
  for (const e of document.querySelectorAll(".taille")) e.hidden = vue !== "texte";
  $("legende").hidden = !enTajwid();
}
for (const b of document.querySelectorAll("[data-vue]")) b.onclick = () => {
  vue = b.dataset.vue; garder("vue", vue); secours = false; majReglages(); afficherTexte(); surligner();
};
// Bulle sur la page : avec ou sans les couleurs du tajwid, sans changer de page
$("bulle").onclick = () => {
  vue = enTajwid() ? "mushaf" : "tajwid"; garder("vue", vue);
  toast(T(vue === "tajwid" ? "Tajwid en couleur" : "Page simple"), 1400);
  montrerPage(page, false);
};
for (const b of document.querySelectorAll("[data-vitesse]")) b.onclick = () => {
  vitesse = +b.dataset.vitesse; garder("vitesse", vitesse); appliquerVitesse(); majReglages();
};
for (const b of document.querySelectorAll("[data-zoom]")) b.onclick = () => {
  zoom = +b.dataset.zoom; garder("zoom", zoom); paginer(); majReglages();
};

/* ---------- Texte caché ---------- */
let cache = false;
function cacherTexte(oui) {
  cache = oui;
  $("texte").classList.toggle("cache", oui);
  vus.clear(); marquer();
  $("cacher").setAttribute("aria-pressed", oui);
  nommerCacher();
}
function nommerCacher() {
  for (const a of ["aria-label", "title"]) $("cacher").setAttribute(a, T(cache ? "Montrer le texte" : "Cacher le texte"));
}
$("cacher").onclick = () => {
  cacherTexte(!cache);
  if (cache) toast(T("Chaque verset réapparaît une fois lu. Touchez-le pour le voir avant."), 4500);
};
// Texte caché : un verset réapparaît quand sa récitation est finie
function montrerVerset(i) {
  if (cache) { vus.add(idx + ":" + i); marquer(); }
}
const lectureOuverte = () => !!(history.state && history.state.np);
/* ---------- Partage : #101 (sourate), #101-2 (verset), #101-2-5 (passage) ---------- */
const adresse = () => location.origin + location.pathname;
function lienVers(i, a, b) {
  return adresse() + "#" + (i + 1) + (a === undefined ? "" : "-" + (a + 1)) + (b === undefined || b === a ? "" : "-" + (b + 1));
}
function lireLien(hash = location.hash) {
  const m = /^#(\d{1,3})(?:-(\d{1,3}))?(?:-(\d{1,3}))?$/.exec(hash);
  if (!m || !QURAN[m[1] - 1]) return null;
  const n = QURAN[m[1] - 1].length, ok = x => x !== undefined && x >= 1 && x <= n;
  const a = ok(m[2]) ? m[2] - 1 : undefined, b = a !== undefined && ok(m[3]) && m[3] - 1 > a ? m[3] - 1 : undefined;
  return { i: m[1] - 1, a, b };
}
async function envoyer(titre, texte, url) {
  if (navigator.share) {
    try { return await navigator.share({ title: titre, text: texte, url }); }
    catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(texte + "\n" + url); toast(T("Copié : collez-le dans votre message"), 3200); }
  catch { prompt(T("Copiez ce lien :"), url); }
}
$("partager").onclick = () => {
  const ici = Math.max(0, v);
  $("shVerset").textContent = T("Le verset {0}", ici + 1);
  $("shVerset").dataset.i = ici;
  remplirVersets($("shDe"), seance ? Math.max(0, seance.a) : ici);
  remplirVersets($("shA"), seance ? seance.b : Math.min(ici + 4, versets().length - 1));
  $("dlgPartage").showModal();
};
$("shSourate").onclick = () => {
  $("dlgPartage").close();
  envoyer(titrePartage(), deuxLangues("Sourate {0} ({1}), à écouter et à réviser :"), lienVers(idx));
};
$("shVerset").onclick = () => {
  const i = +$("shVerset").dataset.i;
  $("dlgPartage").close();
  envoyer(titrePartage(), `${versets()[i]} ﴿${chiffres(i + 1)}﴾\n${deuxLangues("Sourate {0} ({1}), verset {2} :", i + 1)}`, lienVers(idx, i));
};
$("shPassage").onclick = () => {
  const a = +$("shDe").value, b = +$("shA").value;
  $("dlgPartage").close();
  envoyer(titrePartage(), deuxLangues(a === b ? "À apprendre : sourate {0} ({1}), verset {2} :" : "À apprendre : sourate {0} ({1}), versets {2} à {3} :", a + 1, b + 1), lienVers(idx, a, b));
};

// Un lien reçu s'ouvre au bon endroit, en pause : les navigateurs exigent un appui pour lancer le son
function ouvrirLien(l) {
  ouvrir(l.i, false);
  // Les versets envoyés tournent à l'infini, quels que soient les réglages de l'élève
  if (l.a !== undefined) demarrerSeance(l.a, l.b === undefined ? l.a : l.b, { rv: 1, rp: 0, pause: 0 }, false);
  message(l.b !== undefined ? T("Versets {0} à {1} à apprendre : touchez lecture.", l.a + 1, l.b + 1) : T("Touchez lecture pour écouter."));
}
// Le bouton « retour » du téléphone ferme la sourate au lieu de quitter le site
function noterOuverture(dejaOuvert) {
  const url = "#" + (idx + 1);
  if (dejaOuvert || lectureOuverte()) history.replaceState({ np: 1 }, "", url);
  else history.pushState({ np: 1 }, "", url);
}
addEventListener("popstate", () => {
  for (const d of document.querySelectorAll("dialog[open]")) d.close();
  const l = lireLien();
  if (l && (!lectureOuverte() || $("np").hidden)) {
    if (!lectureOuverte()) history.replaceState({ np: 1 }, "");
    ouvrirLien(l);
  } else if (!l) fermer();
});
