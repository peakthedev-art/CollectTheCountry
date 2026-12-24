/**
 * Pièces du joueur, partagé avec api/ (imports en .js) : gains − achats et améliorations d'objets de l'historique signé.
 * Une carte n'est revendue qu'une fois, une partie n'a qu'une victoire et une victoire de niveau
 * ne rapporte que si elle bat le record d'étoiles, un palier de succès ou de la route des trophées et une quête du jour ne paient qu'une fois :
 * le site affiche exactement le solde que le serveur accepte.
 */
import { cleCarte, parDate, type Historique } from './evenements.js';

type Mouvement = { date: string; montant: number };
type Gains = Pick<Historique, 'recyclages' | 'achats' | 'recompenses' | 'victoires' | 'niveaux' | 'succes' | 'route' | 'ameliorations' | 'quetes'>;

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

/** Victoires de niveau qui battent le record d'étoiles du niveau (la première victoire comprise). */
function records(niveaux: Gains['niveaux']): Gains['niveaux'] {
  const meilleures = new Map<number, number>();
  return premiers(niveaux, (n) => n.partie).filter((n) => {
    const etoiles = n.etoiles ?? 1;
    if (etoiles <= (meilleures.get(n.niveau) ?? 0)) return false;
    meilleures.set(n.niveau, etoiles);
    return true;
  });
}

function mouvements(h: Gains): Mouvement[] {
  const gain = (e: { date: string; pieces: number }): Mouvement => ({ date: e.date, montant: e.pieces });
  return [
    ...premiers(premiers(h.recyclages, (r) => r.id), (r) => cleCarte(r.ouverture, r.index)).map(gain),
    ...premiers(h.recompenses, (r) => r.id).map(gain),
    ...premiers(h.victoires, (v) => v.partie).map(gain),
    ...records(h.niveaux).map(gain),
    ...premiers(h.succes, (s) => `${s.succes}-${s.palier}`).map(gain),
    ...premiers(h.route, (r) => r.seuil).map(gain),
    ...premiers(h.quetes, (q) => `${q.jour}-${q.quete}`).map(gain),
    ...premiers(h.ameliorations, (a) => a.id).map((a) => ({ date: a.date, montant: -a.prix })),
    ...premiers(h.achats, (a) => a.id).map((a) => ({ date: a.date, montant: (a.pieces ?? 0) - a.prix })),
  ];
}

export const solde = (h: Gains): number => mouvements(h).reduce((s, m) => s + m.montant, 0);

/** Soldes successifs en rejouant l'historique dans l'ordre (à date égale, le gain d'abord). */
function soldesSuccessifs(h: Gains): number[] {
  let total = 0;
  return mouvements(h)
    .sort((x, y) => x.date.localeCompare(y.date) || y.montant - x.montant)
    .map((m) => (total += m.montant));
}

/** Plus haut solde jamais atteint. */
export const soldeMaximum = (h: Gains): number => Math.max(0, ...soldesSuccessifs(h));
