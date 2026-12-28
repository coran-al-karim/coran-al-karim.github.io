// Progression de l'élève : versets appris, passages en cours, objectifs, révision. Tout reste sur son appareil.
const lirePref = (cle, defaut) => { try { const x = JSON.parse(localStorage.getItem(cle)); return x === null ? defaut : x; } catch { return defaut; } };
const garder = (cle, valeur) => { try { localStorage.setItem(cle, JSON.stringify(valeur)); return true; } catch { return false; } };
const parId = id => document.getElementById(id);   // « $ » n'existe pas encore quand ce fichier se charge
const boutons = attribut => document.querySelectorAll(`[${attribut}]`);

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

/* ---------- Données, comptées à partir de 0 ----------
   su  = { sourate: [[premier, dernier], …] }        versets appris
   obj = [[sourate, premier, dernier, en cours], …]  objectifs ; en cours = 1 dès que l'élève a commencé
   rev = { "sourate-premier": jour }                 dernière révision */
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
const nbSus = (p, i, a = 0, b = NB_VERSETS[i] - 1) => p.su[i] ? savoir(p, i).slice(a, b + 1).filter(Boolean).length : 0;
const estSu = (p, [i, a, b]) => nbSus(p, i, a, b) === b - a + 1;
function noterSavoir(p, i, a, b, oui) {
  const l = [];
  savoir(p, i).fill(oui, a, b + 1).forEach((x, k) => {
    if (!x) return;
    const d = l[l.length - 1];
    if (d && d[1] === k - 1) d[1] = k; else l.push([k, k]);
  });
  if (l.length) p.su[i] = l; else delete p.su[i];
}
const objectif = (p, i, a, b) => p.obj.find(x => x[0] === i && x[1] === a && x[2] === b);
function ajouterObjectif(p, i, a, b, enCours = 0) {
  const o = objectif(p, i, a, b);
  if (o) o[3] = enCours; else p.obj.unshift([i, a, b, enCours]);
}
function garderProgression(p, dire) {
  const ok = garder("progression", p);
  if (dire || !ok) annoncer(T(ok ? dire : "Ce navigateur n’a pas pu enregistrer."));
  // On demande au navigateur de ne pas effacer ces notes (Firefox poserait une question à l'élève)
  if (ok && navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(() => {});
  rafraichir();
}
// On ne redessine que la page visible
let listeAJour = true;
function rafraichir() {
  afficherProgression();
  if (ongletVu === "sourates") liste(); else listeAJour = false;
}
// Lien du professeur ouvert : le passage est tout de suite en cours d'apprentissage
function objectifRecu(i, a, b) {
  const p = progression();
  if (estSu(p, [i, a, b])) return annoncer(T("Vous connaissez déjà ce passage"));
  const o = objectif(p, i, a, b);
  if (o && o[3]) return;
  ajouterObjectif(p, i, a, b, 1);
  garderProgression(p, "Ajouté à « En cours d’apprentissage »");
}
// L'élève lance la récitation d'un objectif : il passe « en cours »
function commencerObjectif(i, a, b) {
  const p = progression(), o = objectif(p, i, a, b);
  if (!o || o[3]) return;
  o[3] = 1; garderProgression(p);
}

/* ---------- Les 30 juz : [sourate, verset] où chacun commence (mushaf de Médine) ---------- */
const JUZ = [[1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41], [9, 93], [11, 6], [12, 53], [15, 1], [17, 1],
  [18, 75], [21, 1], [23, 1], [25, 21], [27, 56], [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1]];
// Les sourates (ou morceaux de sourates) d'un juz : [[sourate, premier, dernier], …]
const passagesJuz = JUZ.map(([s, ver], j) => {
  const [s2, v2] = JUZ[j + 1] || [115, 1], l = [];
  for (let i = s - 1; i < s2; i++) {
    const a = i === s - 1 ? ver - 1 : 0, b = i === s2 - 1 ? v2 - 2 : i < 114 ? NB_VERSETS[i] - 1 : -1;
    if (b >= a) l.push([i, a, b]);
  }
  return l;
});
const nomJuz = j => j === 29 ? T("Juz ‘Amma") : j === 28 ? T("Juz Tabarak") : j === 27 ? T("Juz Qad Sami‘a") : T("Juz {0}", j + 1);
const compteJuz = (p, j) => passagesJuz[j].reduce(([n, t], [i, a, b]) => [n + nbSus(p, i, a, b), t + b - a + 1], [0, 0]);

/* ---------- Page « Ma progression » ---------- */
const entiere = (i, a, b) => a === 0 && b === NB_VERSETS[i] - 1;
const nomPassage = (i, a, b) => T(entiere(i, a, b) ? "Toute la sourate" : a === b ? "Verset {0}" : "Versets {0} à {1}", a + 1, b + 1);
const FLECHE = '<svg class="fleche" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const jauge = (nom, n, sur, juz) => `<button class="jauge" data-juz="${juz}"><span><b>${nom}</b><em>${T("{0} sur {1} versets", n, sur)}</em></span><i><u style="width:${n ? Math.max(1.5, n / sur * 100) : 0}%"></u></i>${FLECHE}</button>`;
const LIRE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
function ligneObjectif(p, o) {
  const [i, a, b] = o, k = p.obj.indexOf(o);
  return `<li><button class="obj avec-lecture" data-go="${k}"><i>${LIRE}</i><span class="noms-obj"><b>${nomSourate(i)}</b><span>${nomPassage(i, a, b)}</span></span></button>` +
    `<button class="obj-ok" data-ok="${k}">${T("Je le connais")}</button><button class="obj-non" data-non="${k}" aria-label="${T("Retirer cet objectif")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>`;
}
function afficherProgression() {
  const p = progression();
  $("pastille").textContent = numero(p.obj.length); $("pastille").hidden = !p.obj.length;
  if (ongletVu !== "prog") return;   // le reste est dessiné quand la page s'ouvre
  const cours = p.obj.filter(o => o[3]), plusTard = p.obj.filter(o => !o[3]);
  $("progCours").innerHTML = cours.map(o => ligneObjectif(p, o)).join("");
  $("progEnCours").hidden = !cours.length;
  $("progApprendre").hidden = !p.obj.length;   // rien à apprendre : la partie n'apparaît pas
  $("progListe").innerHTML = plusTard.map(o => ligneObjectif(p, o)).join("");
  $("progPlusTard").hidden = !plusTard.length;

  // Une seule lecture des versets appris sert au résumé, aux barres et à la grille des juz
  const juz = JUZ.map((_, j) => compteJuz(p, j));
  const total = juz.reduce((x, c) => x + c[1], 0), tout = juz.reduce((x, c) => x + c[0], 0);
  const nbSourates = NB_VERSETS.filter((n, i) => nbSus(p, i) === n).length, nbJuz = juz.filter(c => c[0] === c[1]).length;
  $("progStats").innerHTML = !tout ? `<div><span>${T("Ajoutez d’abord ce que vous connaissez.")}</span></div>` : [["Versets", tout], ["Sourates", nbSourates], ["Juz", nbJuz]].map(([nom, n]) => `<div><b>${numero(n)}</b><span>${T(nom)}</span></div>`).join("");
  $("progJauges").innerHTML = jauge(T("Juz ‘Amma"), ...juz[29], 29) + jauge(T("Tout le Coran"), tout, total, -1);
  $("progGrille").innerHTML = juz.map(([n, t], j) => {
    const part = n ? Math.max(12, Math.floor(n / t * 100)) : 0;
    return `<button data-juz="${j}"${n === t ? ' class="complet"' : ""} style="background-size:100% ${part}%" aria-label="${nomJuz(j)}, ${T("{0} sur {1} versets", n, t)}">${numero(j + 1)}</button>`;
  }).join("");
  $("progAjout").className = tout ? "contour" : "plein-or";

  const connus = aReviser(), reste = resteDuJour(connus).length;
  $("progRevision").hidden = !connus.length;
  $("progAFaire").hidden = !connus.length && !p.obj.length;
  $("progReste").textContent = reste ? T("À réviser aujourd’hui : {0}", reste) : T("Tout est révisé aujourd’hui, bravo");
  $("progFait").style.width = connus.length ? (connus.length - reste) / connus.length * 100 + "%" : 0;
}
parId("progJauges").onclick = parId("progGrille").onclick = e => { const b = e.target.closest("button"); if (b) ouvrirSu(+b.dataset.juz); };
parId("progCours").onclick = parId("progListe").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  const p = progression(), d = b.dataset, o = p.obj[d.go || d.ok || d.non];
  if (!o) return afficherProgression();   // la liste a changé dans un autre onglet
  if (d.go) return aller(o[0], o[1], o[2]);
  if (d.ok) noterSavoir(p, o[0], o[1], o[2], true);
  p.obj = p.obj.filter(x => x !== o && !(d.ok && estSu(p, x)));
  garderProgression(p, d.ok ? "Bravo, objectif atteint" : "Objectif retiré");
};
addEventListener("storage", e => { if (e.key === "progression") rafraichir(); });

/* ---------- Noter un passage précis : appris, en cours, à apprendre ---------- */
let note = { partie: false, etat: "su" };
const versetsSus = l => l.map(([a, b]) => a === b ? T("{0}", a + 1) : T("{0} à {1}", a + 1, b + 1)).join(enArabe() ? "، " : ", ");
function majNote() {
  for (const b of boutons("data-etendue")) b.setAttribute("aria-pressed", (b.dataset.etendue === "partie") === note.partie);
  for (const b of boutons("data-etat")) b.setAttribute("aria-pressed", b.dataset.etat === note.etat);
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
  note = { partie: a !== undefined && !entiere(i, a, b), etat: "su" };
  versetsNote(a, b); majNote();
  $("dlgProg").showModal(); $("dlgProg").scrollTop = 0;
}
lierPassage(parId("progDe"), parId("progA"));
parId("progS").onchange = () => { versetsNote(); majNote(); };
for (const b of boutons("data-etendue")) b.onclick = () => { note.partie = b.dataset.etendue === "partie"; majNote(); };
for (const b of boutons("data-etat")) b.onclick = () => { note.etat = b.dataset.etat; majNote(); };
parId("progGo").onclick = () => {
  const p = progression(), i = +$("progS").value, a = note.partie ? +$("progDe").value : 0, b = note.partie ? +$("progA").value : NB_VERSETS[i] - 1;
  const su = note.etat === "su", aApprendre = note.etat === "obj" || note.etat === "cours";
  noterSavoir(p, i, a, b, su);
  if (aApprendre) ajouterObjectif(p, i, a, b, note.etat === "cours" ? 1 : 0);
  else p.obj = p.obj.filter(x => su ? !estSu(p, x) : !(x[0] === i && x[1] >= a && x[2] <= b));
  $("dlgProg").close();
  garderProgression(p, note.etat === "obj" ? "Ajouté à vos objectifs" : "Progression mise à jour");
  if ($("dlgSu").hasAttribute("open")) remplirSu();
};

/* ---------- Tout le Coran, juz par juz, avec un + à côté de ce qu'on connaît ---------- */
let juzOuvert = -1;   // -1 : la liste des 30 juz
const CROIX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
function ligneSu(p, [i, a, b]) {
  const n = nbSus(p, i, a, b), t = b - a + 1, cle = [i, a, b].join();
  const etat = n === t ? T("Appris") : n ? T("Appris : {0} sur {1}", n, t) : p.obj.some(o => o[0] === i && o[3] && o[1] <= b && o[2] >= a) ? T("En cours") : "";
  return `<button class="obj" data-detail="${cle}"><b>${numero(i + 1)}. ${nomSourate(i)}</b><span>${entiere(i, a, b) ? T("{0} versets", t) : nomPassage(i, a, b)}</span>${etat ? `<span class="etat">${etat}</span>` : ""}</button>` +
    `<button class="plus-su" data-plus="${cle}" aria-pressed="${n === t}" aria-label="${T("Je le connais")} : ${nomSourate(i)}">${n === t ? COCHE : CROIX}</button>`;
}
function ligneJuz(p, j) {
  const [n, t] = compteJuz(p, j), l = passagesJuz[j], [i, a] = l[0], [z, , b] = l[l.length - 1];
  const nom = (s, ver, bout) => nomSourate(s) + (ver === bout ? "" : " " + numero(ver + 1));
  return `<li><button class="jauge" data-juz="${j}"><span><b>${nomJuz(j)}</b><em>${n === t ? T("Appris") : T("{0} sur {1} versets", n, t)}</em></span><small>${T("De {0} à {1}", nom(i, a, 0), nom(z, b, NB_VERSETS[z] - 1))}</small>` +
    `<i><u style="width:${n ? Math.max(1.5, n / t * 100) : 0}%"></u></i>${FLECHE}</button></li>`;
}
function remplirSu() {
  const p = progression(), q = simple($("suCherche").value).replace(/^سوره /, "");
  const dansJuz = !q && juzOuvert >= 0;
  $("suTitre").hidden = $("suJuzTout").hidden = !dansJuz;
  $("suAide").hidden = !q && !dansJuz;
  if (dansJuz) {
    $("suNom").textContent = nomJuz(juzOuvert);
    const [n, t] = compteJuz(p, juzOuvert);
    $("suJuzTout").textContent = T(n === t ? "Tout retirer" : "Je connais tout ce juz");
  }
  $("suListe").innerHTML = q ? sourates.map(([num, tr, fr, ar], i) => [tr, fr, ar].some(x => simple(x).includes(q)) || String(num) === q ? `<li>${ligneSu(p, [i, 0, NB_VERSETS[i] - 1])}</li>` : "").join("") || `<li class="vide">${T("Aucune sourate trouvée")}</li>`
    : dansJuz ? passagesJuz[juzOuvert].map(x => `<li>${ligneSu(p, x)}</li>`).join("")
    : JUZ.map((_, k) => ligneJuz(p, 29 - k)).join("");   // les élèves commencent par la fin
}
function allerJuz(j) { juzOuvert = j; $("suCherche").value = ""; remplirSu(); $("dlgSu").scrollTop = 0; }
function ouvrirSu(j = -1) { allerJuz(j); $("dlgSu").showModal(); $("dlgSu").scrollTop = 0; }
function basculerSu(passages, oui) {
  const p = progression();
  for (const [i, a, b] of passages) noterSavoir(p, i, a, b, oui);
  if (oui) p.obj = p.obj.filter(x => !estSu(p, x));
  garderProgression(p, "Progression mise à jour");
}
parId("progAjout").onclick = () => ouvrirSu();
parId("suCherche").oninput = remplirSu;
parId("suRetour").onclick = () => allerJuz(-1);
parId("suJuzTout").onclick = () => { const [n, t] = compteJuz(progression(), juzOuvert); basculerSu(passagesJuz[juzOuvert], n < t); remplirSu(); };
parId("suListe").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.juz) return allerJuz(+b.dataset.juz);
  const x = (b.dataset.detail || b.dataset.plus).split(",").map(Number);
  if (b.dataset.detail) return ouvrirNote(...x);
  basculerSu([x], !estSu(progression(), x));
  remplirSu();
  const n = document.querySelector(`[data-plus="${b.dataset.plus}"]`); if (n) n.focus();
};

/* ---------- Réviser : du plus ancien au plus récent ---------- */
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
  $("revListe").innerHTML = aReviser().map(([i, a, b, j]) => `<li><button class="obj" data-rev="${i},${a},${b}"><b>${nomSourate(i)}</b><span>${nomPassage(i, a, b)}</span></button><span class="quand">${dernierJour(j)}</span></li>`).join("") ||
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
  else { noterSavoir(p, i, a, b, false); ajouterObjectif(p, i, a, b, 1); }
  $("dlgBilan").close();
  garderProgression(p, bien ? "Révision notée" : "Remis dans « En cours »");
  if (file && ++rang < file.length) return lancerRevision(file[rang][0], file[rang][1], file[rang][2]);
  ouvrirReviser();
}
parId("progRev").onclick = ouvrirReviser;
parId("progTout").onclick = toutReviser;
parId("revListe").onclick = e => {
  const b = e.target.closest("[data-rev]"); if (!b) return;
  const [i, a, z] = b.dataset.rev.split(",").map(Number);
  file = null; $("dlgRev").close(); aller(i, a, z, true);
};
parId("bilanOui").onclick = () => noterBilan(true);
parId("bilanNon").onclick = () => noterBilan(false);

/* ---------- Trois pages : les sourates, la progression, l'application ---------- */
let ongletVu = "sourates", hauteurListe = 0;
function montrerOnglet(nom) {
  if (nom === ongletVu) return;
  if (ongletVu === "sourates") hauteurListe = pageYOffset;
  ongletVu = nom;
  parId("accueil").className = nom === "sourates" ? "" : "autre-page vue-" + nom;
  for (const b of boutons("data-onglet")) if (b.dataset.onglet === nom) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  if (typeof $ !== "undefined") {   // au tout premier chargement, l'accueil s'en occupe
    if (nom === "prog") afficherProgression();
    if (nom === "sourates" && !listeAJour) { listeAJour = true; liste(); }
  }
  scrollTo(0, nom === "sourates" ? hauteurListe : 0);
}
const ongletNote = () => { const o = history.state && history.state.onglet; return o === "prog" || o === "appli" ? o : "sourates"; };
parId("onglets").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  const nom = b.dataset.onglet, ici = ongletNote();
  if (nom === "sourates") { if (ici !== nom) history.back(); else montrerOnglet(nom); return; }
  if (ici === "sourates") history.pushState({ onglet: nom }, ""); else history.replaceState({ onglet: nom }, "");
  montrerOnglet(nom);
};
// Bouton retour du téléphone : revient aux sourates
addEventListener("popstate", () => { if (!(history.state && history.state.np) && !/^#\d/.test(location.hash)) montrerOnglet(ongletNote()); });
if (!/^#\d/.test(location.hash)) montrerOnglet(ongletNote());
