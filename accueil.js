// Accueil : filtre, reprise de la dernière lecture, crédits
for (const b of document.querySelectorAll(".filtres button")) b.onclick = () => {
  filtre = b.dataset.f;
  for (const x of document.querySelectorAll(".filtres button")) x.setAttribute("aria-pressed", x === b);
  liste();
};
function reprise() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem("reprise")); } catch {}
  const ok = Array.isArray(r) && QURAN[r[0]] && QURAN[r[0]][r[1]] !== undefined;
  $("reprendre").textContent = ok ? T("Reprendre : {0}, verset {1}", nomSourate(r[0]), r[1] + 1) : T("Commencer par Al-Fatiha");
  $("reprendre").onclick = () => { ouvrir(ok ? r[0] : 0); if (ok && r[1] > 0) allerVerset(r[1]); };
}
function accueilTextes() {
  $("nomArabe").textContent = PROF.nomArabe;
  $("nomRecitateur").textContent = T("Récitateur : {0}", PROF.nom);
  $("nomRecitateur").hidden = enArabe();   // déjà écrit en arabe juste au-dessus
  $("recitateur").textContent = PROF.accueil;
  $("recitateur").hidden = !PROF.accueil;
  $("credit").textContent = T("Récitation : {0} (Al-Fatiha et Juz ‘Amma), {1} pour les autres sourates (EveryAyah.com).", enArabe() ? PROF.nomArabe.replace("القارئ ", "") : PROF.nom, nomDe(DEMO));
}
accueilTextes();
reprise();
liste();
{
  const l = lireLien();
  if (l) {   // lien reçu : l'accueil reste derrière, pour le bouton retour
    history.replaceState(null, "", location.pathname + location.search);
    ouvrirLien(l);
  }
}
