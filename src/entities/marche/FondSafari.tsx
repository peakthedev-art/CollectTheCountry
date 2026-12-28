import type { ReactNode } from 'react';
import { tour } from './fondOutils';
import styles from './Fond.module.css';

type Place = { x: number; y: number; taille: number; /** Tourné vers la gauche. */ gauche?: boolean };
const place = ({ x, y, taille, gauche }: Place) => `translate(${x} ${y}) scale(${gauche ? -taille : taille} ${taille})`;

/** Acacia parasol, posé au pied du tronc. */
const Acacia = (p: Place) => (
  <g transform={place(p)}>
    <path d="M-8 0Q0-80-6-130L-70-190M-4-110L50-186M-6-130L-10-200" fill="none" stroke="#4a2c1c" strokeWidth="13" strokeLinecap="round" />
    <path d="M-170-186Q-150-226-90-222-60-256 0-246 60-258 96-224 150-222 166-186 90-172 0-178-90-172-170-186z" fill="#5d6b34" />
    <path d="M-120-204Q-80-226-40-214M10-228Q50-236 80-212" fill="none" stroke="#8c9a4c" strokeWidth="9" strokeLinecap="round" />
  </g>
);

/** Éléphant tourné vers la droite, posé sur ses pattes. */
const Elephant = (p: Place) => (
  <g transform={place(p)}>
    <path d="M-92-120q-26 26-18 66" fill="none" stroke="#5c5a66" strokeWidth="8" strokeLinecap="round" />
    <path d="M-44-70h34V0h-34zM36-70h34V0H36z" fill="#5c5a66" />
    <path d="M-96-108Q-94-186-10-184 60-186 80-130L74-60V0H38V-52Q0-40-46-52V0h-38L-86-60Q-96-82-96-108z" fill="#7d7b88" />
    <path d="M56-150Q66-198 112-190 152-182 150-140 150-96 158-62 162-34 180-34q14 0 12-18" fill="none" stroke="#7d7b88" strokeWidth="24" strokeLinecap="round" />
    <circle cx="102" cy="-150" r="42" fill="#7d7b88" />
    <path d="M126-116q14 32 52 24" fill="none" stroke="#f6eedb" strokeWidth="10" strokeLinecap="round" />
    <path d="M76-188Q24-196 26-140 34-92 74-104 96-140 76-188z" fill="#96939f" />
    <circle cx="122" cy="-158" r="4.5" fill="#1c1a22" />
  </g>
);

/** Girafe tournée vers la droite, posée sur ses pattes. */
const Girafe = (p: Place) => (
  <g transform={place(p)}>
    <path d="M-64-170q-20 30-14 62" fill="none" stroke="#8a4f22" strokeWidth="6" strokeLinecap="round" />
    <path d="M-52-140L-54 0M-28-130L-30 0M34-130L36 0M54-140L58 0" fill="none" stroke="#e0a850" strokeWidth="14" strokeLinecap="round" />
    <path d="M-70-150Q-70-188-26-190L38-206 92-372 120-362 78-170Q72-122 30-122H-34Q-70-122-70-150z" fill="#e0a850" />
    <path d="M90-376Q100-404 126-398L168-376Q176-360 158-356L112-352z" fill="#e0a850" />
    <path d="M100-396V-420M114-400V-424" stroke="#8a4f22" strokeWidth="6" strokeLinecap="round" />
    <path d="M92-388L70-402 84-378z" fill="#c48a3a" />
    <circle cx="126" cy="-382" r="4.5" fill="#1c1a22" />
    <g fill="#a8622c">
      <path d="M-52-172l24-6 6 20-22 10zM-14-180l26-6 4 24-24 6zM24-190l22-8 8 28-24 8zM-56-140l20-4 8 16-22 2zM-14-148l24-4 4 18-22 4zM28-152l24-4 2 20-20 4z" />
      <path d="M52-226l18-4 6-24-16 2zM66-268l16-4 6-22-14 2zM78-308l16-4 6-22-14 2zM84-240l10-26 6 6-8 24zM98-290l8-26 6 8-6 22z" />
    </g>
  </g>
);

const Herbe = ({ x, y, taille }: Place) => (
  <path
    transform={`translate(${x} ${y}) scale(${taille})`}
    d="M0 0Q-4-30-22-46M0 0Q0-36-4-62M0 0Q6-34 22-52M0 0Q12-20 34-28M0 0Q-14-18-34-24"
    fill="none"
    stroke="#c08a35"
    strokeWidth="6"
    strokeLinecap="round"
  />
);

/** Safari : la savane au coucher du soleil, le Kilimandjaro au loin. */
export function FondSafari(): ReactNode {
  return (
    <>
      <circle cx="800" cy="520" r="330" fill="#ffb347" opacity="0.2" />
      <circle cx="800" cy="520" r="235" fill="#ff9d3c" opacity="0.35" />
      <circle cx="800" cy="520" r="160" fill="#ffc861" />
      <g className={styles.traverse} style={{ animationDuration: '180s', animationDelay: '-80s' }} fill="#f29a72" opacity="0.6">
        <path d="M-300 210q60-40 130-20 60-46 140-8 60-14 90 28zM260 350q50-30 100-14 50-36 110 0 40-6 60 14z" />
      </g>

      {/* Kilimandjaro enneigé, puis les collines */}
      <path className={styles.loin} d="M0 700L180 640 420 480 520 436H660L760 484 1000 620 1240 660 1600 600V1000H0z" />
      <path className={styles.cime} d="M420 480l100-44H660l100 48-40 6-30-18-34 30-40-26-44 34-36-36-40 24z" />
      <path className={styles.milieu} d="M0 740Q260 670 520 716T1040 700 1600 720V1000H0z" />

      <Acacia x={330} y={740} taille={0.7} />
      <Acacia x={960} y={726} taille={0.5} />
      <Acacia x={1130} y={738} taille={0.72} />

      <path className={styles.pres} d="M0 830Q240 780 540 806T1100 800 1600 820V1000H0z" />

      {/* Point d'eau, avec le reflet du soleil */}
      <ellipse cx="800" cy="900" rx="260" ry="38" fill="#7fb6c4" opacity="0.9" />
      <path d="M720 890h160M750 904h100M690 916h70M850 918h90" stroke="#ffd98a" strokeWidth="6" strokeLinecap="round" />

      <Elephant x={440} y={880} taille={1.1} />
      <Elephant x={250} y={890} taille={0.6} />
      <Girafe x={1130} y={880} taille={0.95} gauche />
      <Girafe x={1330} y={870} taille={0.75} gauche />
      <Acacia x={1500} y={900} taille={1.5} />
      <Acacia x={70} y={900} taille={1.25} />

      {/* Vol d'oiseaux qui traverse le soleil */}
      <g className={styles.traverse} style={{ animationDuration: '75s', animationDelay: '-30s' }}>
        {tour(7).map((i) => {
          const rang = Math.ceil(i / 2);
          return (
            <path
              key={i}
              d={`M${-rang * 52 - 22} ${330 + (i % 2 ? -1 : 1) * rang * 30 - 8}q12-14 22 4 10-18 22-4`}
              className={styles.trait}
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}
      </g>

      {tour(18).map((i) => (
        <Herbe key={i} x={30 + i * 92} y={i % 2 ? 990 : 960} taille={0.8 + ((i * 7) % 5) / 8} />
      ))}
    </>
  );
}
