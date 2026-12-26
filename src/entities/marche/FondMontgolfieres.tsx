import type { ReactNode } from 'react';
import { rond, tour } from './fondOutils';
import styles from './Fond.module.css';

type Couleurs = readonly [string, string, string, string];

/** Moitié droite de l'enveloppe, resserrée : chaque fuseau est l'enveloppe entière à une autre largeur. */
function fuseau(largeur: number): string {
  const x = (n: number) => rond(n * largeur);
  return `M0-150C${x(92)}-150 ${x(130)}-82 ${x(120)}-18 ${x(110)} 38 ${x(56)} 82 ${x(32)} 118H${x(-32)}C${x(-56)} 82 ${x(-110)} 38 ${x(-120)}-18 ${x(-130)}-82 ${x(-92)}-150 0-150z`;
}

const BALLONS: readonly { x: number; y: number; taille: number; duree: number; motif: 'frise' | 'etoiles' | 'uni'; couleurs: Couleurs }[] = [
  { x: 980, y: 330, taille: 0.36, duree: 9, motif: 'uni', couleurs: ['#d2473c', '#f6e7c8', '#d2473c', '#f6e7c8'] },
  { x: 560, y: 380, taille: 0.42, duree: 10, motif: 'uni', couleurs: ['#3f7fae', '#f2c14e', '#3f7fae', '#f2c14e'] },
  { x: 1240, y: 500, taille: 0.62, duree: 12, motif: 'uni', couleurs: ['#7a4fa0', '#e58aa8', '#f6e7c8', '#7a4fa0'] },
  { x: 400, y: 560, taille: 0.75, duree: 13, motif: 'frise', couleurs: ['#2f8a72', '#f6e7c8', '#ef8b2c', '#1f5c6b'] },
  { x: 780, y: 250, taille: 0.9, duree: 14, motif: 'frise', couleurs: ['#e8564a', '#f2c14e', '#f6e7c8', '#3b7f9c'] },
  { x: 175, y: 290, taille: 1.35, duree: 16, motif: 'etoiles', couleurs: ['#28527a', '#3f7fae', '#f6e7c8', '#d2473c'] },
  { x: 1425, y: 270, taille: 1.5, duree: 17, motif: 'frise', couleurs: ['#ef8b2c', '#d2473c', '#f2c14e', '#7c2f45'] },
  { x: 1500, y: 700, taille: 0.7, duree: 12, motif: 'uni', couleurs: ['#4a9488', '#f6e7c8', '#4a9488', '#f6e7c8'] },
  { x: 80, y: 700, taille: 0.6, duree: 11, motif: 'uni', couleurs: ['#f2c14e', '#2f8a72', '#f2c14e', '#d2473c'] },
];

function Ballon({ x, y, taille, duree, motif, couleurs }: (typeof BALLONS)[number]) {
  const bord = `ballon-${x}`;
  return (
    <g transform={`translate(${x} ${y}) scale(${taille})`}>
      <g className={styles.flotte} style={{ animationDuration: `${duree}s`, animationDelay: `${-duree / 3}s` }}>
        <clipPath id={bord}>
          <path d={fuseau(1)} />
        </clipPath>
        {([1, 0.76, 0.48, 0.18] as const).map((l, i) => (
          <path key={l} d={fuseau(l)} fill={couleurs[i]} />
        ))}
        <g clipPath={`url(#${bord})`}>
          {motif === 'frise' && (
            <>
              <path d="M-140-46Q0-12 140-46V6Q0 40-140 6z" fill={couleurs[3]} />
              {tour(9).map((i) => {
                const px = -112 + i * 28;
                const py = rond(-4 - (px * px) / 720);
                return <path key={i} d={`M${px} ${py - 18}l13 18-13 18-13-18z`} fill={couleurs[1]} />;
              })}
            </>
          )}
          {motif === 'etoiles' &&
            [[-80, -72], [-84, -20], [-66, 28], [80, -72], [84, -20], [66, 28]].map(([px, py]) => (
              <path key={`${px}${py}`} d={`M${px} ${py! - 15}q3 12 14 15-11 3-14 15-3-12-14-15 11-3 14-15z`} fill="#f6e7c8" />
            ))}
          {/* Ombre à droite, éclat à gauche */}
          <path d="M40-160C120-90 120 40 34 130H160V-160z" fill="#101a2c" opacity="0.2" />
          <path d="M-52-128C-96-90-104-40-92 6" fill="none" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" opacity="0.45" />
        </g>
        <path d="M-32 116h64l-6 16h-52z" fill={couleurs[0]} />
        <path className={styles.scintille} d="M0 128q13 16 0 32-13-16 0-32z" fill="#ffb02e" style={{ animationDuration: '2s' }} />
        <path d="M-26 132L-20 178M26 132L20 178M-9 132L-8 178M9 132L8 178" stroke="#7a5433" strokeWidth="2.5" />
        {/* Passagers et nacelle d'osier */}
        <circle cx="-9" cy="169" r="7" fill="#e0ac84" />
        <circle cx="9" cy="171" r="6" fill="#8a5a3a" />
        <path d="M-23 177h46l-5 34h-36z" fill="#a8713c" />
        <path d="M-21 188h42M-19 199h38M-10 180v30M2 180v30M13 180v30" stroke="#6f4522" strokeWidth="2.5" />
        <path d="M-26 174h52v7h-52z" fill="#6f4522" />
      </g>
    </g>
  );
}

const Pin = ({ x, y, taille }: { x: number; y: number; taille: number }) => (
  <g transform={`translate(${x} ${y}) scale(${taille})`}>
    <path d="M-4-10h8V6h-8z" fill="#6f4522" />
    <path d="M0-92l22 34H12l20 28H18l20 26h-76l20-26h-14l20-28h-10z" fill="#24604a" />
    <path d="M0-92l22 34H12l20 28H18l20 26H4z" fill="#1b4b3a" />
  </g>
);

const Nuage = ({ x, y, taille }: { x: number; y: number; taille: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${taille})`}
    className={styles.cime}
    opacity="0.55"
    d="M-120 30a34 34 0 0 1 6-67 52 52 0 0 1 92-30 62 62 0 0 1 104 22 38 38 0 0 1 32 75z"
  />
);

/** Montgolfières : un matin au-dessus des montagnes, la rivière en bas. */
export function FondMontgolfieres(): ReactNode {
  return (
    <>
      <circle cx="1080" cy="250" r="210" fill="#ffd98a" opacity="0.22" />
      <circle cx="1080" cy="250" r="120" fill="#ffd98a" opacity="0.85" />
      <g className={styles.traverse} style={{ animationDuration: '160s', animationDelay: '-70s' }}>
        <Nuage x={0} y={130} taille={1} />
        <Nuage x={-330} y={420} taille={0.7} />
      </g>
      <g className={styles.traverse} style={{ animationDuration: '210s', animationDelay: '-150s' }}>
        <Nuage x={0} y={330} taille={0.9} />
      </g>

      {/* Chaîne lointaine, sommets enneigés */}
      <path className={styles.loin} d="M0 690L130 540 230 620 390 430 520 590 640 500 790 660 930 470 1060 600 1210 420 1370 590 1480 500 1600 610V1000H0z" />
      <path
        className={styles.cime}
        d="M390 430l58 71-26-6-20 24-24-30-28 26-15-19zM930 470l52 52-28-3-18 23-22-28-26 16-10-7zM1210 420l66 71-32-7-22 28-26-34-32 24-14-17zM130 540l38 31-22 2-16 18-16-20-16 2zM640 500l46 49-24-6-18 22-22-26-22 6zM1480 500l48 44-26-4-20 24-24-28-18 4z"
      />
      <path className={styles.milieu} d="M0 800Q180 640 380 730T760 710 1140 730 1600 670V1000H0z" />
      {/* Rivière qui serpente jusqu'au premier plan */}
      <path d="M880 716q-108 38-28 68t-40 82-150 134h330q10-80 60-128t-84-94-88-62z" fill="#7fc0d8" opacity="0.8" />
      <path d="M838 760h34M812 832h70M800 900h120M760 960h90" stroke="#f3fbff" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
      <path className={styles.pres} d="M0 860Q240 770 470 850T690 1000H0zM1600 820Q1330 760 1120 850T940 1000H1600z" />
      {[[40, 880, 1.2], [130, 860, 0.9], [230, 850, 1.3], [330, 870, 0.9], [420, 890, 1.1], [540, 950, 1.3], [1130, 900, 1], [1220, 860, 1.25], [1320, 850, 0.9], [1410, 850, 1.3], [1540, 870, 1.1]].map(([x, y, t]) => (
        <Pin key={x} x={x!} y={y!} taille={t!} />
      ))}
      <path
        d="M640 160q14-16 28 0 14-16 28 0M700 196q11-13 22 0 11-13 22 0M1120 130q12-14 24 0 12-14 24 0"
        className={styles.trait}
        strokeWidth="5"
        strokeLinecap="round"
      />
      {BALLONS.map((b) => (
        <Ballon key={b.x} {...b} />
      ))}
    </>
  );
}
