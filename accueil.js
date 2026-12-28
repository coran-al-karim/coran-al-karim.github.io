// Première page : légère et autonome. Le texte du Coran et le lecteur se chargent après, en arrière-plan.
const $ = id => document.getElementById(id);
const PROF = {
  nom: "Mohamed Al Haddad",
  nomArabe: "القارئ محمد الحداد",
  accueil: "مرحبًا بكم في تلاوة القرآن الكريم بصوت القارئ محمد الحداد، برواية حفص عن عاصم وبتجويد متقن"
};
let idx = -1;          // sourate ouverte (0..113)
const nomSourate = i => sourates[i][enArabe() ? 3 : 1];

/* ---------- Le lecteur, chargé une seule fois ---------- */
const MOTEUR = ["quran.js", "audios.js?v=30", "mushaf.js?v=11", "tajwid.js?v=12", "app.js?v=35", "outils.js?v=34"];
let moteur = "absent", demande = null;   // "absent", "charge", "pret" ou "echec"
function chargerMoteur() {
  if (moteur !== "absent") return;
  moteur = "charge";
  const css = document.createElement("link");   // écriture du mode « Grand texte »
  css.rel = "stylesheet"; css.href = "https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Amiri:wght@700&display=swap";
  document.head.appendChild(css);
  let reste = MOTEUR.length;
  for (const src of MOTEUR) {
    const s = document.createElement("script");
    s.src = src; s.async = false;   // dans l'ordre
    s.onload = () => { if (!--reste) moteurPret(); };
    s.onerror = () => { moteur = "echec"; if (demande) { attendre(false); annoncer(T("Connexion trop faible. Touchez la sourate pour réessayer.")); } };
    document.body.appendChild(s);
  }
}
function moteurPret() {
  moteur = "pret"; attendre(false);
  const l = lireLien();
  if (demande) { const d = demande; demande = null; aller(...d); }
  else if (l) {   // lien reçu : l'accueil reste derrière, pour le bouton retour
    history.replaceState(null, "", location.pathname + location.search);
    ouvrirLien(l);
  }
}
function attendre(oui) { document.body.classList.toggle("attente", oui); }
function annoncer(m) {
  $("toast").textContent = m; $("toast").classList.add("show");
  clearTimeout(annoncer.t); annoncer.t = setTimeout(() => $("toast").classList.remove("show"), 4000);
}
function aller(i, verset = 0, fin, revision) {   // fin : passage à apprendre en boucle, ou à réviser
  if (moteur === "pret" && revision) return lancerRevision(i, verset, fin);
  if (moteur === "pret" && fin !== undefined) return ouvrirLien({ i, a: verset, b: fin }, true);
  if (moteur === "pret") { ouvrir(i); if (verset > 0) allerVerset(verset); return; }
  if (moteur === "echec") return location.reload();
  demande = [i, verset, fin, revision]; attendre(true); chargerMoteur();
}

/* ---------- Liste des sourates ---------- */
// Recherche : on ignore majuscules, accents, voyelles arabes et formes de l'alif
const simple = s => s.replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "").replace(/ٱ/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[‘’'`]/g, "").trim();
const pageJuz = j => j === 0 ? 1 : j * 20 + (j === 6 || j === 10 ? 1 : 2);   // pages du mushaf de Médine
function titreJuz(j) {
  const [s, v] = JUZ[j];
  return `<li class="tete-juz" id="juz${j}"><button data-n="${s - 1}" data-v="${v - 1}"><b>${nomJuz(j)}</b>` +
    `<span>${v > 1 ? nomSourate(s - 1) + (enArabe() ? "، " : ", ") + T("Verset {0}", v) : ""}</span><em>${T("Page {0}", pageJuz(j))}</em></button></li>`;
}
function liste() {
  $("choixJuz").innerHTML = JUZ.map((_, j) => `<button data-va="${j}" aria-label="${nomJuz(j)}">${numero(j + 1)}</button>`).join("");
  const q = simple($("search").value).replace(/^سوره /, "");
  const p = progression();
  let h = "", j = 0;
  sourates.forEach(([num, tr, fr, ar], i) => {
    // Titre de chaque juz avant la première sourate qui le suit, comme dans le mushaf
    for (; !q && j < 30 && (JUZ[j][0] < num || JUZ[j][0] === num && JUZ[j][1] === 1); j++) h += titreJuz(j);
    if (q && ![tr, fr, ar].some(x => simple(x).includes(q)) && String(num) !== q) return;
    const nb = T("{0} versets", NB_VERSETS[i]), su = nbSus(p, i) / NB_VERSETS[i];
    h += `<li><button class="item${i === idx ? " joue" : ""}" data-n="${i}"><span class="num">${numero(num)}</span><span class="noms">` +
      (enArabe() ? `<span class="titre-ar">${ar}</span></span><span class="nb">${nb}</span>`
        : `<span class="tr">${tr}</span><span class="fr">${fr}, ${nb}</span></span><span class="ar" lang="ar" dir="rtl">${ar}</span>`) + (su ? `<i class="su${su === 1 ? " complet" : ""}" style="width:${su * 100}%"></i>` : "") + "</button></li>";
  });
  $("list").innerHTML = h || `<li class="vide">${T("Aucune sourate trouvée")}</li>`;
}
$("list").onclick = e => { const b = e.target.closest("button"); if (b) aller(+b.dataset.n, +b.dataset.v || 0); };
$("search").oninput = liste;
// Raccourcis de 1 à 30 : on descend jusqu'au juz choisi
$("choixJuz").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if ($("search").value) { $("search").value = ""; liste(); }
  const t = $("juz" + b.dataset.va);
  scrollTo(0, t.getBoundingClientRect().top + pageYOffset - document.querySelector(".cherche").offsetHeight);
  t.firstChild.focus({ preventScroll: true });
};

/* ---------- Installer le site comme une application ---------- */
// Android et ordinateur : la vraie fenêtre d'installation, quand le navigateur la propose. Sinon, les explications.
let invite = null;
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const installee = navigator.standalone === true || !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches);
$("dejaInstallee").hidden = !installee;
if (installee) $("pourIphone").hidden = $("pourAndroid").hidden = true;
else if (!iphone) $("pourIphone").parentNode.appendChild($("pourIphone"));   // l'appareil de l'élève en premier
addEventListener("beforeinstallprompt", e => { e.preventDefault(); invite = e; $("installer").hidden = installee; });
addEventListener("appinstalled", () => { invite = null; $("installer").hidden = true; annoncer(T("Application installée")); });
$("installer").onclick = () => { if (invite) invite.prompt(); invite = null; $("installer").hidden = true; };   // une invitation ne sert qu'une fois

/* ---------- Textes et reprise de la dernière lecture ---------- */
function reprise() {
  afficherProgression();
  let r = null;
  try { r = JSON.parse(localStorage.getItem("reprise")); } catch {}
  const ok = Array.isArray(r) && r[0] >= 0 && r[0] < 114 && r[1] >= 0 && r[1] < NB_VERSETS[r[0]];
  $("reprendre").textContent = ok ? T("Reprendre : {0}, verset {1}", nomSourate(r[0]), r[1] + 1) : T("Commencer par Al-Fatiha");
  $("reprendre").onclick = () => ok ? aller(r[0], r[1]) : aller(0);
}
function accueilTextes() {
  $("nomRecitateur").textContent = T("Récitateur : {0}", PROF.nom);
  $("nomRecitateur").hidden = enArabe();   // déjà écrit en arabe juste au-dessus
  $("credit").textContent = enArabe() ? PROF.nomArabe : $("nomRecitateur").textContent;
}
accueilTextes();
reprise();
liste();

// Lien partagé : le lecteur tout de suite. Sinon, une fois la page affichée et le téléphone tranquille.
if (/^#\d/.test(location.hash)) { attendre(true); chargerMoteur(); }
else {
  const plusTard = () => setTimeout(chargerMoteur, 600);
  if (document.readyState === "complete") plusTard(); else addEventListener("load", plusTard);
}
