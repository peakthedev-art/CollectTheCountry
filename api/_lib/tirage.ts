/** Tirage des cartes, côté serveur uniquement, avec le générateur aléatoire cryptographique. */
import paysJson from '../../src/data/pays.json' with { type: 'json' };
import { RARETES, rareteDe, type Rarete } from '../../src/entities/pays/rarete.js';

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
// Chances en pour mille : 500, 250, 180, 50, 20.
const POIDS = RARETES.map((r) => ({ id: r.id, poids: Math.round(r.chance * 1000) }));
const TOTAL_POIDS = POIDS.reduce((s, r) => s + r.poids, 0);

export function tirerRarete(): Rarete {
  let tirage = entierAleatoire(TOTAL_POIDS);
  for (const r of POIDS) {
    if (tirage < r.poids) return r.id;
    tirage -= r.poids;
  }
  return 'commun';
}

/** Une carte : rareté selon les chances, puis pays au hasard dans cette rareté. Doublons possibles. */
export function tirerCarte(groupes: Map<Rarete, string[]> = GROUPES): string {
  for (;;) {
    const ids = groupes.get(tirerRarete());
    if (ids && ids.length > 0) return ids[entierAleatoire(ids.length)]!;
  }
}

export function tirerPack(n: number): string[] {
  return Array.from({ length: n }, () => tirerCarte());
}

export function identifiantAleatoire(): string {
  const octets = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(octets, (o) => o.toString(16).padStart(2, '0')).join('');
}
