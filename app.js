// Deux sources audio :
//  - "prof" : un fichier par sourate (audios.js), découpé par les débuts de versets ;
//  - "demo" : voix provisoire, un fichier par verset, pour les sourates sans enregistrement.
const DEMO = { nom: "Al-Husary", url: "https://everyayah.com/data/Husary_64kbps/" };

const $ = id => document.getElementById(id);
const audio = $("audio"), suivantAudio = new Audio();
suivantAudio.preload = "auto";

let idx = -1;        // sourate ouverte (0..113)
let v = 0;           // verset en cours (0 = premier) ; -1 = avant le verset 1 (basmala)
let mode = "demo";
let boucleV = false, boucleS = false, tours = 0;
let calage = null;   // débuts notés pendant le calage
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

/* ---------- Accueil ---------- */
function liste() {
  const q = $("search").value.trim().toLowerCase();
  const ul = $("list");
  ul.innerHTML = "";
  sourates.forEach(([num, tr, fr, ar], i) => {
    if (filtre === "amma" && num < 78) return;
    if (q && !tr.toLowerCase().includes(q) && !fr.toLowerCase().includes(q) && !ar.includes(q) && String(num) !== q) return;
    const li = document.createElement("li");
    li.innerHTML = `<button class="item${i === idx ? " joue" : ""}"><span class="num">${num}</span>
      <span class="noms"><span class="tr">${tr}</span><span class="fr">${fr}, ${QURAN[i].length} versets</span>${AUDIOS_PROF[num] ? `<span class="prof">${PROF.nom}</span>` : ""}</span>
      <span class="ar" lang="ar" dir="rtl">${ar}</span></button>`;
    li.firstChild.onclick = () => ouvrir(i);
    ul.appendChild(li);
  });
  if (!ul.children.length) ul.innerHTML = '<li class="vide">Aucune sourate trouvée</li>';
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
  f.style.fontSize = taille + "em";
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
  $("pageNum").textContent = `Page ${page + 1} / ${nbPages}`;
  $("pgSuiv").disabled = page >= nbPages - 1;
  $("pgPrec").disabled = page <= 0;
}
function suivrePage() {
  if (!aSuivre) return;
  const p = pageLue();
  if (p !== page) montrerPage(p);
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
function ouvrir(i) {
  audio.pause();
  idx = i; boucleV = false; tours = 0; calage = null;
  const [num, tr, fr, ar] = sourates[i], p = prof();
  mode = p ? "prof" : "demo";
  v = premier();
  $("titre").textContent = ar;
  $("sousTitre").textContent = `${num}. ${tr}, ${fr}`;
  $("voix").textContent = "Récitation : " + (p ? PROF.nom : DEMO.nom);
  $("np").hidden = false; document.body.style.overflow = "hidden"; $("calage").hidden = true; $("lecteur").hidden = false;
  $("caler").hidden = !p || !["localhost", ""].includes(location.hostname);   // outil de réglage, pas pour les élèves
  message(p && !p.cale ? "Cette sourate n’est pas encore calée : touchez « Caler » pour synchroniser le texte." : "");
  afficherTexte();
  if (p) audio.src = p.fichier; else chargerVerset();
  surligner(); liste(); lire();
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
  v = Math.max(premier(), Math.min(i, versets().length - 1));
  tours = 0; aSuivre = true;
  if (mode === "demo") chargerVerset(); else audio.currentTime = debutDe(v);
  surligner();
  if (jouer) lire();
}
function finSourate() {
  if (boucleS) {
    v = premier();
    if (mode === "demo") chargerVerset(); else audio.currentTime = 0;
    surligner(); lire();
  } else if (idx < 113) ouvrir(idx + 1);
}
function repeter() {
  tours++;
  audio.currentTime = mode === "demo" ? 0 : debutDe(v);
  lire(); etat();
}
audio.onended = () => {
  if (calage) return;
  if (boucleV) return repeter();
  if (mode === "demo" && v < versets().length - 1) { v++; chargerVerset(); surligner(); lire(); }
  else finSourate();
};
// Suivi fin (40 ms) : change de verset ou reboucle au bon moment sur un fichier de sourate entière
setInterval(() => {
  if (idx < 0 || $("np").hidden || audio.paused || audio.seeking) return;
  if (mode === "prof" && !calage && cale()) {
    const t = audio.currentTime;
    if (boucleV && v >= 0) {
      if (t >= finDe(v) - .02) repeter();
    } else {
      let n = -1;
      const d = prof().debuts;
      while (n + 1 < d.length && t >= d[n + 1] - .02) n++;
      if (n !== v) { v = n; surligner(); }
    }
  }
  etat();
}, 40);
audio.onplay = audio.onpause = audio.onloadedmetadata = audio.onseeked = () => etat();
audio.onerror = () => {
  if (idx < 0) return;
  if (mode === "prof") {
    illisibles.add(idx + 1);
    ouvrir(idx);
    toast("Enregistrement illisible ici : récitation d’" + DEMO.nom);
  } else message("La récitation a besoin d’Internet. Vérifiez la connexion puis relancez.");
};
audio.onplaying = () => { if (cale()) message(""); };

/* ---------- Écran allumé pendant la lecture, comme pour une vidéo ---------- */
let veille = null, demandeVeille = false;
async function garderEcran() {
  if (!navigator.wakeLock || veille || demandeVeille || audio.paused || document.hidden) return;
  demandeVeille = true;
  try {
    const w = await navigator.wakeLock.request("screen");
    veille = w;
    w.addEventListener("release", () => { if (veille === w) veille = null; });
    if (audio.paused) libererEcran();
  } catch {}   // refusé, par exemple en économie d’énergie : la lecture continue quand même
  demandeVeille = false;
}
function libererEcran() {   // petit délai : entre deux versets, l’audio s’arrête un instant
  clearTimeout(libererEcran.t);
  libererEcran.t = setTimeout(() => { if (audio.paused) veille?.release(); }, 4000);
}
audio.addEventListener("playing", garderEcran);
audio.addEventListener("pause", libererEcran);
document.addEventListener("visibilitychange", garderEcran);   // le téléphone coupe la demande quand on quitte la page

/* ---------- Affichage ---------- */
function message(m) { $("msg").textContent = m; $("msg").hidden = !m; }
function icone(el, nom) { if (el.dataset.i !== nom) { el.dataset.i = nom; el.innerHTML = ICONE[nom]; el.setAttribute("aria-label", nom === "play" ? "Lecture" : "Pause"); } }
function etat() {
  if (idx < 0) return;
  const n = versets().length, d = audio.duration || 0, t = audio.currentTime || 0;
  icone($("play"), audio.paused ? "play" : "pause");
  const pct = mode === "prof" ? (d ? t / d : 0) : Math.max(0, (v + (d ? t / d : 0)) / n);
  $("plein").style.width = $("point").style.left = Math.min(100, pct * 100) + "%";
  $("pos").textContent = !cale() ? n + " versets" : v < 0 ? (aBasmala(idx) ? "Basmala" : "Début") : `Verset ${v + 1} / ${n}`;
  $("tps").textContent = fmt(t) + " / " + fmt(d);
  $("vBoucleTxt").textContent = boucleV ? (tours ? `Verset répété ${tours} fois` : "Répétition activée") : "Répéter ce verset à l’infini";
  $("vBoucle").setAttribute("aria-pressed", boucleV);
  $("sBoucle").setAttribute("aria-pressed", boucleS);
  for (const b of ["vBoucle", "vPrec", "vSuiv"]) $(b).disabled = !cale();
  if (!audio.paused || !audio.seeking) suivrePage();
}
function toast(m) {
  $("toast").textContent = m; $("toast").classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => $("toast").classList.remove("show"), 2200);
}

/* ---------- Commandes ---------- */
$("search").oninput = liste;
$("back").onclick = () => { if (calage) quitterCalage(); $("np").hidden = true; document.body.style.overflow = ""; audio.pause(); reprise(); };
$("play").onclick = () => audio.paused ? lire() : audio.pause();
$("sSuiv").onclick = () => idx < 113 && ouvrir(idx + 1);
$("sPrec").onclick = () => idx > 0 && ouvrir(idx - 1);
$("vPrec").onclick = () => allerVerset(v - 1);
$("vSuiv").onclick = () => allerVerset(v + 1);
$("vBoucle").onclick = () => {
  if (!boucleV && v < 0 && mode === "prof") allerVerset(0);
  boucleV = !boucleV; tours = 0; etat();
};
$("sBoucle").onclick = () => { boucleS = !boucleS; etat(); toast(boucleS ? "La sourate sera répétée" : "Répétition de la sourate arrêtée"); };
$("texte").onclick = e => {
  const s = e.target.closest(".v");
  if (s && !calage && !getSelection().toString()) allerVerset(+s.dataset.i);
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
  audio.currentTime = f * audio.duration;
  if (boucleV) { boucleV = false; tours = 0; }
};
$("partager").onclick = () => {
  const data = { title: $("titre").textContent, url: location.href };
  if (navigator.share) navigator.share(data).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(() => toast("Lien copié")).catch(() => {});
};

/* ---------- Calage : un appui au début de chaque verset ---------- */
$("caler").onclick = () => {
  calage = []; boucleV = false; v = -1;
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
