const formateurNombre = new Intl.NumberFormat('fr-FR');

export function nombre(n: number): string {
  return formateurNombre.format(n);
}

/** pluriel(3, 'carte') → « 3 cartes » ; pluriel(1, 'pays', 'pays') → « 1 pays ». */
export function pluriel(n: number, singulier: string, pluriel = singulier + 's'): string {
  return `${nombre(n)} ${Math.abs(n) >= 2 ? pluriel : singulier}`;
}

/** Durée en « 7 min 05 s » (ou « 45 s »). */
export function duree(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  if (total >= 3600) {
    const heures = Math.floor(total / 3600);
    return `${heures} h ${String(Math.floor((total % 3600) / 60)).padStart(2, '0')} min`;
  }
  const minutes = Math.floor(total / 60);
  const secondes = total % 60;
  return minutes > 0 ? `${minutes} min ${String(secondes).padStart(2, '0')} s` : `${secondes} s`;
}

/** Texte comparable sans tenir compte des accents ni de la casse (« guinee » trouve « Guinée »). */
export function sansAccents(texte: string): string {
  return texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr');
}

/** Longueur maximale du prénom (profil, export). */
export const PRENOM_MAX = 40;
