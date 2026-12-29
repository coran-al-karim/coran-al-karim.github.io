// Deux sources audio :
//  - "prof" : un fichier par sourate (audios.js), découpé par les débuts de versets ;
//  - "demo" : voix provisoire, un fichier par verset, pour les sourates sans enregistrement.
const DEMO = { nom: "Al-Husary", nomArabe: "محمود خليل الحصري", url: "https://everyayah.com/data/Husary_64kbps/" };

const audio = $("audio"), suivantAudio = new Audio();
suivantAudio.preload = "auto";

let v = 0;           // verset en cours (0 = premier) ; -1 = avant le verset 1 (basmala)
let mode = "demo";
let calage = null;   // débuts notés pendant le calage
let seance = null;   // passage à répéter : { a, b, rv, rp, pause, nv, np }
let attente = null;  // silence laissé à l'élève pour réciter : { suite, timer }
let aPlacer = null;  // position à prendre dès que le fichier audio est prêt
const enLecture = () => !audio.paused || !!(attente && attente.timer);
let aSuivre = true;
let page = 0, nbPages = 1, parts = {};   // parts[verset] = [[page, part du verset lue sur cette page], ...]

const ICONE = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'
};
const pad = (n, l) => String(n).padStart(l, "0");
const fmt = s => isFinite(s) ? pad(Math.floor(s / 60), 2) + ":" + pad(Math.floor(s % 60), 2) : "00:00";
const versets = () => QURAN[idx];
const aBasmala = i => i !== 0 && i !== 8;      // ni Al-Fatiha (c'est son verset 1) ni At-Tawba
const premier = () => aBasmala(idx) ? -1 : 0;

function calageLocal(num) {
  try { return JSON.parse(localStorage.getItem("calage-" + num)); } catch { return null; }
}
const illisibles = new Set();   // sourates dont l'enregistrement ne se lit pas sur cet appareil
// Même enregistrement, deux emballages : .ogg partout, .caf pour les iPhone et iPad qui ne lisent pas le .ogg
let emballage = audio.canPlayType("audio/ogg; codecs=opus") ? ".ogg" : ".caf";
function prof(num = idx + 1) {
  const p = AUDIOS_PROF[num];
  if (!p || illisibles.has(num)) return null;
  const debuts = calageLocal(num) || p.debuts || [];
  const cale = debuts.length === QURAN[num - 1].length;
  return { fichier: p.fichier.replace(".ogg", emballage), debuts, fin: p.fin, cale };
}
const cale = () => mode === "demo" || prof().cale;
const debutDe = i => i < 0 ? 0 : prof().debuts[i];
const finDe = i => {
  const p = prof();
  return i + 1 < p.debuts.length ? p.debuts[i + 1] : (p.fin || audio.duration || Infinity);
};

const nomDe = r => enArabe() ? r.nomArabe : r.nom;
/* ---------- Pages du mushaf de Médine : 15 lignes, une police par page (Quran.com) ----------
   Deux écritures : simple (mushaf.js) et avec les couleurs du tajwid (tajwid.js) */
const pageDe = QURAN.map(() => []);   // pageDe[sourate][verset] = numéro de page, 1 à 604
MUSHAF.forEach((p, n) => p.forEach(x => { pageDe[x[0] - 1][x[1] - 1] = n + 1; }));
let secours = false;   // la police de la page n'a pas pu être chargée : texte simple
const enMushaf = () => vue !== "texte" && !secours;
let format;            // police en couleurs que ce navigateur sait afficher ; null = aucune
const enTajwid = () => vue === "tajwid" && format !== null;
const adressePolice = (n, f) => `url(https://verses.quran.foundation/fonts/quran/hafs/${f ? "v4/" + f : "v2"}/woff2/p${n}.woff2)`;
const famille = n => (enTajwid() ? "tajwid" : "mushaf") + n;
const polices = {};    // polices[famille] : promesse, puis true une fois prête
function chargerPolice(n) {
  const k = famille(n);
  if (polices[k]) return polices[k];
  const f = new FontFace(k, adressePolice(n, enTajwid() && format));
  return polices[k] = f.load().then(() => { document.fonts.add(f); polices[k] = true; }, e => { delete polices[k]; throw e; });
}
// On dessine la basmala hors écran : des points colorés prouvent que le navigateur sait afficher ce format
async function detecterFormat() {
  const c = document.createElement("canvas"); c.width = 600; c.height = 160;
  const g = c.getContext("2d", { willReadFrequently: true });
  const SVG = "ot-svg/light";
  for (const f of ["colrv1", SVG]) {
    const p = new FontFace("essai-" + f.slice(0, 2), adressePolice(1, f));
    await p.load(); document.fonts.add(p);
    g.clearRect(0, 0, 600, 160); g.textAlign = "center"; g.font = "60px essai-" + f.slice(0, 2); g.fillText(BASMALA, 300, 100);
    const d = g.getImageData(0, 0, 600, 160).data;
    document.fonts.delete(p);
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 90) return format = f;
  }
  if (window.CSS && CSS.supports && CSS.supports("font-tech(color-SVG)")) return format = SVG;
  format = null;
  toast(T("Ce navigateur ne sait pas afficher les couleurs du tajwid"), 4000);
}
// Versets d'une page : [sourate, verset, ligne, nombre de signes, ligne, nombre...]
function versetsPage(n) {
  if (!enTajwid()) return MUSHAF[n - 1];
  const parLigne = TAJWID[n - 1];
  let l = 0, reste = 0;
  return MUSHAF[n - 1].map(([s, ver, ...m]) => {
    const r = [s, ver];
    for (let nb = m.reduce((a, x, k) => a + (k % 2 ? x : 0), 0); nb;) {
      while (!reste) reste = parLigne[l++];
      const pris = Math.min(nb, reste);
      r.push(l, pris); nb -= pris; reste -= pris;
    }
    return r;
  });
}
const signes = (debut, n) => String.fromCharCode(...Array.from({ length: n }, (_, k) => debut + k));
const SIGNE1 = 0xFC41, BASMALA = signes(SIGNE1, MUSHAF[0][0][3] - 1);   // le verset 1 d'Al-Fatiha, sans son numéro
let dessin = 0;
function dessinerPage(n) {
  const moi = ++dessin, detecter = enTajwid() && !format, attendues = [n, 1].filter(k => polices[famille(k)] !== true);
  if (!detecter && !attendues.length) return poserPage(n);
  $("flux").style.opacity = .25;
  const pret = detecter ? detecterFormat() : Promise.all(attendues.map(chargerPolice));
  pret.then(() => { if (moi === dessin && enMushaf()) detecter ? dessinerPage(n) : poserPage(n); }, () => {
    if (moi !== dessin || !enMushaf()) return;
    secours = true; afficherTexte(); surligner();
    toast(T("Page du mushaf indisponible sans Internet : texte simple"), 4000);
  });
}
function poserPage(n) {
  const f = $("flux"), nl = n < 3 ? 8 : 15, lignes = Array.from({ length: nl + 1 }, () => "");
  const titre = s => `<span class="cartouche">سورة ${sourates[s][3]}</span>`;
  let c = SIGNE1;
  for (const [num, ver, ...m] of versetsPage(n)) {
    const s = num - 1, i = ver - 1;
    if (!i) {   // début de sourate : son titre, puis la basmala
      const b = aBasmala(s) ? 1 : 0;
      if (b) lignes[m[0] - 1] = `<span class="v basmala" data-s="${s}" data-i="-1" style="font-family:${famille(1)}"><span class="t">${BASMALA}</span></span>`;
      if (m[0] - 1 - b >= 1) lignes[m[0] - 1 - b] = titre(s);
    }
    for (let k = 0; k < m.length; k += 2) {
      const fin = k + 2 === m.length, nb = m[k + 1] - fin;
      lignes[m[k]] += `<span class="v" data-s="${s}" data-i="${i}"><span class="t">${signes(c, nb)}${fin ? `<span class="fin">${signes(c + nb, 1)}</span>` : ""}</span></span>`;
      c += m[k + 1];
    }
  }
  const suite = n < 604 && versetsPage(n + 1)[0];   // titre écrit au bas de la page, la sourate commence à la suivante
  if (suite && suite[1] === 1 && suite[2] === 2 && aBasmala(suite[0] - 1)) lignes[nl] = titre(suite[0] - 1);
  f.innerHTML = lignes.slice(1).map(l => `<div class="ligne"><span>${l}</span></div>`).join("");
  f.style.fontFamily = famille(n); f.style.opacity = "";
  $("texteLu").textContent = MUSHAF[n - 1].map(x => QURAN[x[0] - 1][x[1] - 1] + " " + chiffres(x[1])).join(" ");
  ajusterPage(nl); marquer(); allumer(); lancerFeuille();
  for (const k of [n + 1, n - 1]) if (k > 0 && k < 605) Promise.resolve(chargerPolice(k)).catch(() => {});   // prêtes à être tournées
}
// La page entière tient dans le cadre ; si elle devenait trop petite pour être lue (téléphone couché), elle défile
function ajusterPage(nl) {
  const f = $("flux"), cadre = $("texte"), bulle = $("bulle");
  bulle.hidden = format === null; bulle.setAttribute("aria-pressed", enTajwid());
  cadre.style.padding = "";
  const css = getComputedStyle(cadre), bord = parseFloat(css.paddingRight), bordHaut = parseFloat(css.paddingTop);
  let larg = cadre.clientWidth - parseFloat(css.paddingLeft) - bord;
  let haut = cadre.clientHeight - bordHaut - parseFloat(css.paddingBottom);
  if (larg <= 0 || haut <= 0) return;
  f.style.fontSize = "20px";
  const em = Math.max(...[...f.querySelectorAll(".ligne>span")].map(e => e.getBoundingClientRect().width)) / 20 * 1.005;
  let t, h, defile;
  const calculer = () => {
    t = Math.min(larg / em, haut / (nl * 1.5)); h = Math.min(haut / nl, t * 1.95);
    defile = t < 13;
    if (defile) { t = Math.min(larg / em, 24); h = t * 1.75; }
  };
  calculer();
  // La bulle ne doit jamais couvrir un mot : s'il n'y a pas la place, on décale un peu le texte
  if (bulle.offsetWidth) {
    const b = bulle.getBoundingClientRect(), z = cadre.getBoundingClientRect();
    const cote = z.right - bord - b.left + 3, dessus = b.bottom - z.top - bordHaut + 1;
    if ((larg - em * t) / 2 < cote && (defile || (haut - nl * h) / 2 < dessus)) {
      if (defile) { larg -= cote; cadre.style.paddingRight = bord + cote + "px"; }
      else { haut -= dessus; cadre.style.paddingTop = bordHaut + dessus + "px"; }
      calculer();
    }
  }
  f.style.fontSize = t + "px";
  f.style.setProperty("--ligne", h + "px");
}

/* ---------- Texte ---------- */
const vus = new Set();   // texte caché : versets déjà réapparus, "sourate:verset"
const sourateDe = el => el.dataset.s === undefined ? idx : +el.dataset.s;
const cleV = el => sourateDe(el) + ":" + el.dataset.i;
function marquer() { for (const e of $("flux").querySelectorAll(".v")) e.classList.toggle("vu", vus.has(cleV(e))); }
function allumer() {
  const ici = idx + ":" + v, actif = cale() || calage;
  let premierOn = null;
  for (const e of $("flux").querySelectorAll(".v")) {
    const on = !!actif && cleV(e) === ici;
    e.classList.toggle("on", on);
    if (on) premierOn = premierOn || e;
  }
  const t = $("texte");
  if (premierOn && enMushaf() && t.scrollHeight > t.clientHeight + 2) {
    const r = premierOn.getBoundingClientRect(), z = t.getBoundingClientRect();
    t.scrollTo({ top: t.scrollTop + r.top - z.top - z.height * .3, behavior: "smooth" });
  }
}
function afficherTexte() {
  finirFeuille();
  const t = $("flux");
  t.innerHTML = "";
  t.removeAttribute("style"); $("texteLu").textContent = "";
  $("np").classList.toggle("mushaf", enMushaf()); $("texte").style.padding = "";
  $("texte").scrollTop = 0;
  if (enMushaf()) { aSuivre = true; page = 0; return paginer(); }
  dessin++;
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
  marquer();
  aSuivre = true; page = 0;
  paginer();
}
// Le texte coule dans des colonnes de la taille du cadre : une colonne = une page
function paginer() {
  if (idx < 0 || $("np").hidden) return;
  if (feuille && feuille.tenue) { feuille.refaire = true; return; }   // la page est entre les doigts
  if (enMushaf()) {
    const p = pageDe[idx];
    nbPages = p[p.length - 1] - p[0] + 1;
    parts = { "-1": [[0, 1]] }; p.forEach((n, i) => { parts[i] = [[n - p[0], 1]]; });
    return montrerPage(aSuivre ? pageLue() : page, false);
  }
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
  const avant = page;
  page = enMushaf() ? Math.max(1 - pageDe[idx][0], Math.min(p, 604 - pageDe[idx][0])) : Math.max(0, Math.min(p, nbPages - 1));
  boutonsPage();
  if (anime && page !== avant) prendreFeuille(page > avant ? 1 : -1);
  if (enMushaf()) {
    const n = pageDe[idx][0] + page;
    $("pages").style.visibility = "";
    $("pageNum").textContent = T("Page {0}", n);
    return dessinerPage(n);
  }
  $("flux").style.transform = `translateX(calc(${page} * (100% + var(--gouttiere))))`;
  lancerFeuille();
  $("pages").style.visibility = "";
  $("pageNum").textContent = T("Page {0} / {1}", page + 1, nbPages);
}
function suivrePage() {
  if (feuille && feuille.tenue) return;
  const p = pageLue();
  if (!aSuivre && p === page) aSuivre = true;   // la récitation et le lecteur sont de nouveau sur la même page
  $("retour").hidden = aSuivre || !(enLecture() || seance);
  if (!aSuivre) return;
  if (p === page) { suivrePage.d = 0; return; }
  if (cache && p === page + 1 && !audio.paused) {   // texte caché : le temps de voir le verset qui vient de réapparaître
    suivrePage.d = suivrePage.d || Date.now() + 1800;
    if (Date.now() < suivrePage.d) return;
  }
  suivrePage.d = 0;
  montrerPage(p);
}
// On peut tourner les pages d'un bout à l'autre du mushaf, même quand la sourate est finie
function peutTourner(sens) {
  if (enMushaf()) { const n = pageDe[idx][0] + page + sens; return n >= 1 && n <= 604; }
  return (page + sens >= 0 && page + sens < nbPages) || (!seance && idx + sens >= 0 && idx + sens < 114);
}
function boutonsPage() { $("pgSuiv").disabled = !peutTourner(1); $("pgPrec").disabled = !peutTourner(-1); }
// Page tournée à la main : la récitation continue, et un bouton ramène à la page récitée
function tournerPage(sens, effet = true) {
  finirFeuille();
  if (calage || !peutTourner(sens)) return;
  if (page + sens < 0 || page + sens >= nbPages) {
    // Une autre sourate s'ouvre : la feuille tourne seulement quand la bonne page est dessinée
    if (effet) prendreFeuille(sens);
    const f = prise; prise = null;
    if (!enMushaf()) {
      ouvrir(idx + sens, enLecture());
      if (sens < 0 && nbPages > 1 && audio.paused) { aSuivre = false; page = nbPages - 1; }
      prise = f; montrerPage(page, false);
      return;
    }
    if (!seance && !enLecture()) {   // rien n'est récité : la sourate de cette page devient la sourate ouverte
      const [s, ver] = MUSHAF[pageDe[idx][0] + page + sens - 1][0];
      ouvrir(s - 1, false);
      if (ver > 1) allerVerset(ver - 1, false);
      prise = f; montrerPage(pageLue(), false);
      return;
    }
  }
  aSuivre = false;
  montrerPage(page + sens, effet);
  suivrePage();
}
$("retour").onclick = () => { finirFeuille(); aSuivre = true; suivrePage.d = 0; montrerPage(pageLue()); suivrePage(); };

/* ---------- La feuille se tourne comme dans un livre : pli, dos du papier et ombres ----------
   La reliure est à droite. Page suivante : la feuille se soulève à gauche et passe à droite ; page précédente : elle revient.
   Le site dessine tout de suite la nouvelle page ; la feuille n'est qu'une copie posée par-dessus, sans effet sur la lecture. */
let feuille = null, prise = null, lenteurs = 0;   // la feuille en mouvement ; la copie de l'ancienne page, prise avant le changement
// Téléphone trop lent (moins de 11 images par seconde, deux fois) : on tourne les pages sans effet
const sansEffet = window.matchMedia ? matchMedia("(prefers-reduced-motion:reduce)") : { matches: false };
const effetPossible = () => lenteurs < 2 && !document.hidden && !sansEffet.matches && !$("np").hidden && !!$("flux").firstChild;
function copierPage() {
  const t = $("texte"), c = t.cloneNode(true);
  for (const x of [c, ...c.querySelectorAll("[id]")]) x.removeAttribute("id");
  c.removeAttribute("tabindex"); c.querySelector(".lecteur-ecran").remove();
  c.style.width = t.offsetWidth + "px"; c.style.height = t.offsetHeight + "px";
  return { c, y: t.scrollTop };
}
function prendreFeuille(sens) { prise = effetPossible() ? { ...copierPage(), sens } : null; }
function lancerFeuille() {
  if (!prise) return;
  const p = prise; prise = null;
  finirFeuille();
  creerFeuille(p, p.sens);
  animerFeuille(p.sens > 0, 720, k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, undefined, $("texte").offsetWidth * .24);
}
function creerFeuille(ancienne, sens, haut = false) {
  const t = $("texte"), W = t.offsetWidth, H = t.offsetHeight, D = W + H;
  const el = document.createElement("div"); el.className = "tourne"; el.setAttribute("aria-hidden", "true");
  el.style.cssText = `left:${t.offsetLeft}px;top:${t.offsetTop}px;width:${W}px;height:${H}px`;
  el.innerHTML = '<div class="ombre-pli"></div><div class="pli"><div class="dos"></div><div class="rond-pli"></div></div>';
  const [ombre, pli] = el.children, [dos, rond] = pli.children, dessus = sens > 0 ? ancienne : copierPage();
  if (sens < 0) el.insertBefore(ancienne.c, ombre);   // l'ancienne page reste dessous, la précédente revient par-dessus
  pli.insertBefore(dessus.c, dos);
  for (const x of [ombre, pli]) { x.style.top = -D + "px"; x.style.height = 2 * D + "px"; x.style.transformOrigin = `0 ${D}px`; }
  pli.style.width = D + "px"; dos.style.width = W + "px"; dos.style.height = H + "px";
  for (const x of [dessus.c, dos]) { x.style.top = D + "px"; x.style.transformOrigin = "0 0"; }
  t.parentNode.appendChild(el);
  ancienne.c.scrollTop = ancienne.y; dessus.c.scrollTop = dessus.y;
  feuille = { el, ombre, pli, dos, rond, page: dessus.c, W, H, sens, haut, px: 0, py: 0, tenue: false };
  plier(sens > 0 ? 0 : 2 * W, haut ? 0 : H);
}
// Le coin de la feuille est amené au point (px, py) : le papier se plie à mi-chemin, comme une vraie feuille.
// Il reste attaché à la reliure : le coin ne peut pas s'en éloigner plus que la largeur de la page.
function plier(px, py) {
  const f = feuille, { W, H } = f, cy = f.haut ? 0 : H;
  const retenir = (y, r) => { const l = Math.hypot(px - W, py - y); if (l > r) { px = W + (px - W) * r / l; py = y + (py - y) * r / l; } };
  retenir(cy, W); retenir(H - cy, Math.hypot(W, H));
  f.px = px; f.py = py;
  const l = Math.hypot(px, py - cy), a = l < 1 ? 0 : Math.atan2(py - cy, px), x = px / 2, y = (cy + py) / 2;
  const aller = `translate(${x}px,${y}px) rotate(${a}rad)`, retour = `rotate(${-a}rad) translate(${-x}px,${-y}px)`;
  f.pli.style.transform = aller; f.page.style.transform = retour; f.dos.style.transform = "scaleX(-1) " + retour;
  f.rond.style.transform = `scaleX(${Math.min(1, l / 180)})`;
  f.ombre.style.transform = aller + " translateX(-100%)"; f.ombre.style.opacity = Math.min(1, l / 120);
}
function animerFeuille(tourner, duree, allure, fin, lever = 0) {   // tourner : la feuille va jusqu'à la reliure ; sinon elle se repose à plat
  const f = feuille, { px, py } = f, vers = tourner ? 2 * f.W : 0, cy = f.haut ? 0 : f.H; let debut = 0, images = 0;
  f.fin = fin; f.secours = setTimeout(() => { if (feuille === f) finirFeuille(); }, duree + 400);   // si le navigateur gèle les animations
  const pas = t => {
    if (feuille !== f) return;
    if (images++ < 2) debut = t;   // le temps que la copie soit prête à l'écran
    const k = Math.min(1, Math.max(0, (t - debut) / duree));
    if (k === 1) { if (images < duree / 90) lenteurs++; return finirFeuille(); }
    const q = allure(k);
    plier(px + (vers - px) * q, py + (cy - py) * q - lever * Math.sin(Math.PI * q)); requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}
function finirFeuille() {
  const f = feuille; if (!f) return;
  feuille = null; clearTimeout(f.secours);
  if (f.tenue) (f.fin || reposer)();
  f.el.remove();
  if (f.refaire) paginer();
}
const reposer = () => montrerPage(page, false);
// La feuille suit le doigt. Rien n'est changé tant qu'elle n'est pas lâchée.
function saisirFeuille(sens, haut) {
  finirFeuille();
  if (calage || !effetPossible() || !peutTourner(sens)) return false;
  let dessinerCible;
  if (enMushaf()) {
    const n = pageDe[idx][0] + page + sens;
    if ((enTajwid() && !format) || [n, 1].some(k => polices[famille(k)] !== true)) return false;   // page pas encore chargée
    dessinerCible = () => { dessin++; poserPage(n); };
  } else {
    if (page + sens < 0 || page + sens >= nbPages) return false;
    dessinerCible = () => { $("flux").style.transform = `translateX(calc(${page + sens} * (100% + var(--gouttiere))))`; };
  }
  const ancienne = copierPage();
  prise = null; dessinerCible(); creerFeuille(ancienne, sens, haut);
  return feuille.tenue = true;
}
// d : chemin parcouru par le doigt dans le sens de la page ; dy : vers le bas ou le haut
function glisserFeuille(d, dy) { const f = feuille; plier(f.sens > 0 ? d * 1.3 : 2 * (f.W - d), (f.haut ? 0 : f.H) + dy); }
function lacherFeuille(tourne) {
  const f = feuille, versReliure = tourne === f.sens > 0, reste = (versReliure ? 2 * f.W - f.px : f.px) / (2 * f.W);
  animerFeuille(versReliure, 220 + 330 * reste, k => 1 - Math.pow(1 - k, 2.4), tourne ? () => tournerPage(f.sens, false) : reposer);
}
function surligner() {
  allumer();
  if (cale() && !calage) try { localStorage.setItem("reprise", JSON.stringify([idx, Math.max(0, v)])); } catch {}
  etat();
}

/* ---------- Lecture ---------- */
function entete() {
  const [num, tr, fr, ar] = sourates[idx], p = prof();
  $("titre").textContent = ar;
  $("sousTitre").textContent = enArabe() ? `${numero(num)}. ${T("{0} versets", versets().length)}` : `${num}. ${tr}, ${fr}`;
  $("voix").textContent = T("Récitateur : {0}", nomDe(DEMO)); $("voix").hidden = !!p;   // le nom du professeur est sur l'accueil
  if ("mediaSession" in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: enArabe() ? ar : `${num}. ${tr}`, artist: p ? "" : nomDe(DEMO), album: T("Révision du Coran") });
}
function ouvrir(i, jouer = true) {
  const dejaOuvert = !$("np").hidden;
  arreterSeance(); audio.pause();
  idx = i; calage = null; aPlacer = null;
  const p = prof();
  mode = p ? "prof" : "demo";
  v = premier(); secours = false;
  for (const k of [...vus]) if (k.startsWith(i + ":")) vus.delete(k);
  entete();
  $("np").hidden = false; document.body.style.overflow = "hidden"; $("calage").hidden = true; $("lecteur").hidden = false;
  $("caler").hidden = !p || !["localhost", ""].includes(location.hostname) || !location.search.includes("caler");   // outil de réglage, pas pour les élèves
  message(p && !p.cale ? "Cette sourate n’est pas encore calée : touchez « Caler » pour synchroniser le texte." : "");
  afficherTexte();
  if (p) audio.src = p.fichier; else chargerVerset();
  surligner(); liste(); noterOuverture(dejaOuvert);
  if (jouer) lire();
  if (!lirePref("aidePages", 0)) { garder("aidePages", 1); toast(T("Touchez le bord gauche ou droit pour changer de page"), 5000); }
}
function fermer() {
  if ($("np").hidden) return;
  if (calage) quitterCalage();
  arreterSeance(); audio.pause(); agrandir(false);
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
  if (seance) { if (i < seance.a || i > seance.b) arreterSeance(); else seance.nv = 0; }
  placer(i, jouer);
}
function placer(i, jouer = true, suivre = true) {
  annulerAttente();
  v = i; if (suivre) aSuivre = true;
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
  // « 1 fois » : récité, puis répété encore une fois
  seance = { a, b, rv: r.rv, rp: r.rev ? 1 : r.rp === 1 ? 2 : r.rp || Infinity, pause: r.pause, nv: 0, np: 0, rev: !!r.rev };
  if (r.rev) cacherTexte(true);   // révision : récité de mémoire, une seule fois
  placer(a, jouer);
}
function arreterSeance() { annulerAttente(); if (seance && seance.rev) cacherTexte(false); seance = null; etat(); }
function annulerAttente() { if (attente) { clearTimeout(attente.timer); attente = null; libererEcran(); } }
function finVerset() {
  const s = seance;
  let cible = v, fini = false;
  if (++s.nv >= s.rv || v < 0) {   // la basmala n'est pas répétée comme un verset
    s.nv = 0;
    if (v < s.b) cible = v + 1;
    else if (++s.np < s.rp) cible = s.a;
    else fini = true;
  }
  const suite = () => {
    annulerAttente();
    montrerVerset(v);
    if (fini) return finSeance();
    if (mode === "prof" && cible === v + 1 && !audio.paused) { v = cible; surligner(); }
    else if (mode === "demo" && cible === v) { audio.currentTime = 0; lire(); etat(); }
    else placer(cible, true, false);
  };
  if (!s.pause || v < 0) return suite();
  const duree = mode === "demo" ? audio.duration : finDe(v) - debutDe(v);
  attente = { suite, timer: setTimeout(suite, duree * s.pause * 1000 / vitesse) };
  audio.pause(); etat();
}
// Répétition finie : la sourate continue toute seule après le passage
function finSeance() {
  if (seance.rev) { const s = seance; audio.pause(); arreterSeance(); return bilanRevision(idx, Math.max(0, s.a), s.b); }
  seance = null;
  toast(T("Répétition terminée"), 3000);
  if (v < versets().length - 1) {
    if (mode === "prof" && !audio.paused) { v++; surligner(); } else placer(v + 1, true, false);
  } else if (audio.ended) finSourate();
  else lire();
  etat();
}
function finSourate() {
  const suivante = i => {   // on ne dérange pas celui qui regarde une autre page du mushaf
    const n = !aSuivre && enMushaf() ? pageDe[idx][0] + page : 0;
    ouvrir(i);
    if (n && enMushaf()) { aSuivre = false; montrerPage(n - pageDe[idx][0], false); suivrePage(); }
  };
  if (idx < 113) {
    if (!cache) return suivante(idx + 1);
    const i = idx;   // texte caché : le dernier verset reste visible un instant
    setTimeout(() => { if (idx === i && audio.ended && !$("np").hidden) suivante(i + 1); }, 2500);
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
function suivreSon() {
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
}
setInterval(suivreSon, 40);
audio.addEventListener("timeupdate", suivreSon);   // écran éteint : le téléphone ralentit les minuteries, pas le son
audio.onplay = audio.onpause = audio.onloadedmetadata = audio.onseeked = () => etat();
audio.onerror = () => {
  if (idx < 0) return;
  if (mode === "prof") {
    const s = seance, i = v, joue = !audio.paused;
    if (emballage === ".ogg" && audio.error && audio.error.code !== 2) emballage = ".caf";   // 2 = coupure de réseau
    else { illisibles.add(idx + 1); mode = "demo"; }
    ouvrir(idx, joue);
    if (s) demarrerSeance(s.a, s.b, { ...s, rp: s.rp === Infinity ? 0 : s.rp }, joue); else if (i > 0) allerVerset(i, joue);
    if (mode === "demo") toast(T("Enregistrement illisible ici : récitation d’{0}", nomDe(DEMO)));
  } else message(T("La récitation a besoin d’Internet. Vérifiez la connexion puis relancez."));
};
audio.onplaying = () => {
  if (cale()) message("");
  if (seance && !seance.rev) commencerObjectif(idx, Math.max(0, seance.a), seance.b);
};

/* ---------- Écran allumé pendant la lecture, comme pour une vidéo ---------- */
let veille = null, demandeVeille = false;
const occupe = enLecture;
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
  libererEcran.t = setTimeout(() => { if (!occupe() && veille) veille.release(); }, 4000);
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
    : !seance ? T("Répéter") : texteRepetition(seance);
  $("vBoucleFin").hidden = !seance;
  $("vBoucle").setAttribute("aria-pressed", !!seance);
  for (const b of ["vBoucle", "vPrec", "vSuiv"]) $(b).disabled = !cale();
  boutonsPage();
  if (!audio.paused || !audio.seeking) suivrePage();
}
function texteRepetition(s) {
  if (s.rev) return titreRevision(nomPassage(idx, Math.max(0, s.a), s.b));
  const quoi = s.a === premier() && s.b === versets().length - 1 ? T("Toute la sourate") : s.a === s.b ? T("Verset {0}", s.a + 1) : T("Versets {0} à {1}", s.a + 1, s.b + 1);
  return s.rp !== Infinity ? T("{0}, {1} sur {2}", quoi, s.np + 1, s.rp) : s.np ? T("{0}, {1}e fois", quoi, s.np + 1) : T("{0}, 1re fois", quoi);
}
function toast(m, duree = 2200) {
  $("toast").textContent = m; $("toast").classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => $("toast").classList.remove("show"), duree);
}

/* ---------- Commandes ---------- */
$("back").onclick = () => history.state && history.state.np ? history.back() : fermer();
$("play").onclick = () => {
  if (attente && attente.timer) { clearTimeout(attente.timer); attente.timer = null; libererEcran(); etat(); }
  else if (attente) attente.suite();
  else if (audio.paused) { aSuivre = true; lire(); } else audio.pause();
};
$("sSuiv").onclick = () => idx < 113 && ouvrir(idx + 1);
$("sPrec").onclick = () => idx > 0 && ouvrir(idx - 1);
$("vPrec").onclick = () => allerVerset(v - 1);
$("vSuiv").onclick = () => allerVerset(v + 1);
$("vBoucle").onclick = () => {
  if (seance) { arreterSeance(); return toast(T("Répétition arrêtée")); }
  ouvrirRepeter();
};
let finGeste = 0;
$("texte").onclick = e => {
  if (Date.now() - finGeste < 350) return;   // fin d'un glissement, pas un appui
  // Toucher le bord gauche : page suivante ; le bord droit : page précédente ; le milieu : le verset touché
  const z = $("texte").getBoundingClientRect(), x = (e.clientX - z.left) / z.width;
  if (!getSelection().toString() && (x < .22 || x > .78)) return tournerPage(x < .22 ? 1 : -1);
  const s = e.target.closest(".v");
  if (!s || calage || getSelection().toString()) return;
  const i = +s.dataset.i, autre = sourateDe(s);
  if (cache && i >= 0) { const k = cleV(s); if (!vus.delete(k)) vus.add(k); return marquer(); }
  if (autre !== idx) ouvrir(autre, false);   // une page du mushaf peut contenir plusieurs sourates
  allerVerset(i);
};
function agrandir(oui) {
  $("np").classList.toggle("plein-ecran", oui);
  $("agrandir").setAttribute("aria-pressed", oui);
}
$("agrandir").onclick = () => agrandir(!$("np").classList.contains("plein-ecran"));
// Tourner les pages : boutons, glissement du doigt, molette, flèches du clavier (sens de lecture arabe)
$("pgSuiv").onclick = () => tournerPage(1);
$("pgPrec").onclick = () => tournerPage(-1);
{
  const t = $("texte"); let depart = null, main = null, molette = 0;
  // main : feuille tenue { f, x, y : où elle a été saisie, d : chemin, v : vitesse, t : instant }
  const lacher = tourne => {
    const m = main; main = depart = null; finGeste = Date.now();
    $("np").classList.remove("tenue");
    if (m && feuille === m.f) lacherFeuille(tourne);
  };
  const prendre = (sens, x, y, quand) => {
    const z = t.getBoundingClientRect();
    if (!saisirFeuille(sens, depart.y - z.top < z.height * .4)) return false;
    main = { f: feuille, x, y, d: 0, v: 0, t: quand };
    $("np").classList.add("tenue"); getSelection().removeAllRanges();
    return true;
  };
  const commencer = (x, y) => { if (main) lacher(false); depart = { x, y }; };
  const bouger = (x, y, quand) => {
    if (!depart) return;
    const dx = x - depart.x, dy = y - depart.y;
    if (!main) {
      if (!depart.sur && Math.max(Math.abs(dx), Math.abs(dy)) > 8) { if (Math.abs(dx) > Math.abs(dy) * .9) depart.sur = true; else return void (depart = null); }
      if (!depart.sur || Math.abs(dx) < 5 || !prendre(dx > 0 ? 1 : -1, x, y, quand)) return;
    }
    if (feuille !== main.f) return lacher(false);
    // Le doigt repart de l'autre côté : cette feuille se repose et l'autre se soulève
    if ((x - main.x) * main.f.sens < -14 && peutTourner(-main.f.sens)) {
      const m = main;
      if (!prendre(-m.f.sens, x, y, quand)) { main = null; $("np").classList.remove("tenue"); return; }
    }
    const d = Math.max(0, (x - main.x) * main.f.sens), ms = Math.max(1, quand - main.t);
    main.v = main.v * .4 + (d - main.d) / ms * .6; main.d = d; main.t = quand;
    glisserFeuille(d, y - main.y);
  };
  const terminer = (x, quand) => {
    if (main) {
      if (quand - main.t > 120) main.v = 0;   // la feuille était tenue immobile
      return lacher(main.v > .3 || (main.d > t.offsetWidth * .28 && main.v > -.2));
    }
    const dx = depart && depart.sur ? x - depart.x : 0;
    depart = null;
    if (Math.abs(dx) > 45 && !getSelection().toString()) { finGeste = Date.now(); tournerPage(dx > 0 ? 1 : -1); }
  };
  t.addEventListener("touchstart", e => {
    if (e.touches.length === 1) commencer(e.touches[0].clientX, e.touches[0].clientY);
    else if (main) lacher(false); else depart = null;
  }, { passive: true });
  t.addEventListener("touchmove", e => {
    bouger(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp);
    if (main && e.cancelable) e.preventDefault();
  }, { passive: false });
  t.addEventListener("touchcancel", () => { if (main) lacher(false); depart = null; });
  t.addEventListener("touchend", e => terminer(e.changedTouches[0].clientX, e.timeStamp), { passive: true });
  // À la souris aussi, sur ordinateur
  t.addEventListener("mousedown", e => { if (!e.button && Date.now() - finGeste > 600) commencer(e.clientX, e.clientY); });
  addEventListener("mousemove", e => { if (!depart) return; if (!e.buttons) return void (main ? lacher(false) : depart = null); bouger(e.clientX, e.clientY, e.timeStamp); });
  addEventListener("mouseup", e => { if (depart) terminer(e.clientX, e.timeStamp); });
  t.addEventListener("wheel", e => {
    if (t.scrollHeight > t.clientHeight + 2 && enMushaf()) return;   // la page défile
    if (Date.now() - molette < 450 || Math.abs(e.deltaY) < 8) return;
    molette = Date.now(); tournerPage(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });
  t.addEventListener("keydown", e => {
    const s = { ArrowLeft: 1, PageDown: 1, ArrowRight: -1, PageUp: -1 }[e.key];
    if (s) { e.preventDefault(); tournerPage(s); }
  });
  if (window.ResizeObserver) new ResizeObserver(paginer).observe(t, { box: "border-box" });
  else addEventListener("resize", paginer);   // anciens iPhone
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", paginer);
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
