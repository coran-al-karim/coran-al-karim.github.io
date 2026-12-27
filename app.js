// Deux sources audio :
//  - "prof" : un fichier par sourate (audios.js), découpé par les débuts de versets ;
//  - "demo" : voix provisoire, un fichier par verset, pour les sourates sans enregistrement.
const DEMO = { nom: "Al-Husary", nomArabe: "محمود خليل الحصري", url: "https://everyayah.com/data/Husary_64kbps/" };

const $ = id => document.getElementById(id);
const audio = $("audio"), suivantAudio = new Audio();
suivantAudio.preload = "auto";

let idx = -1;        // sourate ouverte (0..113)
let v = 0;           // verset en cours (0 = premier) ; -1 = avant le verset 1 (basmala)
let mode = "demo";
let boucleS = false;
let calage = null;   // débuts notés pendant le calage
let seance = null;   // passage à répéter : { a, b, rv, rp, pause, test, nv, np }
let attente = null;  // silence laissé à l'élève pour réciter : { suite, timer }
let aPlacer = null;  // position à prendre dès que le fichier audio est prêt
const enLecture = () => !audio.paused || !!attente?.timer;
let aSuivre = true, filtre = "tout";
let page = 0, nbPages = 1, parts = {};   // parts[verset] = [[page, part du verset lue sur cette page], ...]

const ICONE = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'
};
const pad = (n, l) => String(n).padStart(l, "0");
const fmt = s => isFinite(s) ? pad(Math.floor(s / 60), 2) + ":" + pad(Math.floor(s % 60), 2) : "00:00";
const chiffres = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
const versets = () => QURAN[idx];
const aBasmala = i => i !== 0 && i !== 8;      // ni Al-Fatiha (c'est son verset 1) ni At-Tawba
const premier = () => aBasmala(idx) ? -1 : 0;

function calageLocal(num) {
  try { return JSON.parse(localStorage.getItem("calage-" + num)); } catch { return null; }
}
const illisibles = new Set();   // sourates dont l'enregistrement ne se lit pas sur cet appareil
function prof(num = idx + 1) {
  const p = AUDIOS_PROF[num];
  if (!p || illisibles.has(num)) return null;
  const debuts = calageLocal(num) || p.debuts || [];
  const cale = debuts.length === QURAN[num - 1].length;
  return { fichier: p.fichier, debuts, fin: p.fin, cale };
}
const cale = () => mode === "demo" || prof().cale;
const debutDe = i => i < 0 ? 0 : prof().debuts[i];
const finDe = i => {
  const p = prof();
  return i + 1 < p.debuts.length ? p.debuts[i + 1] : (p.fin || audio.duration || Infinity);
};

const nomDe = r => enArabe() ? r.nomArabe : r.nom;
// Recherche : on ignore majuscules, accents, voyelles arabes et formes de l'alif
const simple = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "").replace(/ٱ/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[‘’'`]/g, "").trim();

/* ---------- Accueil ---------- */
function liste() {
  const q = simple($("search").value).replace(/^سوره /, "");
  const ul = $("list");
  ul.innerHTML = "";
  const mien = filtre === "suivi", nbSu = apprises().length;
  $("interrogeTout").hidden = !mien || !nbSu;
  $("bilan").hidden = !mien || !nbSu;
  $("bilan").textContent = T("Sourates apprises : {0} sur 114. Les plus anciennes révisions sont en premier.", nbSu);
  (mien ? ordreSuivi() : sourates.map((_, i) => i)).forEach(i => {
    const [num, tr, fr, ar] = sourates[i];
    if (filtre === "amma" && num < 78) return;
    if (q && ![tr, fr, ar].some(x => simple(x).includes(q)) && String(num) !== q) return;
    const nb = T("{0} versets", QURAN[i].length);
    const li = document.createElement("li");
    li.innerHTML = `<button class="item${i === idx ? " joue" : ""}"><span class="num">${num}</span>
      <span class="noms">${enArabe() ? `<span class="tr titre-ar">${ar}</span><span class="fr">${nb}</span>` : `<span class="tr">${tr}</span><span class="fr">${fr}, ${nb}</span>`}${suivi[num] ? `<span class="etat">${texteSuivi(num)}</span>` : ""}</span>
      ${enArabe() ? "" : `<span class="ar" lang="ar" dir="rtl">${ar}</span>`}</button>`;
    li.firstChild.onclick = () => ouvrir(i);
    ul.appendChild(li);
  });
  if (!ul.children.length) ul.innerHTML = `<li class="vide">${T(mien && !q ? "Rien pour l’instant. Ouvrez une sourate, touchez « Outils », puis indiquez si elle est en cours ou apprise." : "Aucune sourate trouvée")}</li>`;
}

/* ---------- Texte ---------- */
function afficherTexte() {
  const t = $("flux");
  t.innerHTML = "";
  if (aBasmala(idx)) {
    const b = document.createElement("span");
    b.className = "v basmala"; b.dataset.i = -1; b.textContent = QURAN[0][0];
    t.appendChild(b);
  }
  versets().forEach((txt, i) => {
    const s = document.createElement("span");
    s.className = "v"; s.dataset.i = i; s.textContent = txt;
    const f = document.createElement("span");
    f.className = "fin"; f.textContent = " ﴿" + chiffres(i + 1) + "﴾";
    s.appendChild(f);
    t.append(s, " ");
  });
  aSuivre = true; page = 0;
  paginer();
}
// Le texte coule dans des colonnes de la taille du cadre : une colonne = une page
function paginer() {
  if (idx < 0 || $("np").hidden) return;
  // Une petite sourate qui déborde à peine est légèrement réduite pour tenir sur une page
  const tailles = versets().length <= 12 ? [1, .92, .84, .76] : [1];
  if (!tailles.some(k => decouper(k) === 1)) decouper(1);
  if (nbPages === 1) $("flux").style.height = "auto";
  montrerPage(aSuivre ? pageLue() : page, false);
}
function decouper(taille) {
  const f = $("flux"), cadre = $("texte");
  f.style.fontSize = taille * zoom + "em";
  const css = getComputedStyle(cadre), ligne = parseFloat(getComputedStyle(f).lineHeight);
  const h = cadre.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
  f.style.height = Math.max(1, Math.floor(h / ligne)) * ligne + 2 + "px";
  const z = f.getBoundingClientRect(), pas = z.width + parseFloat(getComputedStyle(f).columnGap);
  parts = {}; nbPages = 1;
  for (const el of f.children) {
    const larg = new Map(); let total = 0;
    for (const r of el.getClientRects()) {
      const p = Math.max(0, Math.floor((z.right - (r.left + r.right) / 2) / pas));
      larg.set(p, (larg.get(p) || 0) + r.width); total += r.width;
      nbPages = Math.max(nbPages, p + 1);
    }
    parts[el.dataset.i] = [...larg].map(([p, l]) => [p, l / total]);
  }
  return nbPages;
}
// Page où se trouve la récitation ; un long verset peut en couvrir plusieurs
function pageLue() {
  const l = parts[v] || [[0, 1]];
  if (l.length < 2) return l[0][0];
  const t = audio.currentTime || 0;
  let part = 0;
  if (mode === "demo") part = audio.duration ? t / audio.duration : 0;
  else if (v >= 0 && cale()) part = (t - debutDe(v)) / (finDe(v) - debutDe(v));
  let cumul = 0;
  for (const [p, x] of l) { cumul += x; if (part < cumul) return p; }
  return l[l.length - 1][0];
}
function montrerPage(p, anime = true) {
  page = Math.max(0, Math.min(p, nbPages - 1));
  const f = $("flux");
  f.style.transition = anime ? "" : "none";
  f.style.transform = `translateX(calc(${page} * (100% + var(--gouttiere))))`;
  clearTimeout(montrerPage.t);   // si le navigateur a gelé son animation, on termine sans elle
  montrerPage.t = setTimeout(() => { f.style.transition = "none"; }, 600);
  $("pages").style.visibility = nbPages > 1 ? "" : "hidden";
  $("pageNum").textContent = T("Page {0} / {1}", page + 1, nbPages);
  $("pgSuiv").disabled = page >= nbPages - 1;
  $("pgPrec").disabled = page <= 0;
}
function suivrePage() {
  if (!aSuivre) return;
  const p = pageLue();
  if (p === page) { suivrePage.d = 0; return; }
  if (cache && p === page + 1 && !audio.paused) {   // texte caché : le temps de voir le verset qui vient de réapparaître
    suivrePage.d = suivrePage.d || Date.now() + 1800;
    if (Date.now() < suivrePage.d) return;
  }
  suivrePage.d = 0;
  montrerPage(p);
}
// Page tournée à la main : on laisse lire, puis on revient à la récitation
function tournerPage(sens) {
  if (page + sens < 0 || page + sens >= nbPages) return;
  aSuivre = false; clearTimeout(tournerPage.t);
  tournerPage.t = setTimeout(() => { aSuivre = true; if (!audio.paused) suivrePage(); }, 6000);
  montrerPage(page + sens);
}
function surligner() {
  $("texte").querySelector(".v.on")?.classList.remove("on");
  const el = cale() || calage ? $("texte").querySelector(`.v[data-i="${v}"]`) : null;
  if (el) el.classList.add("on");
  if (cale() && !calage) try { localStorage.setItem("reprise", JSON.stringify([idx, Math.max(0, v)])); } catch {}
  etat();
}

/* ---------- Lecture ---------- */
function entete() {
  const [num, tr, fr, ar] = sourates[idx], p = prof();
  $("titre").textContent = ar;
  $("sousTitre").textContent = enArabe() ? `${num}. ${T("{0} versets", versets().length)}` : `${num}. ${tr}, ${fr}`;
  $("voix").textContent = T("Récitateur : {0}", nomDe(DEMO)); $("voix").hidden = !!p;   // le nom du professeur est sur l'accueil
  if ("mediaSession" in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: enArabe() ? ar : `${num}. ${tr}`, artist: p ? "" : nomDe(DEMO), album: T("Révision du Coran") });
}
function ouvrir(i, jouer = true) {
  const dejaOuvert = !$("np").hidden;
  arreterSeance(); audio.pause();
  if (i !== idx) fermerRec();
  idx = i; calage = null; aPlacer = null;
  const p = prof();
  mode = p ? "prof" : "demo";
  v = premier();
  entete();
  $("np").hidden = false; document.body.style.overflow = "hidden"; $("calage").hidden = true; $("lecteur").hidden = false;
  $("caler").hidden = !p || !["localhost", ""].includes(location.hostname) || !location.search.includes("caler");   // outil de réglage, pas pour les élèves
  message(p && !p.cale ? "Cette sourate n’est pas encore calée : touchez « Caler » pour synchroniser le texte." : "");
  afficherTexte();
  if (p) audio.src = p.fichier; else chargerVerset();
  surligner(); liste(); noterOuverture(dejaOuvert);
  if (jouer) lire();
}
function fermer() {
  if ($("np").hidden) return;
  if (calage) quitterCalage();
  arreterSeance(); fermerRec(); audio.pause();
  $("np").hidden = true; document.body.style.overflow = ""; $("toast").classList.remove("show");
  reprise(); liste();
}
const urlDemo = i => DEMO.url + (i < 0 ? "001001" : pad(idx + 1, 3) + pad(i + 1, 3)) + ".mp3";
function chargerVerset() {
  audio.src = urlDemo(v);
  if (v + 1 < versets().length) suivantAudio.src = urlDemo(v + 1);
}
function lire() {
  audio.play().catch(e => { if (e.name === "NotAllowedError") etat(); });
}
function allerVerset(i, jouer = true) {
  if (!cale()) return;
  i = Math.max(premier(), Math.min(i, versets().length - 1));
  if (seance) { if (seance.test || i < seance.a || i > seance.b) seance = null; else seance.nv = 0; }
  placer(i, jouer);
}
function placer(i, jouer = true) {
  annulerAttente();
  v = i; aSuivre = true;
  if (mode === "demo") chargerVerset(); else positionner(debutDe(v));
  surligner();
  if (jouer) lire();
}
function positionner(t) {
  if (audio.readyState < 1) aPlacer = t; else audio.currentTime = t;
}
audio.addEventListener("loadedmetadata", () => {
  if (aPlacer !== null) { audio.currentTime = aPlacer; aPlacer = null; }
});

/* ---------- Apprendre un passage : versets a à b, chacun rv fois, le tout rp fois (0 = sans fin) ---------- */
function demarrerSeance(a, b, r, jouer = true) {
  seance = { a, b, rv: r.rv, rp: r.rp || Infinity, pause: r.pause, test: r.test, nv: 0, np: 0 };
  placer(a, jouer);
}
function arreterSeance() { annulerAttente(); seance = null; etat(); }
function annulerAttente() { if (attente) { clearTimeout(attente.timer); attente = null; libererEcran(); } }
function finVerset() {
  const s = seance;
  let cible = v, fini = false;
  if (++s.nv >= s.rv) {
    s.nv = 0;
    if (v < s.b) cible = v + 1;
    else if (++s.np < s.rp) cible = s.a;
    else fini = true;
  }
  const suite = () => {
    annulerAttente();
    montrerVerset(v);
    if (!fini && cible !== v) {   // la partie recommence : on la cache de nouveau, sauf le verset qui vient d'être lu
      if (cible < v) for (let i = s.a; i < v; i++) montrerVerset(i, false);
      montrerVerset(cible, false);
    }
    if (fini) return finSeance();
    if (mode === "prof" && cible === v + 1 && !audio.paused) { v = cible; surligner(); }
    else if (mode === "demo" && cible === v) { aSuivre = true; audio.currentTime = 0; lire(); etat(); }
    else placer(cible);
  };
  if (!s.pause) return suite();
  const duree = mode === "demo" ? audio.duration : finDe(v) - debutDe(v);
  attente = { suite, timer: setTimeout(suite, duree * s.pause * 1000 / vitesse) };
  audio.pause(); etat();
}
function finSeance() {
  const test = seance.test;
  seance = null; audio.pause();
  if (test) {
    if (mode === "demo" && v < versets().length - 1) placer(v + 1, false);
    toast(T("À vous : récitez la suite, puis touchez lecture pour vérifier"), 5000);
  } else toast(T("Répétition terminée"), 3000);
  etat();
}
function finSourate() {
  if (boucleS) {
    if (cache) cacherTexte(true);
    v = premier();
    if (mode === "demo") chargerVerset(); else audio.currentTime = 0;
    surligner(); lire();
  } else if (idx < 113) {
    if (!cache) return ouvrir(idx + 1);
    const i = idx;   // texte caché : le dernier verset reste visible un instant
    setTimeout(() => { if (idx === i && audio.ended && !$("np").hidden) ouvrir(i + 1); }, 2500);
  }
}

audio.onended = () => {
  if (calage) return;
  if (seance) { if (!attente) finVerset(); return; }
  montrerVerset(v);
  if (mode === "demo" && v < versets().length - 1) { v++; chargerVerset(); surligner(); lire(); }
  else finSourate();
};
// Suivi fin (40 ms) : change de verset ou reboucle au bon moment sur un fichier de sourate entière
setInterval(() => {
  if (idx < 0 || $("np").hidden || audio.paused || audio.seeking || aPlacer !== null) return;
  if (mode === "prof" && !calage && cale()) {
    const t = audio.currentTime;
    if (seance) {
      if (t >= finDe(v) - .02) finVerset();
    } else {
      let n = -1;
      const d = prof().debuts;
      while (n + 1 < d.length && t >= d[n + 1] - .02) n++;
      if (n !== v) { if (n === v + 1 && t - d[n] < .5) montrerVerset(v); v = n; surligner(); }
    }
  }
  etat();
}, 40);
audio.onplay = audio.onpause = audio.onloadedmetadata = audio.onseeked = () => etat();
audio.onerror = () => {
  if (idx < 0) return;
  if (mode === "prof") {
    const s = seance, i = v, joue = !audio.paused;
    illisibles.add(idx + 1);
    ouvrir(idx, joue);
    if (s) demarrerSeance(s.a, s.b, { ...s, rp: s.rp === Infinity ? 0 : s.rp }, joue); else if (i > 0) allerVerset(i, joue);
    toast(T("Enregistrement illisible ici : récitation d’{0}", nomDe(DEMO)));
  } else message(T("La récitation a besoin d’Internet. Vérifiez la connexion puis relancez."));
};
audio.onplaying = () => { if (cale()) message(""); };

/* ---------- Écran allumé pendant la lecture, comme pour une vidéo ---------- */
let veille = null, demandeVeille = false;
const occupe = () => enLecture() || enregistre();
async function garderEcran() {
  if (!navigator.wakeLock || veille || demandeVeille || !occupe() || document.hidden) return;
  demandeVeille = true;
  try {
    const w = await navigator.wakeLock.request("screen");
    veille = w;
    w.addEventListener("release", () => { if (veille === w) veille = null; });
    if (!occupe()) libererEcran();
  } catch {}   // refusé, par exemple en économie d’énergie : la lecture continue quand même
  demandeVeille = false;
}
function libererEcran() {   // petit délai : entre deux versets, l’audio s’arrête un instant
  clearTimeout(libererEcran.t);
  libererEcran.t = setTimeout(() => { if (!occupe()) veille?.release(); }, 4000);
}
audio.addEventListener("playing", garderEcran);
audio.addEventListener("pause", libererEcran);
document.addEventListener("visibilitychange", garderEcran);   // le téléphone coupe la demande quand on quitte la page

/* ---------- Affichage ---------- */
function message(m) { $("msg").textContent = m; $("msg").hidden = !m; }
function icone(el, nom) { if (el.dataset.i !== nom) { el.dataset.i = nom; el.innerHTML = ICONE[nom]; el.setAttribute("aria-label", T(nom === "play" ? "Lecture" : "Pause")); } }
function etat() {
  if (idx < 0) return;
  const n = versets().length, d = audio.duration || 0, t = audio.currentTime || 0;
  icone($("play"), enLecture() ? "pause" : "play");
  const pct = mode === "prof" ? (d ? t / d : 0) : Math.max(0, (v + (d ? t / d : 0)) / n);
  $("plein").style.width = $("point").style.left = Math.min(100, pct * 100) + "%";
  $("pos").textContent = !cale() ? T("{0} versets", n) : v < 0 ? T(aBasmala(idx) ? "Basmala" : "Début") : T("Verset {0} / {1}", v + 1, n);
  $("tps").textContent = fmt(t) + " / " + fmt(d);
  $("vBoucleTxt").textContent = attente ? T("À vous de réciter…")
    : !seance ? T("Répéter") : seance.test ? T("Écoutez bien…") : texteRepetition(seance);
  $("vBoucleFin").hidden = !seance;
  $("vBoucle").setAttribute("aria-pressed", !!seance);
  for (const b of ["vBoucle", "vPrec", "vSuiv"]) $(b).disabled = !cale();
  if (!audio.paused || !audio.seeking) suivrePage();
}
function texteRepetition(s) {
  const quoi = s.a === s.b ? T("Verset {0}", s.a + 1) : T("Versets {0} à {1}", s.a + 1, s.b + 1);
  return s.rp !== Infinity ? T("{0}, {1} sur {2}", quoi, s.np + 1, s.rp) : s.np ? T("{0}, {1}e fois", quoi, s.np + 1) : T("{0}, 1re fois", quoi);
}
function toast(m, duree = 2200) {
  $("toast").textContent = m; $("toast").classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => $("toast").classList.remove("show"), duree);
}

/* ---------- Commandes ---------- */
$("search").oninput = liste;
$("back").onclick = () => history.state?.np ? history.back() : fermer();
$("play").onclick = () => {
  if (attente?.timer) { clearTimeout(attente.timer); attente.timer = null; libererEcran(); etat(); }
  else if (attente) attente.suite();
  else if (audio.paused) lire(); else audio.pause();
};
$("sSuiv").onclick = () => idx < 113 && ouvrir(idx + 1);
$("sPrec").onclick = () => idx > 0 && ouvrir(idx - 1);
$("vPrec").onclick = () => allerVerset(v - 1);
$("vSuiv").onclick = () => allerVerset(v + 1);
$("vBoucle").onclick = () => {
  if (seance) { arreterSeance(); return toast(T("Répétition arrêtée")); }
  ouvrirRepeter();
};
$("sBoucle").onclick = () => { boucleS = !boucleS; majReglages(); };
$("texte").onclick = e => {
  const s = e.target.closest(".v");
  if (!s || calage || getSelection().toString()) return;
  if (cache && s.dataset.i >= 0) s.classList.toggle("vu"); else allerVerset(+s.dataset.i);
};
// Tourner les pages : boutons, glissement du doigt, molette, flèches du clavier (sens de lecture arabe)
$("pgSuiv").onclick = () => tournerPage(1);
$("pgPrec").onclick = () => tournerPage(-1);
{
  const t = $("texte"); let x0 = null, y0 = 0, molette = 0;
  t.addEventListener("touchstart", e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  t.addEventListener("touchend", e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) tournerPage(dx > 0 ? 1 : -1);
  }, { passive: true });
  t.addEventListener("wheel", e => {
    if (Date.now() - molette < 450 || Math.abs(e.deltaY) < 8) return;
    molette = Date.now(); tournerPage(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });
  t.addEventListener("keydown", e => {
    const s = { ArrowLeft: 1, PageDown: 1, ArrowRight: -1, PageUp: -1 }[e.key];
    if (s) { e.preventDefault(); tournerPage(s); }
  });
  new ResizeObserver(paginer).observe(t);
  document.fonts?.addEventListener("loadingdone", paginer);
}
$("barre").onclick = e => {
  if (!audio.duration) return;
  const r = $("barre").getBoundingClientRect(), f = Math.max(0, Math.min(.999, (e.clientX - r.left) / r.width));
  if (mode === "demo") return allerVerset(Math.floor(f * versets().length));
  arreterSeance(); aSuivre = true;
  audio.currentTime = f * audio.duration;
};

/* ---------- Calage : un appui au début de chaque verset ---------- */
$("caler").onclick = () => {
  arreterSeance(); calage = []; v = -1;
  $("lecteur").hidden = true; $("calage").hidden = false;
  audio.currentTime = 0; surligner(); majCalage(); lire();
};
function majCalage() {
  const n = calage.length;
  $("calAide").textContent = "Écoutez, et appuyez à l’instant où le récitateur commence le verset indiqué.";
  $("calTap").textContent = `Début du verset ${n + 1} / ${versets().length}`;
  $("calAnnuler").disabled = !n;
}
$("calTap").onclick = () => {
  calage.push(+audio.currentTime.toFixed(2)); v = calage.length - 1;
  if (calage.length === versets().length) {
    try { localStorage.setItem("calage-" + (idx + 1), JSON.stringify(calage)); } catch {}
    AUDIOS_PROF[idx + 1].debuts = calage;
    quitterCalage(); toast("Sourate calée et enregistrée sur cet appareil");
  } else { surligner(); majCalage(); }
};
$("calAnnuler").onclick = () => {
  calage.pop(); v = calage.length - 1;
  audio.currentTime = calage.length ? calage[v] : 0;
  surligner(); majCalage(); lire();
};
function quitterCalage() {
  calage = null; $("calage").hidden = true; $("lecteur").hidden = false;
  message(prof().cale ? "" : "Calage non terminé : le texte n’est pas synchronisé.");
  if (prof().cale) allerVerset(0); else surligner();
}
$("calQuitter").onclick = quitterCalage;
