import type { ReactNode } from 'react';
import { rond, suite, tour } from './fondOutils';
import styles from './Fond.module.css';

const H = 1000;

type Poisson = { x: number; y: number; taille: number; corps: string; raies: string; nageoires: string };

/** Bancs qui traversent : chacun à sa vitesse, `x` décalé derrière le premier. */
const BANCS: readonly { duree: number; retard: number; poissons: readonly Poisson[] }[] = [
  {
    duree: 95,
    retard: 40,
    poissons: [
      { x: 0, y: 330, taille: 1.25, corps: '#f2862c', raies: '#fff4e0', nageoires: '#d2592a' },
      { x: -170, y: 420, taille: 0.95, corps: '#f2862c', raies: '#fff4e0', nageoires: '#d2592a' },
    ],
  },
  {
    duree: 70,
    retard: 12,
    poissons: tour(7).map((i) => ({
      x: -i * 74 - (i % 2) * 20,
      y: 210 + ((i * 53) % 130),
      taille: 0.5,
      corps: '#f2cf4a',
      raies: '#3a6fa8',
      nageoires: '#e0a530',
    })),
  },
  {
    duree: 120,
    retard: 95,
    poissons: [
      { x: 0, y: 610, taille: 1.4, corps: '#3f7fc0', raies: '#f2cf4a', nageoires: '#f2cf4a' },
      { x: -260, y: 560, taille: 0.85, corps: '#b86aa8', raies: '#f6d9ee', nageoires: '#8f4c86' },
    ],
  },
];

/** Poisson tourné vers la droite, dans le sens où il nage. */
const DessinPoisson = ({ x, y, taille, corps, raies, nageoires }: Poisson) => (
  <g transform={`translate(${x} ${y}) scale(${taille})`}>
    <path d="M-52 0L-98-34Q-86 0-98 34z" fill={nageoires} />
    <path d="M-26-34Q0-66 34-30zM-14 34Q0 58 22 32z" fill={nageoires} />
    <path d="M70 4Q40-42-6-40-46-34-62 0-46 34-6 40 40 42 70 4z" fill={corps} />
    <path d="M22-37Q36 0 22 38L6 40Q18 0 6-40zM-24-37Q-12 0-24 37L-38 30Q-28 0-38-30z" fill={raies} />
    <path d="M-2 6Q-22 4-26 22-8 26-2 6z" fill={nageoires} />
    <circle cx="46" cy="-8" r="8" fill="#ffffff" />
    <circle cx="48" cy="-8" r="4.5" fill="#14202c" />
  </g>
);

/** Corail branchu : un tronc et des rameaux arrondis. */
const Corail = ({ x, y, taille, couleur }: { x: number; y: number; taille: number; couleur: string }) => (
  <path
    transform={`translate(${x} ${y}) scale(${taille})`}
    d="M0 20V-60M0-20Q-46-30-50-92M-34-56Q-66-62-74-100M0-60Q-4-110-24-140M0-60Q14-100 34-136M0-34Q48-40 56-100M42-64Q76-70 84-112M-14-112Q8-128 6-158"
    fill="none"
    stroke={couleur}
    strokeWidth="17"
    strokeLinecap="round"
  />
);

/** Éponges en tuyaux. */
const Eponge = ({ x, y, taille, couleur, fond }: { x: number; y: number; taille: number; couleur: string; fond: string }) => (
  <g transform={`translate(${x} ${y}) scale(${taille})`}>
    <path d="M-52 20L-58-70H-22L-18 20zM-20 20L-20-120H20V20zM18 20L26-50H60L52 20z" fill={couleur} />
    <g fill={fond}>
      <ellipse cx="-40" cy="-70" rx="18" ry="8" />
      <ellipse cy="-120" rx="20" ry="9" />
      <ellipse cx="43" cy="-50" rx="17" ry="7" />
    </g>
  </g>
);

const Algue = ({ x, y, taille }: { x: number; y: number; taille: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${taille})`}
    d="M0 20Q-34-40 0-90T0-200M26 20Q56-30 28-80T36-160M-28 20Q-54-20-30-60T-40-120"
    fill="none"
    stroke="#3f8f62"
    strokeWidth="13"
    strokeLinecap="round"
  />
);

const Meduse = ({ x, y, taille, duree }: { x: number; y: number; taille: number; duree: number }) => (
  <g transform={`translate(${x} ${y}) scale(${taille})`}>
    <g className={styles.flotte} style={{ animationDuration: `${duree}s` }}>
      <path d="M-44 6Q-58 60-40 110T-46 180M-15 10Q-28 70-10 120T-18 210M15 10Q28 60 10 116T20 200M44 6Q58 54 40 104T48 170" fill="none" stroke="#f3b6d4" strokeWidth="7" strokeLinecap="round" />
      <path d="M-74 10Q-78-78 0-80 78-78 74 10 56 24 37 10 18 24 0 10-18 24-37 10-56 24-74 10z" fill="#e58ab8" />
      <path d="M-50-14Q-44-56-10-62" fill="none" stroke="#ffe3f0" strokeWidth="9" strokeLinecap="round" />
    </g>
  </g>
);

const Tortue = () => (
  <g className={styles.flotte} style={{ animationDuration: '15s' }}>
    <g transform="translate(1040 400) rotate(-10)">
      <g fill="#6fa46a">
        <path d="M54 30Q96 96 60 150 16 110 14 44z" />
        <path d="M-70 24Q-116 56-124 98-78 88-46 40z" />
        <path d="M66-34Q124-74 150-126 82-116 34-50z" />
        <path d="M100-16Q132-46 168-24 182 0 160 18 128 26 100 14z" />
        <path d="M-106-4l-34-8 26 22z" />
      </g>
      <ellipse rx="112" ry="62" fill="#8a5c34" />
      <ellipse rx="98" ry="50" fill="#b98146" />
      <path d="M-30-48L-10-20H34L54-42M-10-20L-34 6-12 30H32L56 4 34-20M-34 6H-98M56 4H98M-12 30L-30 47M32 30L48 44" fill="none" stroke="#6f4522" strokeWidth="6" strokeLinejoin="round" />
      <circle cx="146" cy="-8" r="5" fill="#14202c" />
    </g>
  </g>
);

const alea = suite(4242);
const BULLES = tour(34).map(() => ({ x: rond(alea() * 1600), y: rond(alea() * H), r: rond(4 + alea() * 12) }));

/** Récif de corail : la lumière descend, les poissons passent, les bulles montent. */
export function FondRecif(): ReactNode {
  return (
    <>
      {/* Rayons du soleil sous la surface */}
      <g fill="#fff6cf" opacity="0.3">
        <path d="M260-20h110L170 760H-60z" />
        <path d="M640-20h80L640 700H470z" className={styles.scintille} style={{ animationDuration: '9s' }} />
        <path d="M980-20h130l130 780H1000z" />
        <path d="M1380-20h80l240 700h-190z" className={styles.scintille} style={{ animationDuration: '12s' }} />
      </g>

      <path className={styles.loin} d="M0 760Q90 640 190 690T360 650 540 740 760 700 960 750 1160 660 1340 710 1500 640 1600 690V1000H0z" />
      <path className={styles.milieu} d="M0 850Q160 740 320 800T660 830 980 800 1300 780 1600 840V1000H0z" />

      <Meduse x={420} y={250} taille={0.95} duree={12} />
      <Meduse x={1330} y={200} taille={0.65} duree={9} />
      <Tortue />

      {BANCS.map((b) => (
        <g key={b.duree} className={styles.traverse} style={{ animationDuration: `${b.duree}s`, animationDelay: `${-b.retard}s` }}>
          {b.poissons.map((p) => (
            <DessinPoisson key={p.x} {...p} />
          ))}
        </g>
      ))}

      <Algue x={90} y={900} taille={1.2} />
      <Algue x={700} y={900} taille={0.9} />
      <Algue x={1180} y={890} taille={1.15} />
      <Corail x={250} y={890} taille={1.25} couleur="#e8564a" />
      <Corail x={860} y={900} taille={1} couleur="#ef8b2c" />
      <Corail x={1480} y={890} taille={1.4} couleur="#d65a8a" />
      <Corail x={1050} y={910} taille={0.75} couleur="#e8564a" />
      <Eponge x={480} y={900} taille={1.1} couleur="#8f62b8" fond="#4d2f6b" />
      <Eponge x={1310} y={900} taille={0.95} couleur="#f2c14e" fond="#9a6d1c" />

      {/* Fond de sable, étoile de mer et coquillage */}
      <path className={styles.pres} d="M0 900Q220 860 460 895T900 890 1300 895 1600 880V1000H0z" />
      <path d="M620 912l12 26 28 4-20 20 5 28-25-14-25 14 5-28-20-20 28-4z" fill="#ef8b2c" stroke="#ef8b2c" strokeWidth="8" strokeLinejoin="round" />
      <path d="M1160 968q-6-46 40-50 46 4 40 50zM1200 920v46M1182 926l-8 40M1218 926l8 40" fill="#f6d9c4" stroke="#b9796a" strokeWidth="4" />

      {/* Bulles : deux copies l'une sous l'autre, qui montent sans saut */}
      {tour(2).map((plan) => (
        <g key={plan} className={styles.tombe} style={{ animationDuration: `${30 + plan * 18}s`, animationDirection: 'reverse' }}>
          {[0, -H].map((dy) =>
            BULLES.filter((_, i) => i % 2 === plan).map((b) => (
              <circle key={`${dy}-${b.x}`} cx={b.x} cy={rond(b.y + dy)} r={b.r} fill="#ffffff" fillOpacity="0.2" stroke="#e6fbff" strokeWidth="2.5" />
            )),
          )}
        </g>
      ))}
    </>
  );
}
