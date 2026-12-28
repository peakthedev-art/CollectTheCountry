/** Talents d'Ultimes qui changent une récompense : leurs étoiles se relisent dans les améliorations signées du joueur. */
import { CARTE_PACK, CARTE_PIECES, CARTE_TROPHEES } from '../../src/entities/pays/talents.js';
import { lireListe, type Refus } from './commun.js';
import { AMELIORATION } from './evenements.js';

/** Étoiles d'une Ultime au début de la partie, si le navigateur dit qu'elle la finit en vie sur le plateau (0 sinon). */
function lireEtoiles(carte: string, enVie: unknown, ameliorations: unknown, debut: string): { ok: true; etoiles: number } | Refus {
  if (enVie !== true) return { ok: true, etoiles: 0 };
  const lues = lireListe(AMELIORATION, ameliorations);
  if (!lues.ok) return lues;
  const etoiles = lues.liste.filter((a) => a.objet === carte && a.date <= debut).map((a) => a.etoiles);
  return { ok: true, etoiles: Math.max(0, ...etoiles) };
}

/** Étoiles de l'Inde : pièces en plus. */
export function lireInde(enVie: unknown, ameliorations: unknown, debut: string): { ok: true; inde: number } | Refus {
  const lu = lireEtoiles(CARTE_PIECES, enVie, ameliorations, debut);
  return lu.ok ? { ok: true, inde: lu.etoiles } : lu;
}

/** Étoiles de Londres (trophées en plus) et de Séoul (pack en plus), contre le bot seulement. */
export function lireCapitales(
  corps: { londres?: unknown; seoul?: unknown; ameliorations?: unknown },
  debut: string,
): { ok: true; londres: number; seoul: number } | Refus {
  const londres = lireEtoiles(CARTE_TROPHEES, corps.londres, corps.ameliorations, debut);
  if (!londres.ok) return londres;
  const seoul = lireEtoiles(CARTE_PACK, corps.seoul, corps.ameliorations, debut);
  if (!seoul.ok) return seoul;
  return { ok: true, londres: londres.etoiles, seoul: seoul.etoiles };
}
