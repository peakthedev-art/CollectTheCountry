/**
 * Pièces du joueur, partagé avec api/ (imports en .js) : gains − achats de l'historique signé.
 * Une carte n'est revendue qu'une fois, une partie n'a qu'une victoire et seule la première
 * victoire d'un niveau rapporte : le site affiche exactement le solde que le serveur accepte.
 */
import { cleCarte, parDate, type Historique } from './evenements.js';

type Mouvement = { date: string; montant: number };
type Gains = Pick<Historique, 'recyclages' | 'achats' | 'recompenses' | 'victoires' | 'niveaux'>;

/** Garde le plus ancien événement de chaque clé. */
function premiers<T extends { date: string; id: string }>(liste: readonly T[], clef: (e: T) => string | number): T[] {
  const vues = new Set<string | number>();
  return [...liste].sort(parDate).filter((e) => {
    const k = clef(e);
    if (vues.has(k)) return false;
    vues.add(k);
    return true;
  });
}

function mouvements(h: Gains): Mouvement[] {
  const gain = (e: { date: string; pieces: number }): Mouvement => ({ date: e.date, montant: e.pieces });
  return [
    ...premiers(premiers(h.recyclages, (r) => r.id), (r) => cleCarte(r.ouverture, r.index)).map(gain),
    ...premiers(h.recompenses, (r) => r.id).map(gain),
    ...premiers(h.victoires, (v) => v.partie).map(gain),
    ...premiers(h.niveaux, (n) => n.niveau).map(gain),
    ...premiers(h.achats, (a) => a.id).map((a) => ({ date: a.date, montant: -a.prix })),
  ];
}

export const solde = (h: Gains): number => mouvements(h).reduce((s, m) => s + m.montant, 0);

/** Le solde ne passe jamais sous zéro en rejouant l'historique (à date égale, le gain d'abord). */
export function soldeJamaisNegatif(h: Gains): boolean {
  let total = 0;
  for (const m of mouvements(h).sort((x, y) => x.date.localeCompare(y.date) || y.montant - x.montant)) {
    total += m.montant;
    if (total < 0) return false;
  }
  return true;
}
