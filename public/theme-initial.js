// Applique le thème enregistré avant le premier affichage, pour éviter un flash.
(function () {
  try {
    var donnees = JSON.parse(localStorage.getItem('pays-collection') || 'null');
    var theme = donnees && donnees.profil && donnees.profil.theme;
    if (theme === 'clair' || theme === 'sombre') {
      document.documentElement.dataset.theme = theme;
    }
  } catch (e) {
    /* données illisibles : on garde le thème sombre par défaut */
  }
})();
