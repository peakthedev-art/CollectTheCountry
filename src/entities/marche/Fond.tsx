import type { ReactNode } from 'react';
import { Logo } from '@/shared/Logo';
import { etoile } from '@/shared/etoile';
import { TERRE_DEROULEE } from '@/shared/terre';
import { FondMerveilles } from './FondMerveilles';
import { FondMontgolfieres } from './FondMontgolfieres';
import { FondRecif } from './FondRecif';
import { FondSafari } from './FondSafari';
import { rond, suite, tour } from './fondOutils';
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
      {/* Hors de la scène, au ras du bord : le contenu de la page ne le recouvre jamais. */}
      {id === 'fond-beta' && <span className={styles.signature}>thibault</span>}
    </div>
  );
}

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

// --- Bêta-testeur : la chasse aux bugs, tout en images ---

const TRAIT_BUG = '#1f2a33';

/** Un vrai bug, vu de dessus, la tête en haut. */
function Insecte({ x, y, angle = 0, taille = 1, couleur = '#e8564a' }: { x: number; y: number; angle?: number; taille?: number; couleur?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${taille})`} strokeLinecap="round" strokeLinejoin="round">
      <path className={styles.trait} strokeWidth="6" d="M-24-12l-22-14-6-16M-27 8h-28l-12 10M-24 26l-20 14-4 18M24-12l22-14 6-16M27 8h28l12 10M24 26l20 14 4 18M-8-44c-4-14-12-20-22-22M8-44c4-14 12-20 22-22" />
      <path d="M-17-24v-8a17 17 0 0 1 34 0v8z" fill={TRAIT_BUG} />
      <path d="M0-26c21 0 30 17 30 36S17 53 0 53s-30-24-30-43 9-36 30-36z" fill={couleur} />
      <path d="M0-26v78M-28-6q28 13 56 0" stroke={TRAIT_BUG} strokeWidth="4" fill="none" />
      <g fill={TRAIT_BUG}>
        <circle cx="-14" cy="14" r="6" />
        <circle cx="14" cy="14" r="6" />
        <circle cx="-9" cy="34" r="5" />
        <circle cx="9" cy="34" r="5" />
      </g>
      <g fill="#ffffff">
        <circle cx="-7" cy="-36" r="4.5" />
        <circle cx="7" cy="-36" r="4.5" />
      </g>
      <path d="M-20-2q4-14 13-17" stroke="#ffffff" strokeWidth="4" fill="none" opacity="0.7" />
    </g>
  );
}

function Engrenage({ x, y, r, couleur }: { x: number; y: number; r: number; couleur: string }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={couleur}>
      {tour(8).map((i) => (
        <rect key={i} x={-r * 0.2} y={-r * 1.28} width={r * 0.4} height={r * 0.6} rx={r * 0.07} transform={`rotate(${i * 45})`} />
      ))}
      <circle r={r} />
      <circle r={r * 0.45} className={styles.vide} />
      <circle r={r * 0.72} fill="none" stroke={TRAIT_BUG} strokeWidth="4" opacity="0.35" />
    </g>
  );
}

function BetaTesteur(): ReactNode {
  return (
    <>
      {/* Pistes laissées par les bugs */}
      <path
        className={styles.trait}
        strokeWidth="6"
        strokeDasharray="2 20"
        strokeLinecap="round"
        opacity="0.6"
        d="M-20 420C150 380 260 470 380 380S560 60 700 90M1620 520C1480 470 1360 560 1240 480S1130 250 1080 160M330 1020C380 900 520 940 610 880S760 660 880 640"
      />
      <Engrenage x={400} y={560} r={78} couleur="#8d95a1" />
      <Engrenage x={513} y={662} r={52} couleur="#d49a5a" />
      <Engrenage x={1262} y={770} r={64} couleur="#8d95a1" />

      {/* Filet à bugs, au bord gauche */}
      <g transform="translate(120 190) rotate(-28)" strokeLinecap="round" strokeLinejoin="round">
        <path d="M0 78v260" stroke="#a5673c" strokeWidth="20" fill="none" />
        <path d="M0 250v88" stroke="#c8402f" strokeWidth="24" fill="none" />
        <path d="M-92 0C-96-120-30-176 40-168 96-160 92-70 92 0z" fill="#dfe9ef" opacity="0.75" />
        <path d="M-60-4C-60-80-20-140 40-168M-20-2C-14-70 10-130 40-168M24-2C30-60 44-110 40-168M62-4C70-60 66-120 40-168M-88-50q90 24 178-4M-70-104q80 22 156-10" fill="none" stroke="#7f95a3" strokeWidth="4" />
        <ellipse rx="94" ry="26" fill="none" stroke="#f2c14e" strokeWidth="14" />
        <path d="M0 26v56" stroke="#f2c14e" strokeWidth="16" />
      </g>
      <Insecte x={86} y={92} angle={40} taille={0.75} couleur="#7ccb7a" />

      {/* Bocal de bugs attrapés, en bas à gauche */}
      <g transform="translate(130 740)">
        <path d="M-104-120q-26 20-26 56V130q0 34 34 34H96q34 0 34-34V-64q0-36-26-56z" fill="#cfe6ee" opacity="0.45" />
        <Insecte x={-62} y={96} angle={-70} taille={0.95} couleur="#e8564a" />
        <Insecte x={54} y={104} angle={64} taille={0.95} couleur="#f2c14e" />
        <Insecte x={-10} y={18} angle={160} taille={0.9} couleur="#5fb0d6" />
        <Insecte x={76} y={-22} angle={-28} taille={0.75} couleur="#7ccb7a" />
        <Insecte x={-80} y={-32} angle={12} taille={0.75} couleur="#b48ad8" />
        <path d="M-104-120q-26 20-26 56V130q0 34 34 34H96q34 0 34-34V-64q0-36-26-56z" fill="none" stroke="#9fc3cf" strokeWidth="9" />
        <path d="M-106-52V84" stroke="#ffffff" strokeWidth="12" strokeLinecap="round" opacity="0.8" />
        <rect x="-116" y="-164" width="232" height="50" rx="12" fill="#d49a5a" />
        <path d="M-88-160v42M-52-160v42M-16-160v42M20-160v42M56-160v42M92-160v42" stroke="#8a5a35" strokeWidth="5" />
      </g>

      {/* Vieil ordinateur en panne : un bug mange l'écran */}
      <g transform="translate(800 330)" strokeLinejoin="round" strokeLinecap="round">
        <path d="M-70 170H70l16 46H-86z" fill="#b9ad93" />
        <rect x="-150" y="210" width="300" height="26" rx="10" fill="#cfc4aa" />
        <rect x="-215" y="-180" width="430" height="356" rx="30" fill="#e2d8c0" />
        <path d="M185-180a30 30 0 0 1 30 30v296a30 30 0 0 1-30 30h-24V-180z" fill="#c4b898" />
        <rect x="-180" y="-148" width="330" height="262" rx="20" fill="#17384a" />
        <Insecte x={-16} y={-22} angle={18} taille={1.7} couleur="#7ccb7a" />
        <path d="M150-60l-44 18 14 26-40 14 10 30M106-42l-22-28M120-16l30 10" fill="none" stroke="#dff3fa" strokeWidth="5" />
        <path d="M-158-60q0-66 50-70" fill="none" stroke="#ffffff" strokeWidth="8" opacity="0.5" />
        <g fill="#8a5a35">
          <circle cx="182" cy="-110" r="10" />
          <circle cx="182" cy="-76" r="10" />
        </g>
        <circle className={styles.scintille} cx="182" cy="140" r="9" fill="#e8564a" />
        {/* Pansement */}
        <g transform="translate(-172 -152) rotate(-38)">
          <rect x="-66" y="-20" width="132" height="40" rx="20" fill="#efb98d" />
          <rect x="-22" y="-20" width="44" height="40" fill="#f8d9bd" />
          <g fill="#b57a50">
            <circle cx="-44" r="4" />
            <circle cx="44" r="4" />
            <circle cx="-8" cy="-7" r="3" />
            <circle cx="8" cy="7" r="3" />
          </g>
        </g>
      </g>

      {/* Loupe, au bord droit */}
      <g transform="translate(1470 260)">
        <path d="M-84 84l-118 118" stroke="#8a5a35" strokeWidth="40" strokeLinecap="round" />
        <path d="M-108 100l-76 76" stroke="#c98d5c" strokeWidth="9" strokeLinecap="round" />
        <circle r="122" fill="#cfe6ee" opacity="0.5" />
        <Insecte x={0} y={4} angle={-24} taille={1.5} couleur="#e8564a" />
        <circle r="122" fill="none" stroke="#f2c14e" strokeWidth="22" />
        <path d="M-84-40A92 92 0 0 1-40-84" fill="none" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" />
      </g>

      {/* Fiole qui bouillonne, en bas à droite */}
      <g transform="translate(1480 760)" strokeLinejoin="round" strokeLinecap="round">
        <path d="M-30-170v98L-118 96q-16 44 34 44H84q50 0 34-44L30-72v-98z" fill="#cfe6ee" opacity="0.45" />
        <path d="M-66-4q34-22 66 0t66 0l50 100q14 38-32 38H-84q-46 0-32-38z" fill="#7ccb7a" />
        <g fill="#d8f5cf">
          <circle cx="-34" cy="70" r="15" />
          <circle cx="26" cy="92" r="11" />
          <circle cx="38" cy="38" r="9" />
          <circle className={styles.scintille} cx="-4" cy="-56" r="11" />
          <circle className={styles.scintille} cx="8" cy="-112" r="8" />
        </g>
        <path d="M-30-170v98L-118 96q-16 44 34 44H84q50 0 34-44L30-72v-98M-44-172h88" fill="none" stroke="#9fc3cf" strokeWidth="10" />
      </g>

      {/* Manette */}
      <g transform="translate(790 790) rotate(-8)">
        <path d="M-120-74h240c60 0 86 70 92 132 5 56-52 70-84 26L96 44H-96l-32 40c-32 44-89 30-84-26 6-62 32-132 92-132z" fill="#5b6fa8" />
        <path d="M-138-34h26v26h26v26h-26v26h-26V18h-26V-8h26z" fill="#22303f" />
        <circle cx="100" cy="-32" r="15" fill="#f2c14e" />
        <circle cx="134" cy="2" r="15" fill="#e8564a" />
        <circle cx="66" cy="2" r="15" fill="#5fb0d6" />
        <circle cx="100" cy="36" r="15" fill="#7ccb7a" />
        <path d="M-26-20h20M8-20h20" stroke="#22303f" strokeWidth="10" strokeLinecap="round" />
      </g>

      {/* Clé, tournevis, et le seul mot du dessin */}
      <g transform="translate(1150 610) rotate(38)">
        <path d="M-15-60V110a15 15 0 0 0 30 0V-60a46 46 0 0 0 22-76l-16 40H-21l-16-40a46 46 0 0 0 22 76z" fill="#aeb8c2" />
      </g>
      <g transform="translate(330 250) rotate(32)">
        <path d="M-8-20h16V90l-4 22h-8l-4-22z" fill="#aeb8c2" />
        <path d="M-22-130q22-16 44 0v88q0 20-14 24H-8q-14-4-14-24z" fill="#e8564a" />
        <path d="M-7-118v72M8-118v72" stroke="#8f2b22" strokeWidth="6" strokeLinecap="round" />
      </g>
      <g transform="translate(1222 130) rotate(-12)">
        <rect x="-106" y="-50" width="212" height="100" rx="14" fill="none" stroke="#e8564a" strokeWidth="10" />
        <text y="25" fontSize="68" textAnchor="middle" letterSpacing="6" fill="#e8564a">
          BÊTA
        </text>
      </g>

      {/* Bugs en liberté */}
      <Insecte x={720} y={74} angle={84} taille={0.75} couleur="#f2c14e" />
      <Insecte x={1070} y={130} angle={-20} taille={0.6} couleur="#5fb0d6" />
      <Insecte x={330} y={905} angle={24} taille={0.95} couleur="#b48ad8" />
      <Insecte x={1010} y={640} angle={78} taille={0.8} couleur="#e8564a" />
      <Insecte x={1290} y={930} angle={-60} taille={0.75} couleur="#f2c14e" />
      <Insecte x={1390} y={545} angle={-82} taille={0.7} couleur="#7ccb7a" />
      <g className={styles.promenade}>
        <Insecte x={0} y={950} angle={90} taille={0.7} couleur="#5fb0d6" />
      </g>
    </>
  );
}

// --- Noël : un village sous la neige, la nuit du réveillon ---

const BOULES = ['#e8564a', '#f2c14e', '#5fb0d6', '#e8564a', '#7ccb7a'];

/** Sapin enneigé, son pied en 0, 0. */
function Sapin({ x, y, taille = 1 }: { x: number; y: number; taille?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${taille})`}>
      <path d="M-9-24h18V6H-9z" fill="#8a5a35" />
      <path d="M0-210l46 66H28l44 60H46l50 66H-96l50-66H-72l44-60H-46z" fill="#3f8f62" />
      <path d="M0-210l46 66q-14-12-24 0-12-14-22 0-12-14-22 0-10-12-24 0zM-72-84l14-19q14 13 28 0 14 14 30 0 14 14 30 0 14 13 28 0l14 19q-16-9-26 2-12-13-24 0-12-14-22 0-12-14-22 0-12-13-24 0-10-11-26-2z" className={styles.neige} />
    </g>
  );
}

/** Chalet aux fenêtres allumées, le bas de sa façade en 0, 0. */
function Chalet({ x, y, taille = 1, mur }: { x: number; y: number; taille?: number; mur: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${taille})`}>
      <path d="M44-190h30v70H44z" fill="#8c4a3a" />
      <path d="M40-198h38v14H40z" className={styles.neige} />
      <path d="M-92-100L0-172l92 72V10H-92z" fill={mur} />
      <path d="M-120-84L0-182l120 98-16 14L0-152-104-70z" className={styles.neige} />
      <path d="M-20 10v-58a20 20 0 0 1 40 0V10z" fill="#5c3524" />
      <circle cx="11" cy="-20" r="3.5" fill="#f2c14e" />
      <g fill="#ffd76a">
        <path d="M-72-62h36v36h-36zM36-62h36v36H36z" />
        <circle cy="-104" r="14" />
      </g>
      <path d="M-54-62v36M-72-44h36M54-62v36M36-44h36M0-118v28M-14-104h28" stroke="#5c3524" strokeWidth="4" />
      <circle cy="-54" r="10" fill="none" stroke="#3f8f62" strokeWidth="6" />
      <path d="M58-206c-14-16 12-24 0-42s14-24 4-42" fill="none" className={styles.neigeTrait} strokeWidth="7" strokeLinecap="round" opacity="0.6" />
    </g>
  );
}

function Cadeau({ x, y, l, h, papier, ruban }: { x: number; y: number; l: number; h: number; papier: string; ruban: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-l / 2} y={-h} width={l} height={h} rx="4" fill={papier} />
      <path d={`M0 ${-h}V0M${-l / 2} ${-h * 0.55}H${l / 2}`} stroke={ruban} strokeWidth="9" />
      <path d={`M0 ${-h}c-10-26-38-22-30-6 4 8 18 8 30 6 12 2 26 2 30-6 8-16-20-20-30 6z`} fill={ruban} />
    </g>
  );
}

/** Traîneau et ses rennes, en ombre devant la lune. */
function Traineau() {
  const renne = 'M0 0q4-12 18-12h30l14-18-6-16 8 8 2-12 6 12 10-8-4 16 16 6-2 8-16-1-12 22-4 26 10 14h-8l-10-14 2-16H24l-8 14 4 16h-8L8 24l6-16z';
  return (
    <g transform="translate(1062 196) rotate(-9)" className={styles.ombre}>
      <path d="M-130-34q8 34 44 34h70q28 0 30-34 12-4 18 6-6 40-48 42l4 14h26q10 0 14-10l8 4q-6 16-22 16h-130q-14 0-14-12h16l-6-16q-22-10-22-44z" />
      <path d="M-120-24q-16-50 26-58 40 0 40 50l-8 24h-50z" />
      <circle cx="-26" cy="-54" r="15" />
      <path d="M-46 2q-4-46 20-46t24 46zM-38-62q10-26 34-14l10 14-14-4-4 8z" />
      <path d={renne} transform="translate(66 -26) scale(.8)" />
      <path d={renne} transform="translate(160 -34) scale(.8)" />
      <path d="M-6-34q60 14 90-4t96-4" fill="none" className={styles.ombreTrait} strokeWidth="3" />
    </g>
  );
}

function Noel(): ReactNode {
  const alea = suite(2512);
  const flocons = tour(90).map(() => ({ x: rond(alea() * L), y: rond(alea() * H), r: rond(2 + alea() * 5) }));
  // Guirlande de la cime au bas du grand sapin : une boule tous les pas.
  const rangs = [
    { y: -400, l: 60 },
    { y: -300, l: 100 },
    { y: -190, l: 150 },
    { y: -80, l: 190 },
  ];
  return (
    <>
      <g className={styles.neige}>
        {flocons.slice(0, 60).map((f, i) => (
          <circle key={i} cx={f.x} cy={rond(f.y * 0.6)} r={rond(f.r * 0.35)} />
        ))}
      </g>
      {/* Lune */}
      <circle cx="1090" cy="190" r="190" fill="#ffe9a8" opacity="0.25" />
      <circle cx="1090" cy="190" r="138" fill="#ffe9a8" />
      <g fill="#ecca7c">
        <circle cx="1040" cy="110" r="20" />
        <circle cx="1150" cy="272" r="26" />
        <circle cx="1022" cy="262" r="13" />
        <circle cx="1170" cy="120" r="12" />
      </g>
      <Traineau />

      {/* Collines, de la plus lointaine à la plus proche */}
      <path d="M0 640Q220 500 470 610T940 590 1310 600 1600 540V1000H0z" className={styles.colline} opacity="0.35" />
      <Sapin x={90} y={650} taille={0.8} />
      <Sapin x={210} y={612} taille={0.65} />
      <Sapin x={1230} y={620} taille={0.7} />
      <Sapin x={1520} y={620} taille={0.9} />
      <path d="M0 780Q260 640 560 730T1130 720 1600 690V1000H0z" className={styles.colline} opacity="0.6" />
      <Chalet x={330} y={750} mur="#b5654a" />
      <Chalet x={1330} y={770} taille={1.15} mur="#a8783f" />
      <Sapin x={150} y={790} taille={1.15} />
      <Sapin x={500} y={775} taille={0.8} />
      <Sapin x={1140} y={780} taille={0.95} />
      <Sapin x={1530} y={800} taille={1.2} />
      <path d="M0 900Q330 790 720 860T1240 850 1600 830V1000H0z" className={styles.colline} />

      {/* Grand sapin de la place */}
      <g transform="translate(800 890)">
        <path d="M-26-50h52V6h-52z" fill="#8a5a35" />
        <path d="M0-560l104 142H64l98 126H104l112 130H142l116 132H-258l116-132H-216l112-130H-162L-64-418H-104z" fill="#2f8055" />
        <path d="M0-560l104 142H64l98 126H104l112 130H142l116 132H60q80-60 20-130 40-90-20-150 20-90-60-220z" fill="#246845" />
        {rangs.map((g, i) => (
          <g key={g.y}>
            <path d={`M${-g.l} ${g.y}Q0 ${g.y + 70} ${g.l} ${g.y - 14}`} fill="none" stroke="#f2c14e" strokeWidth="6" />
            {tour(3 + i).map((k) => {
              const t = (k + 0.5) / (3 + i);
              return (
                <circle
                  key={k}
                  className={(i + k) % 2 ? styles.scintille : undefined}
                  cx={rond(-g.l + 2 * g.l * t)}
                  cy={rond(g.y + 140 * t * (1 - t) - 14 * t * t + 16)}
                  r="14"
                  fill={BOULES[(i * 2 + k) % BOULES.length]}
                />
              );
            })}
          </g>
        ))}
        <path d={etoile(0, -574, 52)} fill="#ffd54a" stroke="#c98e1c" strokeWidth="6" strokeLinejoin="round" />
        <Cadeau x={-170} y={16} l={92} h={70} papier="#d2473c" ruban="#ffe9a8" />
        <Cadeau x={-72} y={30} l={70} h={92} papier="#3f7fae" ruban="#fbf3da" />
        <Cadeau x={86} y={30} l={104} h={62} papier="#f2c14e" ruban="#b3352b" />
        <Cadeau x={186} y={14} l={66} h={84} papier="#7a4fa0" ruban="#ffe9a8" />
      </g>

      {/* Bonhomme de neige */}
      <g transform="translate(1120 930)">
        <g className={styles.bonhomme} strokeWidth="5">
          <circle cy="-46" r="62" />
          <circle cy="-140" r="44" />
          <circle cy="-210" r="33" />
        </g>
        <path d="M-40-236h80v9h-80zM-26-290h52v56h-52z" fill="#33393f" />
        <path d="M-26-250h52v12h-52z" fill="#d2473c" />
        <path d="M-34-184q34 18 68 0v14q-34 18-68 0zM16-172l14 48-18 4-10-46z" fill="#d2473c" />
        <path d="M0-212l-34 10 34 0z" fill="#ef8b2c" />
        <g fill="#33393f">
          <circle cx="-12" cy="-220" r="4.5" />
          <circle cx="11" cy="-220" r="4.5" />
          <circle cy="-148" r="5" />
          <circle cy="-126" r="5" />
        </g>
        <path d="M-40-146l-54-36M-78-170l-4-22M40-146l54-40M80-174l20 2" fill="none" stroke="#8a5a35" strokeWidth="7" strokeLinecap="round" />
      </g>

      {/* Guirlande tendue en haut */}
      <path d="M0 30Q200 130 400 40T800 40 1200 40 1600 30" fill="none" className={styles.neigeTrait} strokeWidth="4" />
      {tour(20).map((i) => {
        const x = 40 + i * 80;
        const creux = Math.abs(Math.sin((x / 400) * Math.PI));
        const y = Math.floor(x / 400) % 2 ? 40 - creux * 44 : 36 + creux * 46;
        return (
          <g key={i} transform={`translate(${x} ${rond(y)})`} className={i % 2 ? styles.scintille : undefined}>
            <path d="M-5 0h10v9H-5z" fill="#8d95a1" />
            <path d="M-8 9h16q6 18-8 32-14-14-8-32z" fill={BOULES[i % BOULES.length]} />
          </g>
        );
      })}

      {/* Neige : deux copies l'une sous l'autre, pour tomber sans saut */}
      {tour(2).map((plan) => (
        <g key={plan} className={`${styles.neige} ${styles.tombe}`} style={{ animationDuration: `${26 + plan * 16}s` }}>
          {[0, -H].map((dy) =>
            flocons
              .filter((_, i) => i % 2 === plan)
              .map((f, i) => <circle key={`${dy}-${i}`} cx={f.x} cy={rond(f.y + dy)} r={plan ? rond(f.r * 0.6) : f.r} />),
          )}
        </g>
      ))}
    </>
  );
}

const MOTIFS: Record<string, () => ReactNode> = {
  'fond-beta': BetaTesteur,
  'fond-noel': Noel,
  'fond-relief': Relief,
  'fond-passeport': Passeport,
  'fond-portulan': Portulan,
  'fond-planisphere': Planisphere,
  'fond-drapeaux': MurDeDrapeaux,
  'fond-constellations': Constellations,
  'fond-globe': Globe,
  'fond-montgolfieres': FondMontgolfieres,
  'fond-merveilles': FondMerveilles,
  'fond-recif': FondRecif,
  'fond-safari': FondSafari,
};
