/** Tirage des cartes, côté serveur uniquement, avec le générateur aléatoire cryptographique. */
import paysJson from '../../src/data/pays.json' with { type: 'json' };
import { RARETES, rareteDe, type Rarete } from '../../src/entities/pays/rarete.js';
import {
  PROBABILITES_INITIALES,
  RARETES_MUTATION,
  type Probabilites,
  type RareteMutation,
} from '../../src/entities/pays/probabilites.js';
import { idCarteContinent } from '../../src/entities/pays/cartesContinent.js';
import { CONTINENTS } from '../../src/entities/pays/types.js';

type PaysTirage = { id: string; pouvoir: number; defense: number };

/** Entier uniforme dans [0, n), sans biais (rejet des valeurs hors du plus grand multiple de n). */
export function entierAleatoire(n: number): number {
  if (!Number.isInteger(n) || n <= 0 || n > 2 ** 32) throw new RangeError('n invalide');
  const limite = Math.floor(2 ** 32 / n) * n;
  const tampon = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(tampon);
    const v = tampon[0]!;
    if (v < limite) return v % n;
  }
}

export function grouperParRarete(pays: readonly PaysTirage[]): Map<Rarete, string[]> {
  const groupes = new Map<Rarete, string[]>(RARETES.map((r) => [r.id, []]));
  for (const p of pays) groupes.get(rareteDe(p.pouvoir, p.defense))!.push(p.id);
  return groupes;
}

const GROUPES = grouperParRarete(paysJson as PaysTirage[]);

/** Précision des poids : 4 décimales (les poids saisis en debug peuvent être décimaux). */
const ECHELLE = 10_000;

/** Tirage pondéré : une clé selon la proportion de son poids. */
export function tirerPondere<K extends string>(poids: Record<K, number>, cles: readonly K[]): K {
  const entiers = cles.map((c) => ({ c, p: Math.round((poids[c] ?? 0) * ECHELLE) }));
  const total = entiers.reduce((s, e) => s + e.p, 0);
  if (total <= 0) throw new RangeError('poids tous nuls');
  let tirage = entierAleatoire(total);
  for (const e of entiers) {
    if (tirage < e.p) return e.c;
    tirage -= e.p;
  }
  return cles[cles.length - 1]!;
}

const IDS_RARETES = RARETES.map((r) => r.id);

export function tirerRarete(probas: Probabilites = PROBABILITES_INITIALES): Rarete {
  return tirerPondere(probas.cartes, IDS_RARETES);
}

/** Pays au hasard dans une rareté (aucune rareté n'est vide avec les données actuelles). */
function paysDe(rarete: Rarete, groupes: Map<Rarete, string[]>): string | null {
  const ids = groupes.get(rarete);
  return ids && ids.length > 0 ? ids[entierAleatoire(ids.length)]! : null;
}

/** Une carte : rareté selon les chances, puis pays au hasard dans cette rareté. Doublons possibles. */
export function tirerCarte(groupes: Map<Rarete, string[]> = GROUPES, probas: Probabilites = PROBABILITES_INITIALES): string {
  for (;;) {
    const id = paysDe(tirerRarete(probas), groupes);
    if (id) return id;
  }
}

/** Mutation : `mutation` % de chances, puis la rareté du pack selon ses poids. */
export function tirerMutation(probas: Probabilites = PROBABILITES_INITIALES): RareteMutation | null {
  // Pour dix-mille : 15 % → 1 500 chances sur 10 000.
  if (entierAleatoire(100 * 100) >= Math.round(probas.mutation * 100)) return null;
  return tirerPondere(probas.mutations, RARETES_MUTATION);
}

/**
 * Pack normal : peut muter ; chaque carte selon les chances. Pack muté : toutes ses cartes de sa rareté.
 * `rarete` : pack déjà muté (acheté au Marché), qui ne mute plus.
 */
export function tirerPack(
  n: number,
  probas: Probabilites = PROBABILITES_INITIALES,
  options: { rarete?: RareteMutation | null; continent?: boolean } = {},
): { cartes: string[]; mutation: RareteMutation | null } {
  if (options.continent) {
    return {
      cartes: Array.from({ length: n }, () => idCarteContinent(CONTINENTS[entierAleatoire(CONTINENTS.length)]!.id)),
      mutation: null,
    };
  }
  if (options.rarete) {
    const rarete = options.rarete;
    return { cartes: Array.from({ length: n }, () => paysDe(rarete, GROUPES)!), mutation: null };
  }
  const mutation = tirerMutation(probas);
  if (mutation && (GROUPES.get(mutation)?.length ?? 0) > 0) {
    return { cartes: Array.from({ length: n }, () => paysDe(mutation, GROUPES)!), mutation };
  }
  return { cartes: Array.from({ length: n }, () => tirerCarte(GROUPES, probas)), mutation: null };
}

export function identifiantAleatoire(): string {
  const octets = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(octets, (o) => o.toString(16).padStart(2, '0')).join('');
}
