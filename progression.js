// Progression de l'élève : versets appris et objectifs. Tout reste sur son appareil.
const lirePref = (cle, defaut) => { try { const x = JSON.parse(localStorage.getItem(cle)); return x === null ? defaut : x; } catch { return defaut; } };
const garder = (cle, valeur) => { try { localStorage.setItem(cle, JSON.stringify(valeur)); return true; } catch { return false; } };

/* ---------- Fenêtres ---------- */
// Anciens téléphones sans <dialog> : on ajoute nous-mêmes l'ouverture, la fermeture et le fond sombre
if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) {
  const fond = document.createElement("div"); fond.className = "fond-feuille"; fond.hidden = true; document.body.appendChild(fond);
  for (const d of document.querySelectorAll("dialog")) {
    d.classList.add("simulee");
    d.showModal = () => { d.setAttribute("open", ""); fond.hidden = false; fond.onclick = d.close; };
    d.close = () => { d.removeAttribute("open"); fond.hidden = !document.querySelector("dialog[open]"); };
  }
}
for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", e => {
  if (e.target === d || e.target.closest("[data-fermer]")) d.close();
});
// Le dernier verset ne peut pas être avant le premier
function lierPassage(de, a) {
  de.onchange = () => { if (+a.value < +de.value) a.value = de.value; };
  a.onchange = () => { if (+a.value < +de.value) de.value = a.value; };
}

/* ---------- Données : su = { sourate: [[premier, dernier], …] }, obj = [[sourate, premier, dernier], …], comptés à partir de 0 ---------- */
function progression() {
  const p = lirePref("progression", {}) || {};
  const bon = (i, a, b) => i >= 0 && i < 114 && a >= 0 && a <= b && b < NB_VERSETS[i];
  const su = {};
  for (const i in p.su || {}) if (Array.isArray(p.su[i])) su[i] = p.su[i].filter(x => Array.isArray(x) && bon(+i, x[0], x[1]));
  return { su, rev: p.rev && typeof p.rev === "object" ? p.rev : {}, obj: (Array.isArray(p.obj) ? p.obj : []).filter(x => Array.isArray(x) && bon(x[0], x[1], x[2])) };
}
function savoir(p, i) {   // un vrai/faux par verset
  const t = new Array(NB_VERSETS[i]).fill(false);
  for (const [a, b] of p.su[i] || []) t.fill(true, a, b + 1);
  return t;
}
const nbSus = (p, i) => p.su[i] ? savoir(p, i).filter(Boolean).length : 0;
const estSu = (p, [i, a, b]) => savoir(p, i).slice(a, b + 1).every(Boolean);
function noterSavoir(p, i, a, b, oui) {
  const l = [];
  savoir(p, i).fill(oui, a, b + 1).forEach((x, k) => {
    if (!x) return;
    const d = l[l.length - 1];
    if (d && d[1] === k - 1) d[1] = k; else l.push([k, k]);
  });
  if (l.length) p.su[i] = l; else delete p.su[i];
}
function ajouterObjectif(p, o) {
  if (!p.obj.some(x => x.join() === o.join())) p.obj.unshift(o);
}
function garderProgression(p, dire) {
  const ok = garder("progression", p);
  annoncer(T(ok ? dire : "Ce navigateur n’a pas pu enregistrer."));
  // On demande au navigateur de ne pas effacer ces notes (Firefox poserait une question à l'élève)
  if (ok && navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(() => {});
  afficherProgression(); liste();
}
// Lien du professeur ouvert : le passage devient un objectif
function objectifRecu(i, a, b) {
  const p = progression(), o = [i, a, b];
  if (estSu(p, o)) return annoncer(T("Vous connaissez déjà ce passage"));
  if (p.obj.some(x => x.join() === o.join())) return;
  ajouterObjectif(p, o);
  garderProgression(p, "Ajouté à vos objectifs");
}

/* ---------- Première page ---------- */
const nomPassage = (i, a, b) => T(a === 0 && b === NB_VERSETS[i] - 1 ? "Toute la sourate" : a === b ? "Verset {0}" : "Versets {0} à {1}", a + 1, b + 1);
function afficherProgression() {
  const p = progression();
  let tout = 0, amma = 0, totalAmma = 0;
  NB_VERSETS.forEach((n, i) => { const s = nbSus(p, i); tout += s; if (i >= 77) { amma += s; totalAmma += n; } });
  const total = NB_VERSETS.reduce((x, y) => x + y, 0);
  const jauge = (nom, n, sur) => `<div class="jauge"><span>${T(nom)}</span><span>${T("{0} sur {1} versets", n, sur)}</span><i><b style="width:${n ? Math.max(1.5, n / sur * 100) : 0}%"></b></i></div>`;
  $("progJauges").innerHTML = jauge("Juz ‘Amma", amma, totalAmma) + jauge("Tout le Coran", tout, total);
  const connus = aReviser(), reste = resteDuJour(connus).length;
  $("progReste").textContent = !connus.length ? T("Ajoutez d’abord ce que vous connaissez.") : reste ? T("À réviser aujourd’hui : {0}", reste) : T("Tout est révisé aujourd’hui, bravo");
  $("progTout").disabled = $("progRev").disabled = !connus.length;
  $("pastille").textContent = numero(p.obj.length); $("pastille").hidden = !p.obj.length;
  $("progListe").innerHTML = p.obj.map(([i, a, b], k) => `<li><button class="obj" data-go="${k}"><b>${nomSourate(i)}</b><span>${nomPassage(i, a, b)}</span></button>` +
    `<button class="obj-ok" data-ok="${k}">${T("Je le connais")}</button><button class="obj-non" data-non="${k}" aria-label="${T("Retirer cet objectif")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>`).join("") ||
    `<li class="vide">${T("Ouvrez le lien envoyé par votre professeur : le passage s’ajoute ici.")}</li>`;
}
document.getElementById("progListe").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  const p = progression(), d = b.dataset, o = p.obj[d.go || d.ok || d.non];
  if (!o) return afficherProgression();   // la liste a changé dans un autre onglet
  if (d.go) return aller(o[0], o[1], o[2]);
  if (d.ok) noterSavoir(p, o[0], o[1], o[2], true);
  p.obj = p.obj.filter(x => x !== o && !(d.ok && estSu(p, x)));
  garderProgression(p, d.ok ? "Bravo, objectif atteint" : "Objectif retiré");
};
addEventListener("storage", e => { if (e.key === "progression") { afficherProgression(); liste(); } });

/* ---------- Noter ce qu'on connaît ou ce qu'on veut apprendre ---------- */
let note = { partie: false, etat: "su" };
function majNote() {
  for (const b of document.querySelectorAll("[data-etendue]")) b.setAttribute("aria-pressed", (b.dataset.etendue === "partie") === note.partie);
  for (const b of document.querySelectorAll("[data-etat]")) b.setAttribute("aria-pressed", b.dataset.etat === note.etat);
  $("progChamps").hidden = !note.partie;
  const l = progression().su[$("progS").value] || [];
  $("progEtat").textContent = l.length ? T("Versets appris : {0}", versetsSus(l)) : T("Rien n’est noté pour cette sourate");
}
function versetsNote(a = 0, b) {
  const n = NB_VERSETS[$("progS").value], o = Array.from({ length: n }, (_, k) => `<option value="${k}">${numero(k + 1)}</option>`).join("");
  $("progDe").innerHTML = $("progA").innerHTML = o;
  $("progDe").value = a; $("progA").value = b === undefined ? n - 1 : b;
}
function ouvrirNote(i = 0, a, b) {
  $("progS").innerHTML = sourates.map((s, k) => `<option value="${k}">${numero(s[0])}. ${nomSourate(k)}</option>`).join("");
  $("progS").value = i;
  note = { partie: a !== undefined && !(a === 0 && b === NB_VERSETS[i] - 1), etat: "su" };
  versetsNote(a, b); majNote();
  $("dlgProg").showModal(); $("dlgProg").scrollTop = 0;
}
{
  const e = id => document.getElementById(id);
  lierPassage(e("progDe"), e("progA"));
  e("progS").onchange = () => { versetsNote(); majNote(); };
  for (const b of document.querySelectorAll("[data-etendue]")) b.onclick = () => { note.partie = b.dataset.etendue === "partie"; majNote(); };
  for (const b of document.querySelectorAll("[data-etat]")) b.onclick = () => { note.etat = b.dataset.etat; majNote(); };
  e("progGo").onclick = () => {
    const p = progression(), i = +$("progS").value, a = note.partie ? +$("progDe").value : 0, b = note.partie ? +$("progA").value : NB_VERSETS[i] - 1;
    noterSavoir(p, i, a, b, note.etat === "su");
    if (note.etat === "obj") ajouterObjectif(p, [i, a, b]);
    else p.obj = p.obj.filter(x => note.etat === "su" ? !estSu(p, x) : !(x[0] === i && x[1] >= a && x[2] <= b));
    e("dlgProg").close();
    garderProgression(p, note.etat === "obj" ? "Ajouté à vos objectifs" : "Progression mise à jour");
    if (e("dlgSu").open || e("dlgSu").hasAttribute("open")) remplirSu();
  };
}

/* ---------- Toutes les sourates, avec un + à côté de celles qu'on connaît ---------- */
let listeSu = "tout";
const CROIX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
const versetsSus = l => l.map(([a, b]) => a === b ? T("{0}", a + 1) : T("{0} à {1}", a + 1, b + 1)).join(enArabe() ? "، " : ", ");
function ligneSu(p, i) {
  const n = nbSus(p, i), tout = n === NB_VERSETS[i];
  return `<button class="obj" data-detail="${i}"><b>${numero(i + 1)}. ${nomSourate(i)}</b><span>${tout ? T("Sourate apprise") : n ? T("Versets appris : {0}", versetsSus(p.su[i])) : T("{0} versets", NB_VERSETS[i])}</span></button>` +
    `<button class="plus-su" data-plus="${i}" aria-pressed="${tout}" aria-label="${T("Je le connais")} : ${nomSourate(i)}">${tout ? COCHE : CROIX}</button>`;
}
function remplirSu() {
  const p = progression(), q = simple($("suCherche").value).replace(/^سوره /, "");
  for (const b of document.querySelectorAll("[data-liste]")) b.setAttribute("aria-pressed", b.dataset.liste === listeSu);
  $("suListe").innerHTML = sourates.map(([num, tr, fr, ar], i) =>
    (listeSu === "amma" && num < 78) || (q && ![tr, fr, ar].some(x => simple(x).includes(q)) && String(num) !== q) ? "" : `<li>${ligneSu(p, i)}</li>`).join("") || `<li class="vide">${T("Aucune sourate trouvée")}</li>`;
}

/* ---------- Réviser : du plus ancien au plus récent ---------- */
// p.rev["sourate-premier verset"] = jour de la dernière révision
const jour = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
function dernierJour(j) {
  if (j === undefined) return T("Jamais révisé");
  const n = jour() - j;
  return n <= 0 ? T("Révisé aujourd’hui") : n === 1 ? T("Révisé hier") : T("Révisé il y a {0} jours", n);
}
// Tout ce qui est connu, le plus ancien d'abord : [sourate, premier, dernier, jour]
function aReviser() {
  const p = progression(), l = [];
  for (const i in p.su) for (const [a, b] of p.su[i]) l.push([+i, a, b, p.rev[i + "-" + a]]);
  return l.sort((x, y) => (x[3] || 0) - (y[3] || 0) || y[0] - x[0] || x[1] - y[1]);
}
const resteDuJour = l => l.filter(x => x[3] !== jour());
let file = null, rang = 0;   // « Tout réviser » : les passages à enchaîner
const titreRevision = nom => file ? T("Révision {0} sur {1} : {2}", rang + 1, file.length, nom) : T("Révision : {0}", nom);
function toutReviser() {
  const l = aReviser(), r = resteDuJour(l);
  if (!l.length) return;
  file = r.length ? r : l; rang = 0;   // déjà tout révisé aujourd'hui : on recommence
  aller(file[0][0], file[0][1], file[0][2], true);
}
function ouvrirReviser() {
  file = null;
  const l = aReviser();
  $("revListe").innerHTML = l.map(([i, a, b, j]) => `<li><button class="obj" data-rev="${i},${a},${b}"><b>${nomSourate(i)}</b><span>${nomPassage(i, a, b)}</span></button><span class="quand">${dernierJour(j)}</span></li>`).join("") ||
    `<li class="vide">${T("Ajoutez d’abord ce que vous connaissez.")}</li>`;
  $("dlgRev").showModal(); $("dlgRev").scrollTop = 0;
}
// Texte caché, en pause : l'élève récite, puis touche lecture ; chaque verset apparaît une fois lu
function lancerRevision(i, a, b) {
  ouvrir(i, false);
  demarrerSeance(a === 0 ? premier() : a, b, { rv: 1, pause: 0, rev: true }, false);
  message(T("Récitez de mémoire, puis touchez lecture pour vérifier."));
}
let bilan = null;
function bilanRevision(i, a, b) {
  bilan = [i, a, b];
  $("bilanNom").textContent = nomSourate(i) + (enArabe() ? "، " : ", ") + nomPassage(i, a, b);
  const reste = file ? file.length - rang - 1 : 0;
  $("bilanRang").textContent = reste ? T("Il en reste : {0}", reste) : "";
  $("dlgBilan").showModal();
}
function noterBilan(bien) {
  const p = progression(), [i, a, b] = bilan;
  if (bien) p.rev[i + "-" + a] = jour();
  else { noterSavoir(p, i, a, b, false); ajouterObjectif(p, bilan); }
  $("dlgBilan").close();
  garderProgression(p, bien ? "Révision notée" : "Ajouté à vos objectifs");
  if (file && ++rang < file.length) return lancerRevision(file[rang][0], file[rang][1], file[rang][2]);
  ouvrirReviser();
}
{
  const e = id => document.getElementById(id);
  e("progAjout").onclick = () => { e("suCherche").value = ""; remplirSu(); e("dlgSu").showModal(); e("dlgSu").scrollTop = 0; };
  e("suCherche").oninput = remplirSu;
  for (const b of document.querySelectorAll("[data-liste]")) b.onclick = () => { listeSu = b.dataset.liste; remplirSu(); };
  e("suListe").onclick = ev => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.detail) return ouvrirNote(+b.dataset.detail);
    const p = progression(), i = +b.dataset.plus, oui = nbSus(p, i) < NB_VERSETS[i];
    noterSavoir(p, i, 0, NB_VERSETS[i] - 1, oui);
    if (oui) p.obj = p.obj.filter(x => !estSu(p, x));
    garderProgression(p, "Progression mise à jour");
    const l = b.parentNode; l.innerHTML = ligneSu(progression(), i); l.lastChild.focus();
  };
  e("progRev").onclick = ouvrirReviser;
  e("progTout").onclick = toutReviser;
  e("revListe").onclick = ev => {
    const b = ev.target.closest("[data-rev]"); if (!b) return;
    const [i, a, z] = b.dataset.rev.split(",").map(Number);
    e("dlgRev").close(); aller(i, a, z, true);
  };
  e("bilanOui").onclick = () => noterBilan(true);
  e("bilanNon").onclick = () => noterBilan(false);
}

/* ---------- Deux pages : les sourates, et la progression ---------- */
let hauteurListe = 0;
function montrerOnglet(prog) {
  const c = document.getElementById("accueil").classList;
  if (c.contains("vue-prog") === prog) return;
  if (prog) hauteurListe = pageYOffset;
  if (prog) c.add("vue-prog"); else c.remove("vue-prog");
  for (const b of document.querySelectorAll("[data-onglet]")) if ((b.dataset.onglet === "prog") === prog) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  scrollTo(0, prog ? 0 : hauteurListe);
}
const surProg = () => !!(history.state && history.state.prog);
document.getElementById("onglets").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.onglet === "prog") { if (!surProg()) history.pushState({ prog: 1 }, ""); montrerOnglet(true); }
  else if (surProg()) history.back(); else montrerOnglet(false);
};
// Bouton retour du téléphone : de la progression vers les sourates
addEventListener("popstate", () => { if (!(history.state && history.state.np) && !/^#\d/.test(location.hash)) montrerOnglet(surProg()); });
if (surProg() && !/^#\d/.test(location.hash)) montrerOnglet(true);
