// Outils d'apprentissage : passage à répéter, texte caché, partage.
// Tout ce qui est noté ici reste sur l'appareil de l'élève.
// Message partagé : toujours en arabe puis en français, quelle que soit la langue du site
function deuxLangues(phrase, ...versetsCites) {
  const mettre = (s, nom) => s.replace(/\{(\d)\}/g, (_, k) => [nom, idx + 1, ...versetsCites][k]);
  return chiffres(mettre(AR[phrase], sourates[idx][3])) + "\n" + mettre(phrase, sourates[idx][1]);
}
const titrePartage = () => sourates[idx][3] + " - " + sourates[idx][1];

function remplirVersets(select, choisi) {
  select.innerHTML = versets().map((_, i) => `<option value="${i}">${numero(i + 1)}</option>`).join("");
  select.value = choisi;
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
$("progNp").onclick = () => {   // proposé d'office : le passage en cours
  $("dlgOutils").close();
  if (seance) ouvrirNote(idx, Math.max(0, seance.a), seance.b); else ouvrirNote(idx);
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
/* ---------- Partage : #101 (ouvrir la sourate), #101-0 (toute la sourate à apprendre), #101-2 (verset), #101-2-5 (passage) ---------- */
const adresse = () => location.origin + location.pathname;
function lienVers(i, a, b) {
  if (a !== undefined && entiere(i, a, b)) return adresse() + "#" + (i + 1) + "-0";
  return adresse() + "#" + (i + 1) + (a === undefined ? "" : "-" + (a + 1)) + (b === undefined || b === a ? "" : "-" + (b + 1));
}
function lireLien(hash = location.hash) {
  const m = /^#(\d{1,3})(?:-(\d{1,3}))?(?:-(\d{1,3}))?$/.exec(hash);
  if (!m || !QURAN[m[1] - 1]) return null;
  const n = QURAN[m[1] - 1].length, ok = x => x !== undefined && x >= 1 && x <= n;
  if (m[2] === "0" && !m[3]) return { i: m[1] - 1, a: 0, b: n - 1 };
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
let envoiTout = false;   // toute la sourate, ou une partie
function majPartage() {
  for (const b of boutons("data-envoi")) b.setAttribute("aria-pressed", (b.dataset.envoi === "tout") === envoiTout);
  $("shChamps").hidden = envoiTout;
  $("shPassage").textContent = T(envoiTout ? "Partager toute la sourate" : "Partager ce passage");
}
for (const b of boutons("data-envoi")) b.onclick = () => { envoiTout = b.dataset.envoi === "tout"; majPartage(); };
$("partager").onclick = () => {
  const ici = Math.max(0, v), fin = versets().length - 1, s = seance && !entiere(idx, Math.max(0, seance.a), seance.b) ? seance : null;
  $("shNom").textContent = T("Sourate {0} ({1})", nomSourate(idx), idx + 1);
  remplirVersets($("shDe"), s ? Math.max(0, s.a) : ici);
  remplirVersets($("shA"), s ? s.b : Math.min(ici + 4, fin));
  envoiTout = !!seance && !s; majPartage();   // proposé d'office : ce que l'on est en train de répéter
  $("dlgPartage").showModal(); $("dlgPartage").scrollTop = 0;
};
$("shPassage").onclick = () => {
  const a = envoiTout ? 0 : +$("shDe").value, b = envoiTout ? versets().length - 1 : +$("shA").value;
  $("dlgPartage").close();
  envoyer(titrePartage(), deuxLangues(entiere(idx, a, b) ? "À apprendre : toute la sourate {0} ({1}) :" : a === b ? "À apprendre : sourate {0} ({1}), verset {2} :" : "À apprendre : sourate {0} ({1}), versets {2} à {3} :", a + 1, b + 1), lienVers(idx, a, b));
};

// Un lien reçu s'ouvre au bon endroit, en pause : les navigateurs exigent un appui pour lancer le son
function ouvrirLien(l, jouer = false) {
  ouvrir(l.i, false);
  // Les versets envoyés tournent à l'infini, quels que soient les réglages de l'élève
  const toute = l.b !== undefined && entiere(l.i, l.a, l.b);   // la sourate entière commence par la basmala
  if (l.a !== undefined) demarrerSeance(toute ? premier() : l.a, l.b === undefined ? l.a : l.b, { rv: 1, rp: 0, pause: 0 }, jouer);
  if (jouer) return;   // objectif touché sur la première page
  if (l.a !== undefined) objectifRecu(l.i, l.a, l.b === undefined ? l.a : l.b);
  message(toute ? T("Toute la sourate à apprendre : touchez lecture.") : l.b !== undefined ? T("Versets {0} à {1} à apprendre : touchez lecture.", l.a + 1, l.b + 1) : T("Touchez lecture pour écouter."));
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
