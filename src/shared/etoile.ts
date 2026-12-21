export const arrondi = (n: number) => Math.round(n * 100) / 100;

/** Étoile à 5 branches centrée en x, y. */
export function etoile(x: number, y: number, r: number): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5;
    const l = i % 2 ? r * 0.42 : r;
    return `${arrondi(x + l * Math.sin(a))} ${arrondi(y - l * Math.cos(a))}`;
  });
  return `M${points.join('L')}z`;
}
