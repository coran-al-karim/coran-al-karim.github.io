// Outils d'apprentissage : passage à répéter, texte caché, interrogation, enregistrement, partage, suivi.
// Tout ce qui est noté ici reste sur l'appareil de l'élève.
const lirePref = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch { return defaut; } };
const garder = (cle, valeur) => { try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch {} };
const nomSourate = i => sourates[i][enArabe() ? 3 : 1];

/* ---------- Fenêtres ---------- */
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

/* ---------- Répéter : le verset en cours ou une partie ; 1 fois, 3 fois ou à l'infini ---------- */
const reglagesRepeter = () => {
  const r = { rv: 1, rp: 0, pause: 0, ...lirePref("repeter", {}) };
  return r;
};
let choix = { partie: false, rp: 0 };
function majRepeter() {
  for (const b of document.querySelectorAll("[data-quoi]")) b.setAttribute("aria-pressed", (b.dataset.quoi === "partie") === choix.partie);
  for (const b of document.querySelectorAll("[data-fois]")) b.setAttribute("aria-pressed", +b.dataset.fois === choix.rp);
  $("pChamps").hidden = $("pVersetBloc").hidden = !choix.partie;
}
function ouvrirRepeter() {
  const ici = Math.max(0, v), r = reglagesRepeter();
  choix = { partie: !!r.partie, rp: r.rp };
  $("quoiVerset").textContent = T("Le verset {0}", ici + 1); $("quoiVerset").dataset.i = ici;
  remplirVersets($("pDe"), ici);
  remplirVersets($("pA"), Math.min(ici + 2, versets().length - 1));
  $("pVerset").value = r.rv; $("pPause").value = r.pause;
  majRepeter();
  $("dlgRepeter").showModal();
  $("dlgRepeter").scrollTop = 0;
}
for (const b of document.querySelectorAll("[data-quoi]")) b.onclick = () => { choix.partie = b.dataset.quoi === "partie"; majRepeter(); };
for (const b of document.querySelectorAll("[data-fois]")) b.onclick = () => { choix.rp = +b.dataset.fois; majRepeter(); };

$("outils").onclick = () => {
  majReglages(); majSuivi();
  $("dlgOutils").showModal();
  $("dlgOutils").scrollTop = 0;
};
$("pGo").onclick = () => {
  const r = { partie: choix.partie, rp: choix.rp, rv: +$("pVerset").value, pause: +$("pPause").value };
  garder("repeter", r);
  $("dlgRepeter").close();
  if (r.partie) demarrerSeance(+$("pDe").value, +$("pA").value, r);
  else demarrerSeance(+$("quoiVerset").dataset.i, +$("quoiVerset").dataset.i, { ...r, rv: 1 });
};

/* ---------- Réglages : vitesse et taille du texte ---------- */
let vitesse = lirePref("vitesse", 1), zoom = lirePref("zoom", 1), vue = lirePref("vue", "tajwid");
function appliquerVitesse() { audio.defaultPlaybackRate = audio.playbackRate = vitesse; }
appliquerVitesse();
function majReglages() {
  for (const b of document.querySelectorAll("[data-vitesse]")) b.setAttribute("aria-pressed", +b.dataset.vitesse === vitesse);
  for (const b of document.querySelectorAll("[data-zoom]")) b.setAttribute("aria-pressed", +b.dataset.zoom === zoom);
  $("sBoucle").setAttribute("aria-pressed", boucleS);
  for (const b of document.querySelectorAll("[data-vue]")) b.setAttribute("aria-pressed", b.dataset.vue === vue);
  for (const e of document.querySelectorAll(".taille")) e.hidden = vue !== "texte";
  $("legende").hidden = !enTajwid();
}
for (const b of document.querySelectorAll("[data-vue]")) b.onclick = () => {
  vue = b.dataset.vue; garder("vue", vue); secours = false; majReglages(); afficherTexte(); surligner();
};
for (const b of document.querySelectorAll("[data-vitesse]")) b.onclick = () => {
  vitesse = +b.dataset.vitesse; garder("vitesse", vitesse); appliquerVitesse(); majReglages();
};
for (const b of document.querySelectorAll("[data-zoom]")) b.onclick = () => {
  zoom = +b.dataset.zoom; garder("zoom", zoom); paginer(); majReglages();
};

/* ---------- Texte caché et interrogation ---------- */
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
// Un verset au hasard est récité, puis l'élève continue de mémoire
function interroger() {
  cacherTexte(true);
  const n = versets().length, i = Math.floor(Math.random() * Math.max(1, n - 1));
  montrerVerset(i);
  demarrerSeance(i, i, { rv: 1, rp: 1, pause: 0, test: true });
}
$("tester").onclick = () => { $("dlgOutils").close(); interroger(); };

/* ---------- S'enregistrer et se réécouter (rien n'est envoyé) ---------- */
let enregistreur = null, moiUrl = null, recDebut = 0, demandeMicro = 0;
const moi = new Audio();
const enregistre = () => enregistreur?.state === "recording";
function majRec() {
  const s = Math.floor((Date.now() - recDebut) / 1000);
  $("recGo").textContent = enregistre() ? T("Arrêter ({0})", fmt(s)) : T(moiUrl ? "Recommencer" : "Enregistrer ma voix");
  $("recGo").setAttribute("aria-pressed", enregistre());
  $("recMoi").disabled = !moiUrl || enregistre();
  $("recMoi").textContent = T(moi.paused ? "M’écouter" : "Pause");
}
$("recOuvrir").onclick = () => { $("dlgOutils").close(); $("rec").hidden = false; majRec(); };
$("recGo").onclick = async () => {
  if (enregistre()) return enregistreur.stop();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast(T("Ce navigateur ne permet pas de s’enregistrer"), 3200);
  arreterSeance(); audio.pause(); moi.pause();
  const demande = ++demandeMicro;
  let flux;
  try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { return toast(T("Le micro n’est pas autorisé"), 3200); }
  if (demande !== demandeMicro) return flux.getTracks().forEach(t => t.stop());
  const morceaux = [], r = enregistreur = new MediaRecorder(flux);
  r.ondataavailable = e => morceaux.push(e.data);
  r.onstop = () => {
    flux.getTracks().forEach(t => t.stop());
    clearInterval(majRec.t); libererEcran();
    if (enregistreur !== r) return;   // la barre a été fermée entre-temps
    if (moiUrl) URL.revokeObjectURL(moiUrl);
    moiUrl = URL.createObjectURL(new Blob(morceaux, { type: r.mimeType }));
    moi.src = moiUrl; majRec();
  };
  r.start(); recDebut = Date.now(); garderEcran();
  majRec.t = setInterval(majRec, 500); majRec();
};
$("recMoi").onclick = () => { if (moi.paused) { audio.pause(); moi.play().catch(() => {}); } else moi.pause(); };
moi.onplay = moi.onpause = moi.onended = majRec;
audio.addEventListener("play", () => { moi.pause(); if (enregistre()) enregistreur.stop(); });
function fermerRec() {
  demandeMicro++;
  const r = enregistreur; enregistreur = null;
  if (r?.state === "recording") r.stop();
  moi.pause(); moi.removeAttribute("src");
  if (moiUrl) URL.revokeObjectURL(moiUrl);
  moiUrl = null; $("rec").hidden = true;
}
$("recFin").onclick = fermerRec;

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
  remplirVersets($("shDe"), seance && !seance.test ? seance.a : ici);
  remplirVersets($("shA"), seance && !seance.test ? seance.b : Math.min(ici + 4, versets().length - 1));
  $("dlgPartage").showModal();
};
$("shSourate").onclick = () => {
  $("dlgPartage").close();
  envoyer(nomSourate(idx), T("Sourate {0} ({1}), à écouter et à réviser :", nomSourate(idx), idx + 1), lienVers(idx));
};
$("shVerset").onclick = () => {
  const i = +$("shVerset").dataset.i;
  $("dlgPartage").close();
  envoyer(nomSourate(idx), `${versets()[i]} ﴿${chiffres(i + 1)}﴾\n${T("Sourate {0} ({1}), verset {2} :", nomSourate(idx), idx + 1, i + 1)}`, lienVers(idx, i));
};
$("shPassage").onclick = () => {
  const a = +$("shDe").value, b = +$("shA").value;
  $("dlgPartage").close();
  envoyer(nomSourate(idx), T(a === b ? "À apprendre : sourate {0} ({1}), verset {2} :" : "À apprendre : sourate {0} ({1}), versets {2} à {3} :", nomSourate(idx), idx + 1, a + 1, b + 1), lienVers(idx, a, b));
};
$("partagerSite").onclick = () => envoyer(T("Révision du Coran"), T("Pour écouter, apprendre et réviser le Coran verset par verset :"), adresse());

// Un lien reçu s'ouvre au bon endroit, en pause : les navigateurs exigent un appui pour lancer le son
function ouvrirLien(l) {
  ouvrir(l.i, false);
  if (l.b !== undefined) demarrerSeance(l.a, l.b, reglagesRepeter(), false);
  else if (l.a !== undefined) allerVerset(l.a, false);
  message(l.b !== undefined ? T("Versets {0} à {1} à apprendre : touchez lecture.", l.a + 1, l.b + 1) : T("Touchez lecture pour écouter."));
}
// Le bouton « retour » du téléphone ferme la sourate au lieu de quitter le site
function noterOuverture(dejaOuvert) {
  const url = "#" + (idx + 1);
  if (dejaOuvert || history.state?.np) history.replaceState({ np: 1 }, "", url);
  else history.pushState({ np: 1 }, "", url);
}
addEventListener("popstate", () => {
  for (const d of document.querySelectorAll("dialog[open]")) d.close();
  const l = lireLien();
  if (l && (!history.state?.np || $("np").hidden)) {
    if (!history.state?.np) history.replaceState({ np: 1 }, "");
    ouvrirLien(l);
  } else if (!l) fermer();
});

/* ---------- Suivi : ce que l'élève indique lui-même ---------- */
let suivi = lirePref("suivi", {});
const JOUR = 864e5, minuit = t => new Date(t).setHours(0, 0, 0, 0);
function ilYA(t) {
  const j = Math.round((minuit(Date.now()) - minuit(t)) / JOUR);
  return j <= 0 ? T("aujourd’hui") : j === 1 ? T("hier") : ilYaJours(j);
}
function texteSuivi(num) {
  const s = suivi[num];
  return !s ? "" : s.e === "cours" ? T("En cours") : T("Apprise, révisée {0}", ilYA(s.r));
}
const apprises = () => Object.keys(suivi).filter(n => suivi[n].e === "su").map(Number);
// Sourates en cours d'abord, puis apprises, la plus ancienne révision en premier
function ordreSuivi() {
  return Object.keys(suivi).map(Number).sort((a, b) =>
    (suivi[a].e === "su") - (suivi[b].e === "su") || (suivi[a].e === "su" ? suivi[a].r - suivi[b].r : a - b)).map(n => n - 1);
}
function majSuivi() {
  const s = suivi[idx + 1];
  for (const b of document.querySelectorAll("[data-suivi]")) b.setAttribute("aria-pressed", (s?.e || "") === b.dataset.suivi);
  $("revisee").hidden = s?.e !== "su";
  $("suiviTxt").textContent = s?.e === "su" ? T("Dernière révision : {0}.", ilYA(s.r)) : T("Noté seulement sur cet appareil.");
}
for (const b of document.querySelectorAll("[data-suivi]")) b.onclick = () => {
  const e = b.dataset.suivi, num = idx + 1;
  if (!e) delete suivi[num]; else if (suivi[num]?.e !== e) suivi[num] = { e, r: Date.now() };
  garder("suivi", suivi); majSuivi(); liste();
};
$("revisee").onclick = () => { suivi[idx + 1].r = Date.now(); garder("suivi", suivi); majSuivi(); liste(); };
$("interrogeTout").onclick = () => {
  const l = apprises();
  if (!l.length) return;
  ouvrir(l[Math.floor(Math.random() * l.length)] - 1, false);
  interroger();
};
