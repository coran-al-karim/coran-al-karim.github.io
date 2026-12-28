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
function progression(p = lirePref("progression", {}) || {}) {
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

/* ---------- Les 60 hizb : [sourate, verset] où chacun commence. Deux hizb font un juz ---------- */
const HIZB = [[1, 1], [2, 75], [2, 142], [2, 203], [2, 253], [3, 15], [3, 93], [3, 171], [4, 24], [4, 88], [4, 148], [5, 27], [5, 82], [6, 36], [6, 111],
  [7, 1], [7, 88], [7, 171], [8, 41], [9, 34], [9, 93], [10, 26], [11, 6], [11, 84], [12, 53], [13, 19], [15, 1], [16, 51], [17, 1], [17, 99],
  [18, 75], [20, 1], [21, 1], [22, 1], [23, 1], [24, 21], [25, 21], [26, 111], [27, 56], [28, 51], [29, 46], [31, 22], [33, 31], [34, 24], [36, 28],
  [37, 145], [39, 32], [40, 41], [41, 47], [43, 24], [46, 1], [48, 18], [51, 31], [55, 1], [58, 1], [62, 1], [67, 1], [72, 1], [78, 1], [87, 1]];
const DEBUTS = []; NB_VERSETS.reduce((x, n, i) => { DEBUTS[i] = x; return x + n; }, 0);   // rang du premier verset de chaque sourate
function hizbSus(p) {   // un vrai/faux par hizb : tous ses versets sont-ils appris ?
  const t = [];
  NB_VERSETS.forEach((n, i) => { for (const x of savoir(p, i)) t.push(x); });
  const bornes = HIZB.map(([s, v]) => DEBUTS[s - 1] + v - 1).concat(t.length);
  return HIZB.map((_, h) => t.slice(bornes[h], bornes[h + 1]).every(Boolean));
}

/* ---------- Page « Ma progression » ---------- */
const entiere = (i, a, b) => a === 0 && b === NB_VERSETS[i] - 1;
const nomPassage = (i, a, b) => T(entiere(i, a, b) ? "Toute la sourate" : a === b ? "Verset {0}" : "Versets {0} à {1}", a + 1, b + 1);
const FLECHE = '<svg class="fleche" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const jauge = (nom, n, sur) => `<button class="jauge"><span><b>${nom}</b><em>${T("{0} sur {1} versets", n, sur)}</em></span><i><u style="width:${n ? Math.max(1.5, n / sur * 100) : 0}%"></u></i>${FLECHE}</button>`;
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

  const tout = NB_VERSETS.reduce((x, n, i) => x + nbSus(p, i), 0), total = NB_VERSETS.reduce((x, n) => x + n, 0);
  const nbSourates = NB_VERSETS.filter((n, i) => nbSus(p, i) === n).length;
  const hizb = hizbSus(p), nbHizb = hizb.filter(Boolean).length, nbJuz = hizb.filter((x, h) => h % 2 && x && hizb[h - 1]).length;
  $("progStats").innerHTML = !tout ? `<div><span>${T("Ajoutez d’abord ce que vous connaissez.")}</span></div>` : [["Versets", tout], ["Sourates", nbSourates], ["Hizb", nbHizb], ["Juz", nbJuz]].map(([nom, n]) => `<div><b>${numero(n)}</b><span>${T(nom)}</span></div>`).join("");
  $("progJauges").innerHTML = jauge(T("Tout le Coran"), tout, total);
  $("progAjout").className = tout ? "contour" : "plein-or";

  const connus = aReviser(), reste = resteDuJour(connus).length;
  $("progTout").disabled = $("progRev").disabled = !connus.length;
  $("progReste").textContent = !connus.length ? T("Ajoutez d’abord ce que vous connaissez.") : reste ? T("À réviser aujourd’hui : {0}", reste) : T("Tout est révisé aujourd’hui, bravo");
  afficherPlan(connus.length);
  afficherSauvegarde(p, tout);
  $("progFait").style.width = connus.length ? (connus.length - reste) / connus.length * 100 + "%" : 0;
}
parId("progJauges").onclick = e => { if (e.target.closest("button")) ouvrirSu(); };
parId("progCours").onclick = parId("progListe").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  const p = progression(), d = b.dataset, o = p.obj[d.go || d.ok || d.non];
  if (!o) return afficherProgression();   // la liste a changé dans un autre onglet
  if (d.go) return aller(o[0], o[1], o[2]);
  if (d.ok) noterSavoir(p, o[0], o[1], o[2], true);
  p.obj = p.obj.filter(x => x !== o && !(d.ok && estSu(p, x)));
  garderProgression(p, d.ok ? "Bravo, objectif atteint" : "Objectif retiré");
};
addEventListener("storage", e => { if (e.key === "progression" || e.key === "plan") rafraichir(); });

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

/* ---------- Tout le Coran en une liste, avec un + à côté de ce qu'on connaît ---------- */
const CROIX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
function ligneSu(p, [i, a, b]) {
  const n = nbSus(p, i, a, b), t = b - a + 1, cle = [i, a, b].join();
  const etat = n === t ? T("Appris") : n ? T("Appris : {0} sur {1}", n, t) : p.obj.some(o => o[0] === i && o[3] && o[1] <= b && o[2] >= a) ? T("En cours") : "";
  return `<button class="obj" data-detail="${cle}"><b>${numero(i + 1)}. ${nomSourate(i)}</b><span>${entiere(i, a, b) ? T("{0} versets", t) : nomPassage(i, a, b)}</span>${etat ? `<span class="etat">${etat}</span>` : ""}</button>` +
    `<button class="plus-su" data-plus="${cle}" aria-pressed="${n === t}" aria-label="${T("Je le connais")} : ${nomSourate(i)}">${n === t ? COCHE : CROIX}</button>`;
}
function remplirSu() {
  const p = progression(), q = simple($("suCherche").value).replace(/^سوره /, "");
  $("suListe").innerHTML = sourates.map(([num, tr, fr, ar], i) => {
    if (q && ![tr, fr, ar].some(x => simple(x).includes(q)) && String(num) !== q) return "";
    return `<li>${ligneSu(p, [i, 0, NB_VERSETS[i] - 1])}</li>`;
  }).join("") || `<li class="vide">${T("Aucune sourate trouvée")}</li>`;
}
function ouvrirSu() { $("suCherche").value = ""; remplirSu(); $("dlgSu").showModal(); $("dlgSu").scrollTop = 0; }
function basculerSu([i, a, b], oui) {
  const p = progression();
  noterSavoir(p, i, a, b, oui);
  if (oui) p.obj = p.obj.filter(x => !estSu(p, x));
  garderProgression(p, "Progression mise à jour");
}
parId("progAjout").onclick = () => ouvrirSu();
parId("suCherche").oninput = remplirSu;
parId("suListe").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.detail) return ouvrirNote(...d.detail.split(",").map(Number));
  const x = d.plus.split(",").map(Number);
  basculerSu(x, !estSu(progression(), x));
  const y = $("dlgSu").scrollTop;
  remplirSu(); $("dlgSu").scrollTop = y;
  const n = $("suListe").querySelector(`[data-plus="${d.plus}"]`); if (n) n.focus({ preventScroll: true });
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
let file = null, rang = 0;   // « Réviser tout ce que je connais » : les passages à enchaîner
const titreRevision = nom => file && file.length > 1 ? T("Révision {0} sur {1} : {2}", rang + 1, file.length, nom) : T("Révision : {0}", nom);
function toutReviser() {
  const l = aReviser(), r = resteDuJour(l);
  if (!l.length) return;
  partEnCours = null; file = r.length ? r : l; rang = 0;   // déjà tout révisé aujourd'hui : on recommence
  aller(file[0][0], file[0][1], file[0][2], true);
}
let choisis = [];   // passages cochés dans la fenêtre « Réviser »
function ouvrirReviser() {
  partEnCours = file = null; choisis = [];
  const l = aReviser();
  $("revListe").innerHTML = l.map(([i, a, b, j]) => `<li><button class="obj choix-rev" data-rev="${i},${a},${b}" aria-pressed="false"><span class="noms-obj"><b>${nomSourate(i)}</b><span>${nomPassage(i, a, b)}</span></span><span class="quand">${dernierJour(j)}</span><i>${COCHE}</i></button></li>`).join("") ||
    `<li class="vide">${T("Ajoutez d’abord ce que vous connaissez.")}</li>`;
  $("revTout").hidden = $("revBas").hidden = !l.length;
  majChoix();
  $("dlgRev").showModal(); $("dlgRev").scrollTop = 0;
}
function majChoix() {
  $("revGo").disabled = !choisis.length;
  $("revGo").textContent = choisis.length ? T("Réviser la sélection : {0}", choisis.length) : T("Choisissez une ou plusieurs sourates");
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
  // Une part du programme peut ne couvrir qu'un morceau : seul un passage revu en entier est daté
  if (bien) { for (const [x, y] of p.su[i] || []) if (a <= x && b >= y) p.rev[i + "-" + x] = jour(); }
  else { noterSavoir(p, i, a, b, false); ajouterObjectif(p, i, a, b, 1); }
  $("dlgBilan").close();
  garderProgression(p, bien ? "Révision notée" : "Remis dans « En cours »");
  if (file && ++rang < file.length) return lancerRevision(file[rang][0], file[rang][1], file[rang][2]);
  if (partEnCours !== null) { noterPart(partEnCours, true); partEnCours = file = null; return $("back").click(); }
  ouvrirReviser();
}
parId("progRev").onclick = ouvrirReviser;
parId("progTout").onclick = toutReviser;
parId("revTout").onclick = () => { $("dlgRev").close(); toutReviser(); };
parId("revListe").onclick = e => {
  const b = e.target.closest("[data-rev]"); if (!b) return;
  b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
  choisis = Array.from($("revListe").querySelectorAll("[aria-pressed=true]"), x => x.dataset.rev.split(",").map(Number));   // dans l'ordre de la liste
  majChoix();
};
parId("revGo").onclick = () => {
  if (!choisis.length) return;
  file = choisis.length > 1 ? choisis : null; rang = 0;
  const [i, a, z] = choisis[0];
  $("dlgRev").close(); aller(i, a, z, true);
};
parId("bilanOui").onclick = () => noterBilan(true);
parId("bilanNon").onclick = () => noterBilan(false);

/* ---------- Programme : tout ce qui est connu, partagé sur plusieurs jours, un peu après chaque prière ----------
   plan = { d: premier jour, n: nombre de jours, pr: prières choisies, parts: [[[sourate, premier, dernier], …], …], ok: { part: 1 } } */
const PRIERES = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"], DUREES = [7, 10, 15, 20, 30, 40, 60, 90];
const jourPlan = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4 - 108e5) / 864e5);   // la journée finit à 3 h du matin : Isha peut être révisé après minuit
let partEnCours = null;   // la part du programme que l'élève est en train de réviser
function lirePlan() {
  const x = lirePref("plan", null);
  return x && Array.isArray(x.parts) && Array.isArray(x.pr) && x.pr.length && x.parts.length === x.n * x.pr.length ? { ...x, ok: x.ok || {} } : null;
}
// Des parts de longueur proche, mesurées sur le texte et non sur le nombre de versets. Une petite sourate n'est pas coupée.
function partager(p, nb) {
  const poids = (i, a, b) => { let x = 0; for (let v = a; v <= b; v++) x += QURAN[i][v].length; return x; };
  const passages = Object.keys(p.su).map(Number).sort((x, y) => x - y).flatMap(i => p.su[i].map(([a, b]) => [i, a, b]));
  const total = passages.reduce((x, y) => x + poids(...y), 0);
  const tours = Math.max(1, Math.ceil(nb * Math.min(300, total) / total));   // peu de sourates connues : on les revoit plusieurs fois
  const cible = total * tours / nb, morceaux = [];
  for (const [i, a, b] of passages) {
    const w = poids(i, a, b), n = w <= cible * 0.6 ? 1 : Math.ceil(w / Math.max(cible / 4, 150));
    let debut = a, x = 0, k = 1;
    for (let v = a; v <= b; v++) {
      const l = QURAN[i][v].length; x += l;
      if (v === b || x + (QURAN[i][v + 1].length / 2) > k * w / n) { morceaux.push([i, debut, v, 0]); debut = v + 1; while (k * w / n <= x) k++; }
    }
  }
  for (const m of morceaux) m[3] = poids(m[0], m[1], m[2]);
  const parts = [], taille = morceaux.length * tours; let c = 0, somme = 0;
  for (let k = 0; k < nb; k++) {
    const part = [];
    do {
      const [i, a, b, w] = morceaux[c % morceaux.length], d = part[part.length - 1];
      somme += w; c++;
      if (d && d[0] === i && d[2] === a - 1) d[2] = b;
      else if (!part.some(x => x[0] === i && x[1] <= a && x[2] >= b)) part.push([i, a, b]);
    } while (c < taille && (k === nb - 1 || (taille - c > nb - 1 - k && somme + morceaux[c % morceaux.length][3] / 2 < (k + 1) * cible)));
    parts.push(part);
  }
  return { parts, tours };
}
const nomPart = part => part.map(([i, a, b]) => nomSourate(i) + (entiere(i, a, b) ? "" : " (" + nomPassage(i, a, b) + ")")).join(enArabe() ? "، " : ", ");
function lignePart(x, k, titre) {
  return `<li><button class="obj avec-lecture" data-part="${k}"><i>${LIRE}</i><span class="noms-obj"><b>${titre}</b><span>${nomPart(x.parts[k])}</span></span></button>` +
    `<button class="plus-su" data-fait="${k}" aria-pressed="${!!x.ok[k]}" aria-label="${T("C’est révisé")} : ${titre}">${COCHE}</button></li>`;
}
function afficherPlan(connu) {
  const x = lirePlan();
  $("planOuvrir").textContent = T(x ? "Modifier le programme" : "Créer mon programme");
  $("planOuvrir").className = x ? "lien" : "contour";
  $("planOuvrir").disabled = !x && !connu;
  if (!x) { $("planVue").innerHTML = `<p class="note">${T(connu ? "Révisez tout ce que vous connaissez en plusieurs jours, un peu après chaque prière." : "Ajoutez d’abord ce que vous connaissez.")}</p>`; return; }
  const m = x.pr.length, j = jourPlan() - x.d, titre = k => T("Après {0}", T(PRIERES[x.pr[k % m]]));
  if (j < 0) { $("planVue").innerHTML = `<p class="note">${T("Le programme commence demain.")}</p>`; return; }
  const ouvert = $("planVue").querySelector("details[open]"), fini = j >= x.n, debut = Math.min(j, x.n) * m;
  const passees = x.parts.map((_, k) => k).filter(k => k < debut);
  const faites = x.parts.filter((_, k) => x.ok[k] === 1).length, manquees = passees.filter(k => x.ok[k] !== 1);
  const rattraper = manquees.filter(k => !x.ok[k]), comptees = faites + manquees.length;
  const taux = Math.floor(faites / comptees * 100);   // ce qui reste à faire aujourd'hui ne compte pas encore
  $("planVue").innerHTML = `<p class="note">${fini ? T("Programme terminé") : T("Jour {0} sur {1}", j + 1, x.n)}</p>` +
    (comptees ? `<div class="assiduite"><b>${T("Assiduité")}</b><strong>${T("{0} %", taux)}</strong></div><div class="trait"><u style="width:${taux}%"></u></div>` +
      `<p class="note comptes"><span>${T("Fait : {0}", faites)}</span><span class="${manquees.length ? "manque" : ""}">${T("Manqué : {0}", manquees.length)}</span></p>` : "") +
    (fini ? "" : `<ul class="lignes">${x.pr.map((_, k) => lignePart(x, debut + k, titre(k))).join("")}</ul>`) +
    (rattraper.length ? `<details class="plus"${ouvert ? " open" : ""}><summary>${T("À rattraper : {0}", rattraper.length)}</summary><p class="note">${T("Rattraper aide à ne rien oublier, mais ne change pas l’assiduité.")}</p><ul class="lignes">` +
      rattraper.map(k => lignePart(x, k, T("Jour {0}", Math.floor(k / m) + 1) + (enArabe() ? "، " : ", ") + titre(k))).join("") + "</ul></details>" : "");
}
// 1 = fait le jour même, 2 = rattrapé après un jour manqué
function noterPart(k, oui) {
  const x = lirePlan(); if (!x || !x.parts[k]) return;
  if (!oui) delete x.ok[k]; else if (!x.ok[k]) x.ok[k] = Math.floor(k / x.pr.length) < jourPlan() - x.d ? 2 : 1;
  garder("plan", x); afficherProgression();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && lirePlan()) afficherProgression(); });   // le jour a pu changer
parId("planVue").onclick = e => {
  const b = e.target.closest("button"), x = lirePlan(); if (!b || !x) return;
  if (b.dataset.fait) {
    noterPart(b.dataset.fait, !x.ok[b.dataset.fait]);
    const n = $("planVue").querySelector(`[data-fait="${b.dataset.fait}"]`); if (n) n.focus({ preventScroll: true });
    return;
  }
  partEnCours = +b.dataset.part; file = x.parts[partEnCours]; rang = 0;
  aller(file[0][0], file[0][1], file[0][2], true);
};
let prieres = [0, 1, 2, 3, 4], debutPlan = 0;
function choisirDebut(n) { debutPlan = n; for (const b of $("planDebut").children) b.setAttribute("aria-pressed", +b.dataset.debut === n); }
parId("planDebut").onclick = e => { const b = e.target.closest("button"); if (b) choisirDebut(+b.dataset.debut); };
function majPlan() {
  $("planPrieres").innerHTML = PRIERES.map((q, k) => `<button data-priere="${k}" aria-pressed="${prieres.includes(k)}">${T(q)}</button>`).join("");
  $("planOk").disabled = !prieres.length;
  if (!prieres.length) { $("planEstime").textContent = T("Choisissez au moins une prière."); return; }
  if (moteur !== "pret") { $("planEstime").textContent = ""; return; }   // le texte du Coran arrive encore
  const p = progression(), nb = $("planJours").value * prieres.length, { parts, tours } = partager(p, nb);
  const versets = parts.reduce((x, l) => x + l.reduce((y, [, a, b]) => y + b - a + 1, 0), 0);
  $("planEstime").textContent = T("Environ {0} versets après chaque prière choisie.", Math.max(1, Math.round(versets / nb))) + (tours > 1 ? " " + T("Vous reverrez tout environ {0} fois.", tours) : "");
}
parId("planOuvrir").onclick = () => {
  const x = lirePlan();
  $("planJours").innerHTML = DUREES.map(n => `<option value="${n}">${T("{0} jours", n)}</option>`).join("");
  $("planJours").value = x ? x.n : 30;
  prieres = x ? x.pr.slice() : [0, 1, 2, 3, 4];
  const h = new Date().getHours(); choisirDebut(h >= 3 && h < 10 ? 0 : 1);   // en cours de journée, les prières déjà passées seraient manquées
  $("planRefaire").hidden = !x;
  $("planStop").hidden = !x;
  $("planOk").hidden = !Object.keys(progression().su).length;
  if ($("planOk").hidden) $("planEstime").textContent = T("Ajoutez d’abord ce que vous connaissez."); else majPlan();
  $("dlgPlan").showModal(); $("dlgPlan").scrollTop = 0;
};
parId("planJours").onchange = () => { if (!$("planOk").hidden) majPlan(); };
parId("planPrieres").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  const k = +b.dataset.priere;
  prieres = prieres.includes(k) ? prieres.filter(x => x !== k) : prieres.concat(k).sort();
  majPlan(); $("planPrieres").children[k].focus();
};
parId("planOk").onclick = function creer() {
  if (moteur === "echec") return location.reload();
  if (moteur !== "pret") { attendre(true); chargerMoteur(); return setTimeout(creer, 300); }
  const n = +$("planJours").value;
  const ok = garder("plan", { d: jourPlan() + debutPlan, n, pr: prieres, parts: partager(progression(), n * prieres.length).parts, ok: {} });
  $("dlgPlan").close(); annoncer(T(ok ? "Programme créé" : "Ce navigateur n’a pas pu enregistrer.")); afficherProgression();
};
parId("planStop").onclick = () => { try { localStorage.removeItem("plan"); } catch {} $("dlgPlan").close(); annoncer(T("Programme supprimé")); afficherProgression(); };

/* ---------- Sauvegarde : un petit fichier que l'élève garde ou s'envoie, puis rouvre sur un autre téléphone ---------- */
const dateCourte = ms => { const d = new Date(ms), z = n => ("0" + n).slice(-2); return z(d.getDate()) + "/" + z(d.getMonth() + 1) + "/" + d.getFullYear(); };
function fichierSauvegarde() {
  const d = Date.now(), nom = "revision-coran-" + dateCourte(d).split("/").reverse().join("-") + ".txt";   // .txt : accepté par toutes les messageries
  return new File([JSON.stringify({ site: "revision-coran", date: d, progression: progression(), plan: lirePlan() })], nom, { type: "text/plain" });
}
const peutEnvoyer = (() => { try { return !!navigator.canShare && navigator.canShare({ files: [new File(["x"], "x.txt", { type: "text/plain" })] }); } catch { return false; } })();
function afficherSauvegarde(p, tout) {
  const rien = !tout && !p.obj.length && !lirePlan(), le = lirePref("sauvegarde", 0);
  $("sauveEnvoyer").hidden = rien || !peutEnvoyer;
  $("sauveFichier").hidden = rien || (iphone && peutEnvoyer);   // iPhone : « Enregistrer dans Fichiers » est déjà dans la fenêtre d'envoi
  $("sauveDate").textContent = le ? T("Dernière sauvegarde : {0}", dateCourte(le)) : T("Pas encore de sauvegarde");
}
const noterSauvegarde = () => { garder("sauvegarde", Date.now()); afficherProgression(); };
function enregistrerFichier() {
  const f = fichierSauvegarde(), a = document.createElement("a");
  a.href = URL.createObjectURL(f); a.download = f.name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  noterSauvegarde(); annoncer(T("Fichier enregistré dans vos téléchargements"));
}
parId("sauveFichier").onclick = enregistrerFichier;
parId("sauveEnvoyer").onclick = () => navigator.share({ files: [fichierSauvegarde()] }).then(noterSauvegarde, e => { if (e.name !== "AbortError") enregistrerFichier(); });
// Le fichier peut venir de n'importe où : on ne garde que ce qui est exactement attendu
function lireSauvegarde(texte) {
  let x; try { x = JSON.parse(texte); } catch { return null; }
  if (!x || x.site !== "revision-coran" || !x.progression || typeof x.progression !== "object") return null;
  const q = progression(x.progression), p = { su: {}, rev: {}, obj: [] }, ent = Number.isInteger, l = x.plan;
  for (const i in q.su) for (const [a, b] of q.su[i]) if (NB_VERSETS[i] && ent(a) && ent(b)) noterSavoir(p, +i, a, b, true);
  for (const k in q.rev) if (/^\d+-\d+$/.test(k) && ent(q.rev[k])) p.rev[k] = q.rev[k];
  for (const [i, a, b, c] of q.obj) if (ent(i) && ent(a) && ent(b)) p.obj.push([i, a, b, c ? 1 : 0]);
  const passage = m => Array.isArray(m) && m.length > 2 && m.slice(0, 3).every(ent) && m[0] >= 0 && m[0] < 114 && m[1] >= 0 && m[1] <= m[2] && m[2] < NB_VERSETS[m[0]];
  let plan = null;
  if (l && ent(l.d) && ent(l.n) && l.n > 0 && Array.isArray(l.pr) && l.pr.length && l.pr.every(k => ent(k) && k >= 0 && k < 5) && Array.isArray(l.parts) && l.parts.length === l.n * l.pr.length && l.parts.every(t => Array.isArray(t) && t.length && t.every(passage))) {
    plan = { d: l.d, n: l.n, pr: l.pr, parts: l.parts.map(t => t.map(m => m.slice(0, 3))), ok: {} };
    for (const k in l.ok || {}) if (plan.parts[k] && (l.ok[k] === 1 || l.ok[k] === 2)) plan.ok[k] = l.ok[k];
  }
  return { p, plan, date: ent(x.date) ? x.date : Date.now() };
}
let recue = null;
parId("sauveOuvrir").onclick = () => $("sauveChoix").click();
parId("sauveChoix").onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader(), refus = () => annoncer(T("Ce fichier n’est pas une sauvegarde du site."));
  r.onerror = refus;
  r.onload = () => {
    recue = lireSauvegarde(r.result);
    if (!recue) return refus();
    $("sauveResume").textContent = T("Sauvegarde du {0}. Versets appris : {1}.", dateCourte(recue.date), NB_VERSETS.reduce((x, n, i) => x + nbSus(recue.p, i), 0));
    $("dlgSauve").showModal();
  };
  r.readAsText(f); e.target.value = "";   // le même fichier peut être choisi une seconde fois
};
parId("sauveOk").onclick = () => {
  $("dlgSauve").close(); if (!recue) return;
  if (recue.plan) garder("plan", recue.plan); else try { localStorage.removeItem("plan"); } catch {}
  garder("sauvegarde", recue.date);
  garderProgression(recue.p, "Progression restaurée"); recue = null;
};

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
