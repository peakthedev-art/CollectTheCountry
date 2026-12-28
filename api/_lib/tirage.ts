/**
 * Tirage des cartes, côté serveur uniquement. Le hasard d'un gain vient d'une graine dérivée de l'état signé
 * (voir hasardDe) : redemander le même gain redonne les mêmes cartes, et rien n'est prévisible sans la clé.
 */
import { createHmac } from 'node:crypto';
import { CAPITALES, PAYS } from './cartes.js';
import { RARETES, rareteDe, type Rarete } from '../../src/entities/pays/rarete.js';
import { PROBABILITES, RARETES_MUTATION, type Probabilites, type RareteMutation } from '../../src/entities/pays/probabilites.js';
import { idCarteContinent } from '../../src/entities/pays/cartesContinent.js';
import { CARTES_OBJET } from '../../src/entities/pays/objets.js';
import { piecesDe, puzzleParId } from '../../src/entities/pays/puzzles.js';
import { CONTINENTS } from '../../src/entities/pays/types.js';
import type { GenrePack } from '../../src/entities/marche/catalogue.js';
import { deriver } from './hmac.js';
import type { ValeurSignable } from '../../src/shared/signature/index.js';

/** Source d'entiers sur 32 bits. */
export type Hasard = () => number;

const hasardLibre: Hasard = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

/** Suite d'entiers fixée par `origine` : même origine, même suite. */
export async function hasardDe(cle: string, origine: ValeurSignable): Promise<Hasard> {
  const graine = await deriver(cle, 'tirage', origine);
  let bloc = Buffer.alloc(0);
  let numero = 0;
  let position = 0;
  return () => {
    if (position + 4 > bloc.length) {
      bloc = createHmac('sha256', graine).update(String(numero)).digest();
      numero += 1;
      position = 0;
    }
    const v = bloc.readUInt32BE(position);
    position += 4;
    return v;
  };
}

type PaysTirage = { id: string; pouvoir: number; defense: number };

/** Entier uniforme dans [0, n), sans biais (rejet des valeurs hors du plus grand multiple de n). */
export function entierAleatoire(n: number, hasard: Hasard = hasardLibre): number {
  if (!Number.isInteger(n) || n <= 0 || n > 2 ** 32) throw new RangeError('n invalide');
  const limite = Math.floor(2 ** 32 / n) * n;
  for (;;) {
    const v = hasard();
    if (v < limite) return v % n;
  }
}

/** 12 chiffres hexadécimaux. */
export function identifiantAleatoire(hasard: Hasard = hasardLibre): string {
  const hexa = () => hasard().toString(16).padStart(8, '0');
  return (hexa() + hexa()).slice(0, 12);
}

/** Précision des poids : 4 décimales (les poids peuvent être décimaux). */
const ECHELLE = 10_000;

/** Tirage pondéré : un élément selon la proportion de son poids. */
export function tirerSelon<T>(elements: readonly T[], poids: (e: T) => number, hasard: Hasard = hasardLibre): T {
  const entiers = elements.map((e) => ({ e, p: Math.round(poids(e) * ECHELLE) }));
  const total = entiers.reduce((s, x) => s + x.p, 0);
  if (total <= 0) throw new RangeError('poids tous nuls');
  let tirage = entierAleatoire(total, hasard);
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

/** Pays, puis capitales : une fois la rareté tirée, une chance sur deux pour chacun. */
type Groupes = readonly Map<Rarete, string[]>[];
const GROUPES: Groupes = [grouperParRarete(PAYS), grouperParRarete(CAPITALES)];
const IDS_RARETES = RARETES.map((r) => r.id);

export function tirerRarete(probas: Pick<Probabilites, 'cartes'> = PROBABILITES, hasard: Hasard = hasardLibre): Rarete {
  return tirerSelon(IDS_RARETES, (r) => probas.cartes[r], hasard);
}

/** Pays ou capitale (une chance sur deux), puis carte au hasard dans cette rareté (aucune n'est vide avec les données actuelles). */
function paysDe(rarete: Rarete, groupes: Groupes, hasard: Hasard): string | null {
  const ids = groupes[entierAleatoire(groupes.length, hasard)]!.get(rarete);
  return ids && ids.length > 0 ? ids[entierAleatoire(ids.length, hasard)]! : null;
}

/** Un pays ou une capitale : rareté selon les chances, puis l'un ou l'autre, puis une carte de cette rareté. Doublons possibles. */
export function tirerCarte(
  groupes: Groupes = GROUPES,
  probas: Pick<Probabilites, 'cartes'> = PROBABILITES,
  hasard: Hasard = hasardLibre,
): string {
  for (;;) {
    const id = paysDe(tirerRarete(probas, hasard), groupes, hasard);
    if (id) return id;
  }
}

const tirerObjet = (hasard: Hasard): string => CARTES_OBJET[entierAleatoire(CARTES_OBJET.length, hasard)]!.id;

/** Une carte de pack normal : un objet (`objet` %, tous à chance égale), sinon un pays ou une capitale (de la rareté `mutation` si le pack a muté). */
function tirerPaysOuObjet(hasard: Hasard, mutation: RareteMutation | null): string {
  if (entierAleatoire(100 * 100, hasard) < Math.round(PROBABILITES.objet * 100)) {
    return tirerObjet(hasard);
  }
  return mutation ? paysDe(mutation, GROUPES, hasard)! : tirerCarte(GROUPES, PROBABILITES, hasard);
}

/** Mutation : `mutation` % de chances, puis la rareté du pack selon ses poids. */
function tirerMutation(hasard: Hasard): RareteMutation | null {
  // Pour dix-mille : 10 % → 1 000 chances sur 10 000.
  if (entierAleatoire(100 * 100, hasard) >= Math.round(PROBABILITES.mutation * 100)) return null;
  return tirerSelon(RARETES_MUTATION, (r) => PROBABILITES.mutations[r], hasard);
}

export type Tirage = { cartes: string[]; mutation: RareteMutation | null };

/**
 * Pack normal : peut muter ; chaque carte est un objet, un pays ou une capitale. Pack muté : tout sauf les objets est de sa rareté.
 * `rarete` : rareté imposée (pack acheté ou gagné), sans mutation ni objet. `continent` : cartes continent.
 * `genre` : que des objets.
 * `puzzle` : pièces de ce puzzle, toutes différentes dans le pack.
 */
export function tirerPack(
  n: number,
  options: { rarete?: Rarete | null; continent?: boolean; puzzle?: string; genre?: GenrePack; hasard?: Hasard } = {},
): Tirage {
  const hasard = options.hasard ?? hasardLibre;
  const cartes = (tirer: () => string) => Array.from({ length: n }, tirer);
  const puzzle = options.puzzle === undefined ? undefined : puzzleParId(options.puzzle);
  if (puzzle) {
    const restantes = piecesDe(puzzle).map((p) => p.id);
    return { cartes: cartes(() => restantes.splice(entierAleatoire(restantes.length, hasard), 1)[0]!), mutation: null };
  }
  if (options.continent) {
    return { cartes: cartes(() => idCarteContinent(CONTINENTS[entierAleatoire(CONTINENTS.length, hasard)]!.id)), mutation: null };
  }
  if (options.genre === 'objets') return { cartes: cartes(() => tirerObjet(hasard)), mutation: null };
  const { rarete } = options;
  if (rarete) return { cartes: cartes(() => paysDe(rarete, GROUPES, hasard)!), mutation: null };
  const mutation = tirerMutation(hasard);
  return { cartes: cartes(() => tirerPaysOuObjet(hasard, mutation)), mutation };
}
