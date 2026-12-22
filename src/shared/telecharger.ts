/** Propose un texte à enregistrer comme fichier. */
export function telecharger(texte: string, nom: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([texte], { type }));
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nom;
  document.body.append(lien);
  lien.click();
  lien.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
