// Enregistrements du professeur, publiés avec son accord.
// Numéro de sourate -> fichier + début de chaque verset (en secondes).
// Les sourates absentes utilisent la récitation en ligne définie dans app.js.
const PROF = {
  nom: "Cheikh Mohamed Al Haddad",
  accueil: "مرحبًا بكم في تلاوة القرآن الكريم بصوت القارئ محمد الحداد، برواية حفص عن عاصم وبتجويد متقن"
};
const AUDIOS_PROF = {
  1: { fichier: "001.ogg", debuts: [8.5, 15.25, 22.1, 27.3, 32.95, 41.3, 48.3], fin: 68.6 }
};
