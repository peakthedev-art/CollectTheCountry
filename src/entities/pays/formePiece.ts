/** Découpe d'un puzzle carré en pièces à tenons, dessinées dans un repère où une case mesure 200. */
export const CASE = 200;
/** Place autour de la case pour les tenons (ils dépassent de 21 % au plus). */
export const MARGE = 46;

type Point = readonly [number, number];

/** Bord entre deux pièces, de 0 à 1 en longueur : épaules, col puis tête du tenon. */
const PROFIL: readonly Point[] = [
  [0, 0], [0.15, 0.02], [0.36, -0.05], [0.39, 0], [0.41, 0.04], [0.34, 0.08], [0.34, 0.13], [0.34, 0.24],
  [0.66, 0.24], [0.66, 0.13], [0.66, 0.08], [0.59, 0.04], [0.61, 0], [0.64, -0.05], [0.85, 0.02], [1, 0],
];

/** Sens et décalage du tenon, propres à chaque bord : les deux pièces voisines retombent sur les mêmes. */
function hasardBord(a: number, b: number, vertical: boolean): { sens: number; decalage: number } {
  const n = Math.imul(a * 7 + b * 13 + (vertical ? 5 : 0) + 3, 0x9e3779b1) >>> 0;
  return { sens: n % 2 === 0 ? 1 : -1, decalage: ((n >>> 8) % 100) / 1000 - 0.05 };
}

/** Points du bord qui part de (ligne, colonne) vers la droite ou vers le bas ; droit au bord du puzzle. */
function bord(ligne: number, colonne: number, vertical: boolean, cote: number): Point[] {
  const place = vertical ? colonne : ligne;
  const plat = place === 0 || place === cote;
  const { sens, decalage } = hasardBord(ligne, colonne, vertical);
  return PROFIL.map(([t, h], i) => {
    const long = (t + (i > 1 && i < PROFIL.length - 2 ? decalage : 0)) * CASE;
    const large = plat ? 0 : h * sens * CASE;
    return vertical ? [colonne * CASE + large, ligne * CASE + long] : [colonne * CASE + long, ligne * CASE + large];
  });
}

/** Contour fermé d'une pièce, dans le sens des aiguilles d'une montre (attribut `d` d'un tracé SVG). */
export function contourPiece(ligne: number, colonne: number, cote: number): string {
  const cotes = [
    bord(ligne, colonne, false, cote),
    bord(ligne, colonne + 1, true, cote),
    bord(ligne + 1, colonne, false, cote).reverse(),
    bord(ligne, colonne, true, cote).reverse(),
  ];
  const texte = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const courbes = cotes.flatMap((points) =>
    [1, 4, 7, 10, 13].map((i) => `C${texte(points[i]!)} ${texte(points[i + 1]!)} ${texte(points[i + 2]!)}`),
  );
  return `M${texte(cotes[0]![0]!)}${courbes.join('')}z`;
}
