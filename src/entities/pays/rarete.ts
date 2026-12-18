/** Raretés : déduites des scores, jamais stockées. */
export type Rarete = 'commun' | 'rare' | 'epic' | 'legendaire' | 'mythique';

export const RARETES: readonly { id: Rarete; nom: string; chance: number; maxPourcent: number }[] = [
  { id: 'commun', nom: 'Commun', chance: 0.56, maxPourcent: 20 },
  { id: 'rare', nom: 'Rare', chance: 0.25, maxPourcent: 40 },
  { id: 'epic', nom: 'Epic', chance: 0.12, maxPourcent: 60 },
  { id: 'legendaire', nom: 'Légendaire', chance: 0.05, maxPourcent: 80 },
  { id: 'mythique', nom: 'Mythique', chance: 0.02, maxPourcent: 100 },
];

/** (pouvoir + défense) / 200, arrondi au pourcent le plus proche (41 / 200 = 20,5 % → 21 % → Rare). */
export function rareteDe(pouvoir: number, defense: number): Rarete {
  const pourcent = Math.round(((pouvoir + defense) / 200) * 100);
  const trouvee = RARETES.find((r) => pourcent <= r.maxPourcent);
  return trouvee ? trouvee.id : 'mythique';
}

export function nomRarete(r: Rarete): string {
  return RARETES.find((x) => x.id === r)?.nom ?? r;
}
