/**
 * Heure estimée du serveur, pour l'affichage seulement : l'horloge de l'ordinateur peut être fausse
 * ou modifiée. Le serveur, lui, ne se fie jamais à l'heure du navigateur.
 */
let decalage = 0;

export function noterHeureServeur(heureIso: string): void {
  const heure = Date.parse(heureIso);
  if (!Number.isNaN(heure)) decalage = heure - Date.now();
}

export function maintenantServeur(): number {
  return Date.now() + decalage;
}
