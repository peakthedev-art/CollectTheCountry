/** Tirage des cartes, côté serveur uniquement, avec le générateur aléatoire cryptographique. */
import paysJson from '../../src/data/pays.json' with { type: 'json' };
import { RARETES, rareteDe, type Rarete } from '../../src/entities/pays/rarete.js';
import { PROBABILITES, RARETES_MUTATION, type Probabilites, type RareteMutation } from '../../src/entities/pays/probabilites.js';
import { idCarteContinent } from '../../src/entities/pays/cartesContinent.js';
import { CARTES_OBJET } from '../../src/entities/pays/objets.js';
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

export function identifiantAleatoire(): string {
  const octets = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(octets, (o) => o.toString(16).padStart(2, '0')).join('');
}

/** Précision des poids : 4 décimales (les poids peuvent être décimaux). */
const ECHELLE = 10_000;

/** Tirage pondéré : un élément selon la proportion de son poids. */
export function tirerSelon<T>(elements: readonly T[], poids: (e: T) => number): T {
  const entiers = elements.map((e) => ({ e, p: Math.round(poids(e) * ECHELLE) }));
  const total = entiers.reduce((s, x) => s + x.p, 0);
  if (total <= 0) throw new RangeError('poids tous nuls');
  let tirage = entierAleatoire(total);
  for (const x of entiers) {
    if (tirage < x.p) return x.e;
    tirage -= x.p;
  }
  return elements[elements.length - 1]!;
}

export function grouperParRarete(pays: readonly PaysTirage[]): Map<Rarete, string[]> {
  const groupes = new Map<Rarete, string[]>(RARETES.map((r) => [r.id, []]));
  for (const p of pays) groupes.get(rareteDe(p.pouvoir, p.defense))!.push(p.id);
  return groupes;
}

const GROUPES = grouperParRarete(paysJson as PaysTirage[]);
const IDS_RARETES = RARETES.map((r) => r.id);

export function tirerRarete(probas: Probabilites = PROBABILITES): Rarete {
  return tirerSelon(IDS_RARETES, (r) => probas.cartes[r]);
}

/** Pays au hasard dans une rareté (aucune rareté n'est vide avec les données actuelles). */
function paysDe(rarete: Rarete, groupes: Map<Rarete, string[]>): string | null {
  const ids = groupes.get(rarete);
  return ids && ids.length > 0 ? ids[entierAleatoire(ids.length)]! : null;
}

/** Un pays : rareté selon les chances, puis pays au hasard dans cette rareté. Doublons possibles. */
export function tirerCarte(groupes: Map<Rarete, string[]> = GROUPES, probas: Probabilites = PROBABILITES): string {
  for (;;) {
    const id = paysDe(tirerRarete(probas), groupes);
    if (id) return id;
  }
}

/** Une carte de pack normal : un objet (`objet` %, tous à chance égale), sinon un pays. */
function tirerPaysOuObjet(probas: Probabilites): string {
  if (entierAleatoire(100 * 100) < Math.round(probas.objet * 100)) return CARTES_OBJET[entierAleatoire(CARTES_OBJET.length)]!.id;
  return tirerCarte(GROUPES, probas);
}

/** Mutation : `mutation` % de chances, puis la rareté du pack selon ses poids. */
function tirerMutation(probas: Probabilites): RareteMutation | null {
  // Pour dix-mille : 10 % → 1 000 chances sur 10 000.
  if (entierAleatoire(100 * 100) >= Math.round(probas.mutation * 100)) return null;
  return tirerSelon(RARETES_MUTATION, (r) => probas.mutations[r]);
}

export type Tirage = { cartes: string[]; mutation: RareteMutation | null };

/**
 * Pack normal : peut muter ; chaque carte selon les chances (pays ou objet). Pack muté : que des pays de sa rareté.
 * `rarete` : rareté imposée (pack acheté ou gagné), qui ne mute plus. `continent` : cartes continent.
 */
export function tirerPack(
  n: number,
  options: { rarete?: Rarete | null; continent?: boolean; probas?: Probabilites } = {},
): Tirage {
  const probas = options.probas ?? PROBABILITES;
  const cartes = (tirer: () => string) => Array.from({ length: n }, tirer);
  if (options.continent) {
    return { cartes: cartes(() => idCarteContinent(CONTINENTS[entierAleatoire(CONTINENTS.length)]!.id)), mutation: null };
  }
  const deRarete = (r: Rarete) => cartes(() => paysDe(r, GROUPES)!);
  if (options.rarete) return { cartes: deRarete(options.rarete), mutation: null };
  const mutation = tirerMutation(probas);
  if (mutation) return { cartes: deRarete(mutation), mutation };
  return { cartes: cartes(() => tirerPaysOuObjet(probas)), mutation: null };
}
