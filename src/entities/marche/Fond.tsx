import type { CSSProperties, ReactNode } from 'react';
import { Logo } from '@/shared/Logo';
import styles from './Fond.module.css';

/**
 * Fonds du site achetés au Marché, dessinés dans une scène de 1600 × 1000 recadrée autour de son centre.
 * Les couleurs (jour et nuit) sont dans Fond.module.css ; les motifs restent pâles pour garder le texte lisible.
 */
const L = 1600;
const H = 1000;

/** Remplit son parent, qui doit être positionné. `apercu` : vignette, cadrée plus près. */
export function Fond({ id, apercu = false }: { id: string; apercu?: boolean }) {
  if (id === 'fond-logo') {
    return (
      <div className={styles.fond} data-fond={id} aria-hidden="true">
        <Logo className={styles.logo} />
      </div>
    );
  }
  const dessiner = MOTIFS[id];
  return (
    <div className={styles.fond} data-fond={id} aria-hidden="true">
      {dessiner && (
        <svg viewBox={apercu ? '300 187 1000 626' : `0 0 ${L} ${H}`} preserveAspectRatio="xMidYMid slice" className={styles.scene}>
          {dessiner()}
        </svg>
      )}
    </div>
  );
}

/** Suite de nombres entre 0 et 1, toujours la même : le fond ne change pas d'une visite à l'autre. */
function suite(graine: number): () => number {
  let g = graine;
  return () => {
    g = (g * 16807) % 2147483647;
    return g / 2147483647;
  };
}

const tour = (n: number) => Array.from({ length: n }, (_, i) => i);
const rond = (n: number) => Math.round(n * 10) / 10;

// --- Relief : vraies courbes de niveau d'un terrain imaginaire ---

const SOMMETS = [
  { x: 330, y: 280, r: 170, h: 1 },
  { x: 1180, y: 640, r: 210, h: 1.15 },
  { x: 1420, y: 130, r: 130, h: 0.7 },
  { x: 640, y: 860, r: 150, h: 0.75 },
  { x: 830, y: 330, r: 115, h: 0.6 },
];

function altitude(x: number, y: number): number {
  const bosses = SOMMETS.reduce((s, m) => s + m.h * Math.exp(-((x - m.x) ** 2 + (y - m.y) ** 2) / (2 * m.r ** 2)), 0);
  return bosses + 0.05 * Math.sin(x / 90 + y / 140) + 0.04 * Math.sin(y / 70 - x / 160);
}

/** Tracé de la courbe à l'altitude `niveau` (méthode des « marching squares »). */
function courbe(niveau: number): string {
  const pas = 20;
  let d = '';
  for (let y = 0; y < H; y += pas) {
    for (let x = 0; x < L; x += pas) {
      const coins = [
        [x, y],
        [x + pas, y],
        [x + pas, y + pas],
        [x, y + pas],
      ] as const;
      const points: string[] = [];
      coins.forEach(([ax, ay], i) => {
        const [bx, by] = coins[(i + 1) % 4]!;
        const a = altitude(ax, ay);
        const b = altitude(bx, by);
        if (a > niveau === b > niveau) return;
        const t = (niveau - a) / (b - a);
        points.push(`${rond(ax + t * (bx - ax))} ${rond(ay + t * (by - ay))}`);
      });
      for (let i = 0; i + 1 < points.length; i += 2) d += `M${points[i]!}L${points[i + 1]!}`;
    }
  }
  return d;
}

/** Vrai sommet le plus proche d'un point : on monte la pente, pas à pas. */
function gravir(x: number, y: number): { x: number; y: number } {
  for (;;) {
    const voisins = [[x + 5, y], [x - 5, y], [x, y + 5], [x, y - 5]] as const;
    const plusHaut = voisins.find(([a, b]) => altitude(a, b) > altitude(x, y));
    if (!plusHaut) return { x, y };
    [x, y] = plusHaut;
  }
}

let relief: { courbes: string[]; cimes: { x: number; y: number }[] } | null = null;

function Relief(): ReactNode {
  relief ??= { courbes: tour(15).map((i) => courbe(0.08 + i * 0.08)), cimes: SOMMETS.map((m) => gravir(m.x, m.y)) };
  return (
    <g className={styles.trait}>
      {relief.courbes.map((d, i) => (
        <path key={i} d={d} strokeWidth={i % 5 === 0 ? 4 : 1.6} />
      ))}
      {relief.cimes.map((m) => (
        <g key={m.x} className={styles.plein}>
          <path d={`M${m.x} ${m.y - 12}l11 19h-22z`} />
          <text x={m.x + 20} y={m.y + 8} fontSize="24">
            {Math.round(altitude(m.x, m.y) * 4200)}
          </text>
        </g>
      ))}
    </g>
  );
}

// --- Passeport : tampons d'entrée et de sortie ---

const TAMPONS = [
  'TOKYO', 'LIMA', 'DAKAR', 'OSLO', 'HANOÏ', 'QUITO', 'NAIROBI', 'ROME', 'SYDNEY', 'MEXICO',
  'LE CAIRE', 'PARIS', 'DELHI', 'BOGOTA', 'ATHÈNES', 'APIA', 'OTTAWA', 'TUNIS', 'SÉOUL', 'RABAT',
];
const ENCRES = ['#3f7fae', '#c8452f', '#2f8a63', '#8a5aa0'];

function Passeport(): ReactNode {
  const alea = suite(4242);
  return (
    <g>
      {TAMPONS.map((ville, i) => {
        const x = (i % 5) * 330 + 140 + (Math.floor(i / 5) % 2) * 70 + alea() * 50 - 25;
        const y = Math.floor(i / 5) * 260 + 110 + alea() * 50 - 25;
        const encre = ENCRES[Math.floor(alea() * ENCRES.length)]!;
        const date = `${String(1 + Math.floor(alea() * 28)).padStart(2, '0')}.${String(1 + Math.floor(alea() * 12)).padStart(2, '0')}.${10 + Math.floor(alea() * 16)}`;
        return (
          <g
            key={ville}
            transform={`translate(${rond(x)} ${rond(y)}) rotate(${rond(alea() * 50 - 25)})`}
            fill="none"
            stroke={encre}
            strokeWidth="5"
          >
            {i % 3 === 0 ? (
              <>
                <circle r="98" />
                <circle r="84" strokeWidth="2" />
              </>
            ) : i % 3 === 1 ? (
              <>
                <rect x="-120" y="-70" width="240" height="140" rx="12" />
                <rect x="-110" y="-60" width="220" height="120" rx="6" strokeWidth="2" />
              </>
            ) : (
              <path d="M-125 0L-75-78H75L125 0 75 78H-75z" strokeLinejoin="round" />
            )}
            <g fill={encre} stroke="none" textAnchor="middle">
              <text y="-26" fontSize="19" letterSpacing="4">
                {i % 2 ? 'SORTIE' : 'ENTRÉE'}
              </text>
              <text y="12" fontSize="34" fontWeight="800">
                {ville}
              </text>
              <text y="44" fontSize="22">
                {date}
              </text>
            </g>
          </g>
        );
      })}
    </g>
  );
}

// --- Portulan : rose des vents et lignes de rhumb des cartes de marins ---

function Portulan(): ReactNode {
  const polaire = (r: number, a: number) => `${rond(r * Math.sin(a))} ${rond(-r * Math.cos(a))}`;
  const branche = (longueur: number, angle: number) => {
    const cote = longueur * 0.17;
    const a = (angle * Math.PI) / 180;
    return {
      claire: `M0 0L${polaire(cote, a - Math.PI / 4)}L${polaire(longueur, a)}z`,
      pleine: `M0 0L${polaire(cote, a + Math.PI / 4)}L${polaire(longueur, a)}z`,
    };
  };
  const rayons = (n: number) =>
    tour(n)
      .map((i) => `M0 0L${polaire(1900, (i * 2 * Math.PI) / n)}`)
      .join('');
  return (
    <g transform={`translate(${L / 2} ${H / 2})`} className={styles.trait}>
      <path d={rayons(32)} strokeWidth="1.4" />
      {tour(8).map((i) => (
        <g key={i} transform={`translate(${polaire(620, (i * Math.PI) / 4 + Math.PI / 8)})`}>
          <path d={rayons(16)} strokeWidth="1" opacity="0.6" />
          <circle r="16" strokeWidth="3" />
        </g>
      ))}
      <circle r="250" strokeWidth="3" className={styles.vide} />
      <circle r="232" strokeWidth="1.5" />
      <circle r="120" strokeWidth="1.5" />
      {[
        { l: 200, d: 22.5, n: 8, pas: 45 },
        { l: 260, d: 45, n: 4, pas: 90 },
        { l: 340, d: 0, n: 4, pas: 90 },
      ].flatMap(({ l, d, n, pas }) =>
        tour(n).map((i) => {
          const b = branche(l, d + i * pas);
          return (
            <g key={`${l}-${i}`} strokeWidth="2.5" strokeLinejoin="round">
              <path d={b.claire} className={styles.vide} />
              <path d={b.pleine} className={styles.plein} />
            </g>
          );
        }),
      )}
      <g className={styles.plein} textAnchor="middle" fontSize="54" fontWeight="800">
        <text y="-358">N</text>
        <text y="396">S</text>
        <text x="372" y="18">
          E
        </text>
        <text x="-376" y="18">
          O
        </text>
      </g>
    </g>
  );
}

// --- Planisphère : les six continents et des routes maritimes ---

const CONTINENTS = [
  { id: 'amerique-nord', x: 60, y: 70, l: 600 },
  { id: 'amerique-sud', x: 260, y: 510, l: 560 },
  { id: 'europe', x: 640, y: 110, l: 380 },
  { id: 'afrique', x: 600, y: 390, l: 560 },
  { id: 'asie', x: 910, y: 90, l: 650 },
  { id: 'oceanie', x: 1130, y: 600, l: 440 },
];
const ROUTES = ['M470 330Q650 220 790 300', 'M560 680Q720 780 880 640', 'M900 600Q1120 760 1330 740', 'M1300 400Q1500 560 1360 730', 'M440 380Q360 560 520 660'];

function Planisphere(): ReactNode {
  return (
    <>
      <g className={styles.trait} strokeWidth="1.5" opacity="0.5">
        {tour(9).map((i) => (
          <path key={`h${i}`} d={`M0 ${100 + i * 100}H${L}`} />
        ))}
        {tour(15).map((i) => (
          <path key={`v${i}`} d={`M${100 + i * 100} 0V${H}`} />
        ))}
      </g>
      <g>
        {CONTINENTS.map((c) => (
          <image key={c.id} href={`/continents/${c.id}.svg`} x={c.x} y={c.y} width={c.l} height={(c.l * 220) / 300} />
        ))}
      </g>
      <g className={styles.trait} strokeWidth="5" strokeDasharray="4 16" strokeLinecap="round">
        {ROUTES.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </>
  );
}

// --- Mur de drapeaux ---

const DRAPEAUX = [
  'FRA', 'JPN', 'SWE', 'NGA', 'DEU', 'JAM', 'GRC', 'CHE', 'COL', 'VNM', 'ITA', 'BWA', 'FIN', 'THA', 'CIV', 'POL',
  'TUR', 'GAB', 'NOR', 'CHL', 'BEL', 'MDG', 'UKR', 'TZA', 'AUT', 'PAN', 'IRL', 'MAR', 'NLD', 'BHS', 'CZE', 'SEN',
  'DNK', 'IDN', 'CUB', 'EST', 'PER',
];

function MurDeDrapeaux(): ReactNode {
  return (
    <g className={styles.drapeaux} transform={`rotate(-10 ${L / 2} ${H / 2})`}>
      {tour(12 * 12).map((i) => {
        const ligne = Math.floor(i / 12);
        return (
          <image
            key={i}
            href={`/drapeaux/${DRAPEAUX[(i * 7) % DRAPEAUX.length]!}.svg`}
            x={-170 + (i % 12) * 164 - (ligne % 2) * 82}
            y={-190 + ligne * 118}
            width="148"
            height="102"
            preserveAspectRatio="xMidYMid slice"
          />
        );
      })}
    </g>
  );
}

// --- Constellations : ciel qui scintille et étoile filante ---

const CONSTELLATIONS = [
  // Grande Ourse, Cassiopée, Orion, Croix du Sud, Cygne
  { x: 180, y: 150, points: [[0, 40], [90, 0], [160, 35], [235, 60], [250, 140], [365, 150], [380, 60]], liens: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
  { x: 1120, y: 120, points: [[0, 0], [70, 90], [150, 40], [230, 120], [300, 30]], liens: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { x: 720, y: 330, points: [[0, 0], [150, 20], [55, 150], [85, 140], [115, 130], [20, 300], [170, 280]], liens: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [0, 1], [5, 6]] },
  { x: 330, y: 640, points: [[90, 0], [80, 210], [0, 90], [170, 110]], liens: [[0, 1], [2, 3]] },
  { x: 1130, y: 560, points: [[0, 0], [90, 80], [180, 160], [290, 260], [200, 30], [40, 190]], liens: [[0, 1], [1, 2], [2, 3], [4, 1], [1, 5]] },
] as const;

function Constellations(): ReactNode {
  const alea = suite(97);
  return (
    <>
      {tour(3).map((groupe) => (
        <g key={groupe} className={`${styles.plein} ${styles.scintille}`} style={{ animationDelay: `${-groupe * 2}s` }}>
          {tour(80).map((i) => (
            <circle key={i} cx={rond(alea() * L)} cy={rond(alea() * H)} r={rond(0.8 + alea() ** 3 * 3)} />
          ))}
        </g>
      ))}
      {CONSTELLATIONS.map((c) => (
        <g key={c.x} transform={`translate(${c.x} ${c.y})`}>
          <path
            className={styles.trait}
            strokeWidth="2"
            strokeDasharray="6 7"
            d={c.liens.map(([a, b]) => `M${c.points[a]!.join(' ')}L${c.points[b]!.join(' ')}`).join('')}
          />
          {c.points.map(([x, y], i) => (
            <path key={i} className={styles.plein} transform={`translate(${x} ${y})`} d="M0-13Q2-2 13 0 2 2 0 13-2 2-13 0-2-2 0-13z" />
          ))}
        </g>
      ))}
      <path className={`${styles.trait} ${styles.filante}`} strokeWidth="4" strokeLinecap="round" d="M0 0L-150-60" />
    </>
  );
}

// --- Globe d'école, qui tourne sur son pied ---

const MERIDIENS = 9;
const RAYON = 360;

function Globe(): ReactNode {
  return (
    <g transform={`translate(${L / 2} ${H / 2 - 40})`} className={styles.trait} strokeWidth="3">
      <path d={`M-150 ${RAYON + 130}H150M0 ${RAYON + 130}V${RAYON + 45}`} strokeWidth="16" strokeLinecap="round" />
      <g transform="rotate(23)">
        <path d={`M0 ${-RAYON - 40}A${RAYON + 40} ${RAYON + 40} 0 0 1 0 ${RAYON + 40}`} strokeWidth="14" />
        <path d={`M0 ${-RAYON - 62}V${-RAYON}M0 ${RAYON}V${RAYON + 62}`} strokeWidth="14" strokeLinecap="round" />
        <circle r={RAYON} strokeWidth="6" className={styles.sphere} />
        {[-60, -40, -20, 0, 20, 40, 60].map((lat) => {
          const a = (lat * Math.PI) / 180;
          const demi = rond(RAYON * Math.cos(a));
          return <path key={lat} d={`M${-demi} ${rond(RAYON * Math.sin(a))}H${demi}`} strokeWidth={lat === 0 ? 6 : 2.5} />;
        })}
        {tour(MERIDIENS).map((i) => (
          <path
            key={i}
            className={styles.meridien}
            style={{ '--rang': i / MERIDIENS } as CSSProperties}
            d={`M0 ${-RAYON}A${RAYON} ${RAYON} 0 0 1 0 ${RAYON}`}
          />
        ))}
      </g>
    </g>
  );
}

const MOTIFS: Record<string, () => ReactNode> = {
  'fond-relief': Relief,
  'fond-passeport': Passeport,
  'fond-portulan': Portulan,
  'fond-planisphere': Planisphere,
  'fond-drapeaux': MurDeDrapeaux,
  'fond-constellations': Constellations,
  'fond-globe': Globe,
};
