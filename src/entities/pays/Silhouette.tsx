/** Suite de nombres entre 0 et 1, toujours la même pour une même carte. */
function suite(id: string): () => number {
  let etat = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  return () => {
    etat = (etat * 1_664_525 + 1_013_904_223) >>> 0;
    return etat / 2 ** 32;
  };
}

const LARGEUR = 120;
const HAUTEUR = 90;

/** Un immeuble : tour, toit plat, clocher ou dôme. */
function immeuble(x: number, l: number, h: number, genre: number): string {
  const haut = HAUTEUR - h;
  const corps = `M${x} ${HAUTEUR}V${haut}`;
  const fin = `V${HAUTEUR}z`;
  const milieu = x + l / 2;
  if (genre < 0.25) return `${corps}L${milieu} ${haut - l * 0.9}L${x + l} ${haut}${fin}`;
  if (genre < 0.45) return `${corps}a${l / 2} ${l / 2} 0 0 1 ${l} 0${fin}`;
  if (genre < 0.6) return `${corps}H${milieu - 0.8}V${haut - 9}h1.6V${haut}H${x + l}${fin}`;
  return `${corps}h${l}${fin}`;
}

/** Ville au bas du drapeau d'une capitale : deux rangées d'immeubles, propres à chaque carte. */
export function Silhouette({ id, className }: { id: string; className?: string }) {
  const hasard = suite(id);
  const rangee = (min: number, max: number) => {
    const formes: string[] = [];
    for (let x = -2; x < LARGEUR; ) {
      const l = 8 + Math.round(hasard() * 9);
      formes.push(immeuble(x, l, min + Math.round(hasard() * (max - min)), hasard()));
      x += l + Math.round(hasard() * 2);
    }
    return formes.join('');
  };
  return (
    <svg viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <path d={rangee(20, 42)} fill="#10362b" fillOpacity="0.6" />
      <path d={rangee(8, 24)} fill="#0b231c" />
    </svg>
  );
}
