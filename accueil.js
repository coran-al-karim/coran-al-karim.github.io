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
  $("reprendre").textContent = ok ? `Reprendre : ${sourates[r[0]][1]}, verset ${r[1] + 1}` : "Commencer par Al-Fatiha";
  $("reprendre").onclick = () => { ouvrir(ok ? r[0] : 0); if (ok && r[1] > 0) allerVerset(r[1]); };
}
$("nomArabe").textContent = PROF.nomArabe;
$("nomRecitateur").textContent = `Récitateur : ${PROF.nom}`;
$("recitateur").textContent = PROF.accueil;
$("recitateur").hidden = !PROF.accueil;
$("credit").textContent = `Récitation : ${PROF.nom} (Al-Fatiha et Juz ‘Amma), ${DEMO.nom} pour les autres sourates (EveryAyah.com).`;
reprise();
liste();
{
  const l = lireLien();
  if (l) {   // lien reçu : l'accueil reste derrière, pour le bouton retour
    history.replaceState(null, "", location.pathname + location.search);
    ouvrirLien(l);
  }
}
