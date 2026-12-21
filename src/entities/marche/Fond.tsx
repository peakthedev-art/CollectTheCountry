import type { ReactNode } from 'react';
import { Logo } from '@/shared/Logo';
import { etoile } from '@/shared/etoile';
import { TERRE_DEROULEE } from '@/shared/terre';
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

const FORET = [
  [70, 560], [104, 590], [138, 556], [160, 610], [1010, 60], [1046, 90], [1080, 52], [1112, 96], [1290, 370], [1326, 400], [1360, 362], [980, 940], [1016, 915], [1052, 950],
] as const;

function Relief(): ReactNode {
  relief ??= { courbes: tour(15).map((i) => courbe(0.08 + i * 0.08)), cimes: SOMMETS.map((m) => gravir(m.x, m.y)) };
  return (
    <g className={styles.trait}>
      {relief.courbes.map((d, i) => (
        <path key={i} d={d} strokeWidth={i % 5 === 0 ? 4 : 1.6} />
      ))}
      <g strokeWidth="1" opacity="0.5">
        {tour(7).map((i) => (
          <path key={i} d={`M${200 + i * 200} 0V${H}`} strokeDasharray="2 10" />
        ))}
        {tour(4).map((i) => (
          <path key={i} d={`M0 ${200 + i * 200}H${L}`} strokeDasharray="2 10" />
        ))}
      </g>
      {/* Rivière et ses affluents, forêt, sentier et campement */}
      <path d="M560 470C520 540 460 560 420 640S330 760 340 860 300 960 290 1000M420 640c-60-10-110 20-170 10M340 860c-60 0-90-30-140-20" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
      <path d="M700 1000C760 900 860 900 930 820S1010 700 1090 690" strokeWidth="4" strokeDasharray="14 10" />
      {FORET.map(([x, y]) => (
        <path key={x} className={styles.plein} d={`M${x} ${y}l-13 20h7l-10 15h12v9h8v-9h12l-10-15h7z`} opacity="0.7" />
      ))}
      <g strokeWidth="4" strokeLinejoin="round">
        <path d="M690 980l34-54 34 54zM724 926v54M716 918l8 8 8-8" />
        <path className={styles.plein} d="M724 940l14 40h-28z" />
      </g>
      <g transform="translate(1490 880)" strokeWidth="3">
        <circle r="52" />
        <path className={styles.plein} d="M0-66L13 0H-13z" />
        <path d="M0 66L13 0H-13zM-66 0h20M46 0h20" />
        <text className={styles.plein} y="-74" textAnchor="middle" fontSize="28">
          N
        </text>
      </g>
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

const OBLITERATIONS = [
  [320, 245, -12],
  [985, 240, 10],
  [640, 505, 8],
  [1290, 520, -14],
  [330, 770, 12],
  [1000, 780, -8],
] as const;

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
            {/* Cadre propre à chaque forme, et un avion là où il y a la place */}
            {i % 3 === 0 && <circle r="91" strokeWidth="6" strokeDasharray="2 7.53" />}
            {i % 3 === 1 && <path d="M-104-34h26M-104-26h18M78 34h26M86 26h18" strokeWidth="3" />}
            {i % 3 === 2 && <path d="M-108 0L-67-68H67L108 0 67 68H-67z" strokeWidth="2" />}
            {i % 3 !== 1 && (
              <path
                transform={`translate(0 ${i % 3 === 0 ? 66 : 57}) rotate(90) scale(${i % 3 === 0 ? 0.9 : 0.55})`}
                fill={encre}
                stroke="none"
                d="M0-15c2 0 2.5 4 2.5 7L15 1v3L2.5 1v7l4 3.5V14L0 12l-6.5 2v-2.5l4-3.5V1L-15 4V1L-2.5-8c0-3 .5-7 2.5-7z"
              />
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
      {/* Oblitérations postales entre les tampons */}
      {OBLITERATIONS.map(([x, y, a]) => (
        <path
          key={x}
          transform={`translate(${x} ${y}) rotate(${a})`}
          d={tour(5).map((k) => `M-90 ${k * 12 - 24}q15-9 30 0t30 0 30 0 30 0 30 0 30 0`).join('')}
          className={styles.trait}
          strokeWidth="2.5"
          opacity="0.6"
        />
      ))}
    </g>
  );
}

// --- Portulan : rose des vents et lignes de rhumb des cartes de marins ---

/** Caravelle à trois voiles sur ses vagues. */
function Navire({ x, y, retourne = false }: { x: number; y: number; retourne?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${retourne ? -1.1 : 1.1} 1.1)`} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
      <path className={styles.plein} d="M-66 18l12 4H40l22-14 10 2c-6 24-20 36-34 36h-74c-16 0-26-12-30-28z" />
      <path d="M-34 20v-88M8 20v-104M42 16v-72M58 8l30-22" />
      <path className={styles.vide} d="M-54-14c10-14 10-30 4-44 14 5 24 5 38 0 8 16 8 30 0 44-14-5-28-5-42 0zM-16-10c10-20 10-42 2-62 16 6 32 6 48 0 8 22 8 42 0 62-16-6-34-6-50 0zM42-52c20 14 32 26 40 42-14-2-28 0-40 4z" />
      <path className={styles.plein} d="M-34-68l-20-7 20-7zM8-84l-24-8 24-8zM42-56l-16-6 16-6z" />
      <path d="M7-54v28M-5-40h24" strokeWidth="6" />
      <path d="M-96 50q12-9 24 0t24 0 24 0 24 0 24 0 24 0 24 0M-70 62q12-9 24 0t24 0 24 0 24 0" />
    </g>
  );
}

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
      <circle r="241" strokeWidth="14" strokeDasharray="2 10.62" />
      <circle r="276" strokeWidth="2" strokeDasharray="21.7 21.65" />
      <circle r="300" strokeWidth="1.5" />
      <circle r="288" strokeWidth="18" strokeDasharray="56.55 56.55" opacity="0.6" />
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
      <circle r="26" className={styles.vide} strokeWidth="4" />
      <path d={etoile(0, 0, 20)} className={styles.plein} />
      {/* Fleur de lys du nord */}
      <path className={styles.plein} d="M0-446c13 15 15 30 5 46 8-15 26-19 32-7 5 11-5 19-14 14 2 9-8 14-17 12l4 11h-20l4-11c-9 2-19-3-17-12-9 5-19-3-14-14 6-12 24-8 32 7-10-16-8-31 5-46z" />
      <Navire x={-560} y={60} />
      <Navire x={590} y={-90} retourne />
      <Navire x={520} y={330} />
      {/* Serpent de mer */}
      <g transform="translate(-570 330)" strokeWidth="13" strokeLinecap="round">
        <path d="M-120 40c0-60 50-60 50 0M-40 40c0-76 62-76 62 0M54 40c0-62 6-104 44-104 24 0 34 16 28 30" />
        <path className={styles.plein} d="M92-60l10-22 12 18zM118-46l38 8-34 10z" />
        <path d="M-150 44q15-10 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0" strokeWidth="4" />
      </g>
      <g className={styles.plein} textAnchor="middle" fontSize="54" fontWeight="800">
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

const ESCALES = [[470, 330], [790, 300], [560, 680], [880, 640], [900, 600], [1330, 740], [1300, 400], [440, 380]] as const;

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
      {/* Cadre gradué, escales, navires, rose et échelle */}
      <g className={styles.trait}>
        <rect x="14" y="14" width={L - 28} height={H - 28} strokeWidth="3" />
        <rect x="26" y="26" width={L - 52} height={H - 52} strokeWidth="12" strokeDasharray="50 50" />
        <rect x="38" y="38" width={L - 76} height={H - 76} strokeWidth="3" />
      </g>
      {ESCALES.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="13" className={`${styles.trait} ${styles.vide}`} strokeWidth="4" />
          <circle cx={x} cy={y} r="5" className={styles.plein} />
        </g>
      ))}
      <g className={styles.trait}>
        <g transform="translate(635 335) scale(.6)">
          <Navire x={0} y={0} />
        </g>
        <g transform="translate(1110 760) scale(.6)">
          <Navire x={0} y={0} retourne />
        </g>
        <g transform="translate(150 780)" strokeWidth="3">
          <circle r="62" />
          <circle r="54" strokeWidth="8" strokeDasharray="2 12.14" />
          <path className={styles.plein} d="M0-92L13-13 92 0 13 13 0 92-13 13-92 0-13-13z" />
          <path className={styles.vide} d="M0-92V0H-92L-13-13zM0 92V0H92L13 13z" />
        </g>
        <path d="M640 930h320M640 918v24M720 922v16M800 918v24M880 922v16M960 918v24" strokeWidth="4" />
        <path d="M640 930h80M800 930h80" strokeWidth="12" />
      </g>
    </>
  );
}

// --- Mur de drapeaux, en timbres-poste dentelés ---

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
        const x = -170 + (i % 12) * 170 - (ligne % 2) * 85;
        const y = -210 + ligne * 132;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect width="158" height="120" className={styles.timbre} />
            <rect width="158" height="120" className={styles.dents} />
            <image
              href={`/drapeaux/${DRAPEAUX[(i * 7) % DRAPEAUX.length]!}.svg`}
              x="13"
              y="13"
              width="132"
              height="82"
              preserveAspectRatio="xMidYMid slice"
            />
            <rect x="13" y="13" width="132" height="82" fill="none" stroke="#6b6a60" strokeWidth="1.5" />
            <text x="13" y="110" fontSize="13" fill="#4c4b44">
              POSTES
            </text>
            <text x="145" y="110" fontSize="13" fill="#4c4b44" textAnchor="end">
              {(((i * 5) % 9) + 1) * 10} c
            </text>
          </g>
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
      {/* Cercles de l'écliptique, lune et planète à anneaux */}
      <g className={styles.trait} transform={`translate(${L / 2} ${H / 2})`}>
        <circle r="560" strokeWidth="2" opacity="0.7" />
        <circle r="574" strokeWidth="16" strokeDasharray="2 18.04" opacity="0.7" />
        <circle r="590" strokeWidth="1.5" opacity="0.7" />
        <circle r="340" strokeWidth="1.5" strokeDasharray="3 12" />
        <ellipse rx="560" ry="200" strokeWidth="1.5" transform="rotate(-23)" opacity="0.7" />
      </g>
      <g transform="translate(980 170)">
        <circle r="74" className={styles.plein} opacity="0.75" />
        <g className={styles.vide} opacity="0.35">
          <circle cx="-26" cy="-22" r="17" />
          <circle cx="24" cy="-34" r="9" />
          <circle cx="18" cy="16" r="22" />
          <circle cx="-34" cy="28" r="10" />
          <circle cx="-4" cy="50" r="8" />
          <circle cx="50" cy="-6" r="7" />
        </g>
        <path d="M30-68A74 74 0 1 1-38 64 90 90 0 0 0 30-68z" className={styles.vide} opacity="0.4" />
      </g>
      <g transform="translate(640 830) rotate(-18)">
        <circle r="46" className={styles.plein} opacity="0.7" />
        <path d="M-44-14q44 16 88 0M-46 4q46 16 92 0M-40 22q40 14 80 0" fill="none" className={styles.bande} />
        <path d="M-44-12c-60 14-60 34 0 34 70 0 150-26 130-44-6-5-22-6-42-3" className={styles.trait} strokeWidth="9" strokeLinecap="round" />
      </g>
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

const RAYON = 360;

function Globe(): ReactNode {
  return (
    <g transform={`translate(${L / 2} ${H / 2 - 40})`} className={styles.trait} strokeWidth="3">
      <clipPath id="fond-globe-bord">
        <circle r={RAYON} />
      </clipPath>
      {/* Pied tourné */}
      <path
        className={styles.plein}
        d="M-22 392h44c0 22-14 26-10 44 4 12 26 14 34 26h72c22 4 40 12 46 26h-328c6-14 24-22 46-26h72c8-12 30-14 34-26 4-18-10-22-10-44z"
      />
      <path d="M-120 474h240M-34 462h68M-14 436h28" className={styles.creux} strokeWidth="4" strokeLinecap="round" />
      <g transform="rotate(23)">
        {/* Méridien de laiton, gradué */}
        <path d={`M0 ${-RAYON - 40}A${RAYON + 40} ${RAYON + 40} 0 0 1 0 ${RAYON + 40}`} strokeWidth="22" />
        <path d={`M0 ${-RAYON - 40}A${RAYON + 40} ${RAYON + 40} 0 0 1 0 ${RAYON + 40}`} strokeWidth="12" strokeDasharray="3 14.45" className={styles.creux} />
        <path d={`M0 ${-RAYON - 66}V${-RAYON}M0 ${RAYON}V${RAYON + 66}`} strokeWidth="14" strokeLinecap="round" />
        <circle cy={-RAYON - 70} r="13" className={styles.plein} />
        <circle cy={RAYON + 70} r="13" className={styles.plein} />

        <circle r={RAYON} className={styles.sphere} />
        {/* Les terres déroulées défilent derrière le contour : des copies pour boucler sans saut. */}
        <g clipPath="url(#fond-globe-bord)">
          <g className={styles.rotation}>
            {[-6, -2, 2].map((x) => (
              <path key={x} d={TERRE_DEROULEE} className={styles.plein} transform={`translate(${x * RAYON} 0) scale(${RAYON / 100})`} opacity="0.75" />
            ))}
          </g>
          <path d={`M${RAYON * 0.35} ${-RAYON}A${RAYON * 1.1} ${RAYON * 1.1} 0 0 1 ${-RAYON * 0.6} ${RAYON}H${RAYON}V${-RAYON}z`} className={styles.vide} stroke="none" opacity="0.3" />
        </g>
        {[-60, -40, -20, 0, 20, 40, 60].map((lat) => {
          const a = (lat * Math.PI) / 180;
          const demi = rond(RAYON * Math.cos(a));
          return <path key={lat} d={`M${-demi} ${rond(RAYON * Math.sin(a))}H${demi}`} strokeWidth={lat === 0 ? 5 : 2} />;
        })}
        {[0.34, 0.64, 0.87].map((x) => (
          <ellipse key={x} rx={x * RAYON} ry={RAYON} strokeWidth="2" />
        ))}
        <path d={`M0 ${-RAYON}V${RAYON}`} strokeWidth="2" />
        <circle r={RAYON} strokeWidth="8" />
        <path d={`M${-RAYON * 0.8} ${-RAYON * 0.42}A${RAYON * 0.9} ${RAYON * 0.9} 0 0 1 ${-RAYON * 0.36} ${-RAYON * 0.83}`} strokeWidth="12" strokeLinecap="round" />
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
