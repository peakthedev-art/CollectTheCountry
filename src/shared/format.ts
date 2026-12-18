const formateurNombre = new Intl.NumberFormat('fr-FR');

export function nombre(n: number): string {
  return formateurNombre.format(n);
}

/** pluriel(3, 'carte') → « 3 cartes » ; pluriel(1, 'pays', 'pays') → « 1 pays ». */
export function pluriel(n: number, singulier: string, pluriel = singulier + 's'): string {
  return `${nombre(n)} ${Math.abs(n) >= 2 ? pluriel : singulier}`;
}
