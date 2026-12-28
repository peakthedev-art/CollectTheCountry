import type { ReactNode } from 'react';
import { etoile } from '@/shared/etoile';
import { Laurier } from '@/shared/ornements';
import type { IdUtilisable } from './objets';

const ENCRE = '#26302b';

/** Une balle debout, posée en 0,0 : ogive de cuivre et douille de laiton. */
function Balle({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-8.5-30C-8.5-44-4-53 0-58 4-53 8.5-44 8.5-30z" fill="#d08350" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M1.5-55C5-50 7.2-42 7.2-31.3H2.5C3-40 3-48 1.5-55z" fill="#96502a" />
      <path d="M-5.5-34c.3-6 1.5-10 3.2-13.5" fill="none" stroke="#f5c7a0" strokeWidth="2" strokeLinecap="round" />
      <path d="M-8.5-31h17l2 5V-5h-21v-21z" fill="#e9bd4a" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M3-29.7h4.6l1.6 4V-6.3H3z" fill="#b07f22" />
      <path d="M-6.5-24V-8" stroke="#fff0b8" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M-10-25h20" stroke="#8f6416" strokeWidth="1.3" />
      <rect x="-12" y="-6" width="24" height="6" rx="1.8" fill="#c8922b" stroke={ENCRE} strokeWidth="2.6" />
    </g>
  );
}

/** Bâtiment d'usine : toit en dents de scie, cheminée fumante, porte et fenêtres. */
function Batiment({ mur, ombre, toit }: { mur: string; ombre: string; toit: string }) {
  return (
    <>
      <g fill="#cfd6d8" stroke={ENCRE} strokeWidth="2.6">
        <circle cx="25" cy="10" r="7" />
        <circle cx="36" cy="7" r="5" />
      </g>
      <path d="M16 20h14l2 34H14z" fill="#b5543a" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M25 21.5h3.8l1.8 31H25z" fill="#7c3121" />
      <path d="M15.6 29h15M15 37h16" stroke="#f1e2c4" strokeWidth="3" />
      <path d="M8 88V50l20-12v12l20-12v12l20-12v12l20-12v50z" fill={mur} stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M9.5 86.5V78h77v8.5z" fill={ombre} />
      <path d="M8 50l20-12v7L8 57zM28 50l20-12v7L28 57zM48 50l20-12v7L48 57zM68 50l20-12v7L68 57z" fill={toit} stroke={ENCRE} strokeWidth="1.8" strokeLinejoin="round" />
      <g fill="#f7d873" stroke={ENCRE} strokeWidth="2">
        <path d="M14 63h10v9H14zM72 63h10v9H72z" />
        <path d="M19 63v9M77 63v9" />
      </g>
    </>
  );
}

/** Croix de secours dans un disque, pour les médecins. */
function CroixMedecin({ x, y, r, fond, croix }: { x: number; y: number; r: number; fond: string; croix: string }) {
  const b = r * 0.24;
  const l = r * 0.66;
  return (
    <>
      <circle cx={x} cy={y} r={r} fill={fond} stroke={ENCRE} strokeWidth="2.6" />
      <path
        d={`M${x - b} ${y - l}h${2 * b}v${l - b}h${l - b}v${2 * b}h${b - l}v${l - b}h${-2 * b}v${b - l}h${b - l}v${-2 * b}h${l - b}z`}
        fill={croix}
        stroke={ENCRE}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </>
  );
}

/** Nuage de gaz, avec sa face à l'ombre. */
const BOUFFEES = [
  { x: 24, y: 34, r: 14 },
  { x: 44, y: 21, r: 17 },
  { x: 67, y: 27, r: 16 },
  { x: 80, y: 43, r: 11 },
  { x: 54, y: 41, r: 14 },
];

const DESSINS: Record<IdUtilisable, ReactNode> = {
  // Bouclier : écu écartelé, bord d'acier riveté, umbo d'or
  O1: (
    <>
      <path d="M48 4c10 7 23 10 37 10v31c0 23-14 39-37 48C25 84 11 68 11 45V14C25 14 38 11 48 4z" fill="#c3cdd2" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M48 6c10 6.5 22 9.6 35.3 9.9V45c0 21.5-13 37-35.3 46z" fill="#87959d" />
      <g stroke={ENCRE} strokeWidth="1.8" strokeLinejoin="round">
        <path d="M48 15C40 20 30 23 20 23.5V46h28z" fill="#3f7fae" />
        <path d="M48 15c8 5 18 8 28 8.5V46H48z" fill="#f1e8cf" />
        <path d="M20 46c0 17 10 29 28 36.5V46z" fill="#f1e8cf" />
        <path d="M76 46c0 17-10 29-28 36.5V46z" fill="#2c628c" />
      </g>
      <path d={etoile(33, 34, 7)} fill="#f7d873" />
      <path d={etoile(62, 59, 6.5)} fill="#f7d873" />
      <path d="M57 26l7 5 8-5M57 33l7 5 8-5" fill="none" stroke="#c8452f" strokeWidth="3.2" />
      <path d="M26 53l8 5 8-5M29 61l6 4 7-4" fill="none" stroke="#c8452f" strokeWidth="3.2" />
      <circle cx="48" cy="46" r="12" fill="#e9bd4a" stroke={ENCRE} strokeWidth="2.4" />
      <path d="M56 38a11 11 0 0 1-15.5 15.5A13 13 0 0 0 56 38z" fill="#a8761a" />
      <path d="M48 39.5v13M41.5 46h13" stroke={ENCRE} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M39.5 42a9.5 9.5 0 0 1 5-4.5" fill="none" stroke="#fff4c9" strokeWidth="2" strokeLinecap="round" />
      <g fill="#5d6a71">
        {[[48, 9.5], [31, 15.5], [65, 15.5], [15.5, 19], [80.5, 19], [15.5, 33], [80.5, 33], [15.7, 47], [80.3, 47], [19.5, 61], [76.5, 61], [29, 74.5], [67, 74.5], [48, 87.5]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.7" />
        ))}
      </g>
      <path d="M13.7 42V16.7c10-.4 19-2.5 27-6.2" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  // Tank : tourelle, canon à frein de bouche, chenilles et galets
  O2: (
    <>
      <path d="M8 85h82" stroke={ENCRE} strokeWidth="5" strokeLinecap="round" opacity=".25" />
      <path d="M27 29V9" stroke={ENCRE} strokeWidth="2" />
      <path d="M27 9l12 3.5-12 4z" fill="#c8452f" stroke={ENCRE} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M55 32h26v7H55z" fill="#6f8a55" stroke={ENCRE} strokeWidth="2.6" />
      <path d="M57 36.5h24" stroke="#48613a" strokeWidth="3" />
      <path d="M80 29h11v13H80z" fill="#5d7648" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M84 31v9M88 31v9" stroke={ENCRE} strokeWidth="1.5" />
      <path d="M36 25h14v-4a3 3 0 0 0-3-3h-8a3 3 0 0 0-3 3z" fill="#8fa86f" stroke={ENCRE} strokeWidth="2.4" />
      <path d="M18 46l5-17a5 5 0 0 1 5-4h24a7 7 0 0 1 6 4l7 17z" fill="#86a268" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M50 26.5h2a6 6 0 0 1 5 3l6.5 15H22l1-3.5h24c4 0 5-5 3-14.5z" fill="#5d7648" />
      <path d="M25 30.5c.5-1.6 1.5-2.5 3-2.5h15" fill="none" stroke="#c7d8a9" strokeWidth="2" strokeLinecap="round" />
      <path d={etoile(37, 36, 6)} fill="#fbf6e6" />
      <path d="M6 58l8-12h64l12 12z" fill="#7b985e" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M22 48h13l-5 8H17zM56 48h12l6 8H61z" fill="#48613a" />
      <circle cx="82" cy="53.5" r="2.6" fill="#f7d873" stroke={ENCRE} strokeWidth="1.4" />
      <rect x="4" y="56" width="88" height="27" rx="13.5" fill="#3d4642" stroke={ENCRE} strokeWidth="3" />
      <rect x="6.5" y="58.5" width="83" height="22" rx="11" fill="none" stroke="#8a958f" strokeWidth="3" strokeDasharray="4 3.2" />
      {[18, 33, 48, 63, 78].map((x) => (
        <g key={x} transform={`translate(${x} 69.5)`}>
          <circle r="7.3" fill="#a9b8ad" stroke={ENCRE} strokeWidth="2.2" />
          <path d="M5-4.5A6.7 6.7 0 0 1-4.5 5 8 8 0 0 0 5-4.5z" fill="#6b7a70" />
          <circle r="2.4" fill={ENCRE} />
        </g>
      ))}
    </>
  ),
  // Missile en plein vol
  O3: (
    <g transform="translate(4 4) scale(.92) rotate(45 48 48)">
      <path d="M36 76c-6 9-2 17 2 24 2-5 3-7 5-9 1 6 3 11 5 15 2-4 4-9 5-15 2 2 3 4 5 9 4-7 8-15 2-24z" fill="#e2632f" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M41 77c-3 6-1 10 1 14l3-5 3 12 3-12 3 5c2-4 4-8 1-14z" fill="#f7d873" />
      <path d="M34 50L17 68v15l17-9zM62 50l17 18v15l-17-9z" fill="#c8452f" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M62 53.5L77.3 69v11.5L62 72zM19 71v9l3-1.5v-10z" fill="#93301f" />
      <path d="M48-8c10 9 15 21 15 36v44H33V28C33 13 38 1 48-8z" fill="#f4eddb" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M50-3.5C57.5 5 61.5 16 61.5 28v42.5h-9C55 50 55 20 50-3.5z" fill="#c9bc9b" />
      <path d="M48-8c7 6.5 11.7 14 13.7 23H34.3C36.3 6 41-1.5 48-8z" fill="#c8452f" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M50-3.5c5 5 8 10.5 9.7 17h-6C53.5 7 52-.5 50-3.5z" fill="#93301f" />
      <path d="M33 57h30v6H33z" fill="#c8452f" />
      <path d="M53 57h8.5v6H53z" fill="#93301f" />
      <circle cx="48" cy="33" r="9.5" fill="#c3cdd2" stroke={ENCRE} strokeWidth="2.4" />
      <circle cx="48" cy="33" r="6" fill="#3f7fae" stroke={ENCRE} strokeWidth="1.6" />
      <path d="M44.5 32a4 4 0 0 1 3-2.8" fill="none" stroke="#cfe6f3" strokeWidth="2" strokeLinecap="round" />
      <path d="M37.5 27v24" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M46 50h4v26a2 2 0 0 1-4 0z" fill="#c8452f" stroke={ENCRE} strokeWidth="2" />
      <path d="M37 72h22l3 7H34z" fill="#5d6a71" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <g fill={ENCRE}>
        {[37, 43, 53, 59].map((x) => (
          <circle key={x} cx={x} cy="67" r="1.1" />
        ))}
      </g>
    </g>
  ),
  // Rafales : cinq balles dans leur bande de mitrailleuse, et l'éclair du tir
  O4: (
    <>
      <path d="M48 1l3.5 9 8-5.5-2 9.5 10 .5-8.5 5 6 7-9.5-1.5L52 34l-4-7.5L44 34l-3.5-9-9.5 1.5 6-7-8.5-5 10-.5-2-9.5 8 5.5z" fill="#f7d873" stroke="#e2632f" strokeWidth="2" strokeLinejoin="round" />
      <Balle x={14} y={88} />
      <Balle x={82} y={88} />
      <Balle x={31} y={90} />
      <Balle x={65} y={90} />
      <Balle x={48} y={93} />
      <path d="M2 67q46 9 92 0v10q-46 9-92 0z" fill="#5d6a71" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M4 69.5q44 8.5 88 0" fill="none" stroke="#aebbc1" strokeWidth="1.8" />
      <g fill="#c3cdd2" stroke={ENCRE} strokeWidth="1.5">
        <circle cx="22.5" cy="75" r="2.6" />
        <circle cx="39.5" cy="76.4" r="2.6" />
        <circle cx="56.5" cy="76.4" r="2.6" />
        <circle cx="73.5" cy="75" r="2.6" />
      </g>
    </>
  ),
  // ONU : casque bleu entre deux rameaux d'olivier
  O5: (
    <>
      <g transform="translate(48 47)">
        <Laurier r={38} feuilles={11} taille={14} de={10} a={128} couleur="#8fb573" ombre="#4d7a48" />
        <g fill="#5b4a7a" stroke={ENCRE} strokeWidth="1">
          <circle cx="29" cy="31" r="2.6" />
          <circle cx="-29" cy="31" r="2.6" />
          <circle cx="42" cy="6" r="2.6" />
          <circle cx="-42" cy="6" r="2.6" />
        </g>
      </g>
      <path d="M28 54c1 12 8 20 20 20s19-8 20-20" fill="none" stroke={ENCRE} strokeWidth="6" />
      <path d="M28 54c1 12 8 20 20 20s19-8 20-20" fill="none" stroke="#8a5a35" strokeWidth="2.8" />
      <rect x="42" y="69" width="12" height="9" rx="3" fill="#b27c4d" stroke={ENCRE} strokeWidth="2.2" />
      <path d="M20 50c0-20 11-33 28-33s28 13 28 33z" fill="#5da3d3" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M55 19.5C67 23 74.2 34 74.4 48.5H58C62 38 61 27 55 19.5z" fill="#34749f" />
      <path d="M26 41c1.5-9 6-15 13-18" fill="none" stroke="#d3ecfa" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M13 51c0-4 4-5 8-5.5 18-2 36-2 54 0 4 .5 8 1.5 8 5.5s-4 6-8 5c-18-3.5-36-3.5-54 0-4 1-8-1-8-5z" fill="#4289b8" stroke={ENCRE} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M18 49.5c20-3 40-3 60 0" fill="none" stroke="#a9d5ee" strokeWidth="1.7" strokeLinecap="round" />
      <g fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <ellipse cx="37.5" cy="36" rx="3.8" ry="4.7" />
        <path d="M45.5 40.7v-9.4l6 9.4v-9.4M56 31.3v5.9c0 4.7 7 4.7 7 0v-5.9" />
      </g>
      <circle cx="25" cy="45" r="1.5" fill={ENCRE} />
      <circle cx="71" cy="45" r="1.5" fill={ENCRE} />
    </>
  ),
  // Appel : mégaphone
  O6: (
    <>
      <g fill="none" strokeLinecap="round">
        <g stroke={ENCRE} strokeWidth="7">
          <path d="M76 30c6 6 7 19 2 27M84 19c11 13 13 34 3 49" />
        </g>
        <path d="M76 30c6 6 7 19 2 27" stroke="#f7d873" strokeWidth="3.2" />
        <path d="M84 19c11 13 13 34 3 49" stroke="#e9bd4a" strokeWidth="3.2" />
      </g>
      <path d="M25 58l8 28c1 3 4 4 7 3l4-1c3-1 4-3 3-6l-7-22z" fill="#5d6a71" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M35 62l7 24 2-.7c1.5-.6 2-1.7 1.5-3.3l-6.3-19z" fill="#3b464c" />
      <path d="M31 67l7-2M33 73l7-2M35 79l7-2" stroke={ENCRE} strokeWidth="1.8" />
      <path d="M22 34L62 9c5 14 7 50 2 66L23 62z" fill="#d6492f" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M23 51l42 7c-.3 6-1 11-2.2 15L24 60.5z" fill="#a03020" />
      <path d="M36 25.3l11-6.9c2.5 13 3.5 35 1.5 51.2L38 66.3c2-13 1-29-2-41z" fill="#f7f2e3" stroke={ENCRE} strokeWidth="1.8" />
      <path d="M39.3 54l10.4 1.8c-.2 4.5-.6 8.5-1.3 12.3l-9.4-3c.3-3.7.4-7.4.3-11.1z" fill="#cdbf9b" />
      <path d="M26 37l8-5M52 21l7-4.3" stroke="#f5a48f" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 34l1 28-6 1.5C9 65 5 58 5 50s3-14 10-15z" fill="#c3cdd2" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M7 53l14.5-1 .4 8.7-5 1.3C11 63 7.5 59 7 53z" fill="#87959d" />
      <ellipse cx="64" cy="42" rx="7.5" ry="34" transform="rotate(-2 64 42)" fill="#7c2317" stroke={ENCRE} strokeWidth="3" />
      <ellipse cx="65" cy="42" rx="3.6" ry="25" transform="rotate(-2 65 42)" fill="#4a130c" />
      <circle cx="66" cy="42" r="4.6" fill="#e9bd4a" stroke={ENCRE} strokeWidth="2" />
    </>
  ),
  // Libre échange : deux cartes de pays et les flèches de l'échange
  O7: (
    <>
      <g transform="rotate(-12 28 40)">
        <rect x="10" y="16" width="36" height="50" rx="5" fill="#fbf6e6" stroke={ENCRE} strokeWidth="3" />
        <rect x="14.5" y="20.5" width="27" height="19" rx="1.5" fill="#fff" />
        <path d="M14.5 20.5h9v19h-9z" fill="#3f7fae" />
        <path d="M32.5 20.5h9v19h-9z" fill="#c8452f" />
        <rect x="14.5" y="20.5" width="27" height="19" rx="1.5" fill="none" stroke={ENCRE} strokeWidth="1.6" />
        <path d="M15 46h20" stroke={ENCRE} strokeWidth="2.8" strokeLinecap="round" />
        <path d="M15 53h26M15 58.5h17" stroke="#b9ab86" strokeWidth="2.4" strokeLinecap="round" />
      </g>
      <g transform="rotate(12 68 56)">
        <rect x="50" y="30" width="36" height="50" rx="5" fill="#fbf6e6" stroke={ENCRE} strokeWidth="3" />
        <rect x="54.5" y="34.5" width="27" height="19" rx="1.5" fill="#2f8a5f" />
        <path d="M68 36l11 8-11 8-11-8z" fill="#f7d873" />
        <circle cx="68" cy="44" r="4.5" fill="#3f7fae" />
        <rect x="54.5" y="34.5" width="27" height="19" rx="1.5" fill="none" stroke={ENCRE} strokeWidth="1.6" />
        <path d="M55 60h17" stroke={ENCRE} strokeWidth="2.8" strokeLinecap="round" />
        <path d="M55 67h26M55 72.5h20" stroke="#b9ab86" strokeWidth="2.4" strokeLinecap="round" />
      </g>
      <g stroke={ENCRE} strokeWidth="2.8" strokeLinejoin="round">
        <path d="M48 14C58 3 74 4 81 14l6-4 1 20-18-6 5-4C69 13 60 13 54 19z" fill="#e9bd4a" />
        <path d="M48 82C38 93 22 92 15 82l-6 4-1-20 18 6-5 4c6 7 15 7 21 1z" fill="#e2632f" />
      </g>
      <path d="M53 14c7-6.5 17-6.5 24 1" fill="none" stroke="#fff0b8" strokeWidth="2" strokeLinecap="round" />
      <path d="M43 82c-7 6.5-17 6.5-24-1" fill="none" stroke="#f9b894" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  // Gaz hallucinogène : grenade fumigène et nuage à spirale
  O8: (
    <>
      <g stroke={ENCRE} strokeWidth="6">
        {BOUFFEES.map((b) => (
          <circle key={b.x} cx={b.x} cy={b.y} r={b.r} />
        ))}
      </g>
      <g fill="#7d579b">
        {BOUFFEES.map((b) => (
          <circle key={b.x} cx={b.x} cy={b.y} r={b.r} />
        ))}
      </g>
      <g fill="#b48fd0">
        {BOUFFEES.map((b) => (
          <circle key={b.x} cx={b.x - b.r * 0.13} cy={b.y - b.r * 0.16} r={b.r * 0.82} />
        ))}
      </g>
      <g fill="none" stroke="#e9d9f5" strokeWidth="2.6" strokeLinecap="round">
        <path d="M15 31a11 11 0 0 1 5-6.5M32 13a15 15 0 0 1 8-5.5M61 15.5a12 12 0 0 1 8-1" />
      </g>
      <path d="M52 30a3 3 0 1 0-4-3.5 7 7 0 0 0 11.5 6A10.5 10.5 0 0 0 51.5 15 14 14 0 0 0 38 27.5" fill="none" stroke="#4c2f66" strokeWidth="3.4" strokeLinecap="round" />
      <path d={`${etoile(24, 35, 5)}${etoile(74, 32, 5.5)}`} fill="#f7d873" />
      <path d="M44 56c0-7-3-9-1-15h12c2 6-1 8-1 15z" fill="#d9c3ea" />
      <path d="M58 56l14-5 4 2-1 22" fill="none" stroke={ENCRE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M58 56l14-5 4 2-1 22" fill="none" stroke="#c3cdd2" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="33" cy="58" r="5.5" fill="none" stroke={ENCRE} strokeWidth="5" />
      <circle cx="33" cy="58" r="5.5" fill="none" stroke="#e9bd4a" strokeWidth="2.2" />
      <rect x="40" y="53" width="18" height="8" rx="2" fill="#87959d" stroke={ENCRE} strokeWidth="2.6" />
      <rect x="32" y="60" width="34" height="33" rx="5" fill="#7b985e" stroke={ENCRE} strokeWidth="3" />
      <path d="M55 61.5h6a3.5 3.5 0 0 1 3.5 3.5v23a3.5 3.5 0 0 1-3.5 3.5h-6z" fill="#48613a" />
      <path d="M33.5 70h31v12h-31z" fill="#b48fd0" />
      <path d="M55 70h9.5v12H55z" fill="#7d579b" />
      <path d="M33.5 70h31M33.5 82h31" stroke={ENCRE} strokeWidth="1.6" />
      <path d="M49.5 76.3a1.3 1.3 0 1 0-1.7-1.5 3 3 0 0 0 5 2.5 4.5 4.5 0 0 0-4-6.5" fill="none" stroke={ENCRE} strokeWidth="1.7" strokeLinecap="round" />
      <path d="M37 65v23" stroke="#c7d8a9" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  // Troupes médicales : trousse, seringue, fiole et bandage
  O9: (
    <>
      <g transform="translate(1 4) rotate(-24 26 24)" strokeLinejoin="round">
        <path d="M26 2v9M20 2h12" stroke={ENCRE} strokeWidth="3.4" strokeLinecap="round" />
        <rect x="20" y="10" width="12" height="28" rx="2" fill="#e4f1f6" stroke={ENCRE} strokeWidth="2.4" />
        <path d="M21.3 21h9.4v16h-9.4z" fill="#e2735c" />
        <path d="M21 16h5M21 21h5M21 26h5M21 31h5" stroke={ENCRE} strokeWidth="1.4" />
      </g>
      <path d="M62 13h12v7l4 5v18H58V25l4-5z" fill="#9fd0c0" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M70 20l5 6v16h-6z" fill="#5a9a87" />
      <rect x="60" y="8" width="16" height="7" rx="2" fill="#8a5a35" stroke={ENCRE} strokeWidth="2.4" />
      <path d="M35 35v-7a7 7 0 0 1 7-7h12a7 7 0 0 1 7 7v7" fill="none" stroke={ENCRE} strokeWidth="9" />
      <path d="M35 35v-7a7 7 0 0 1 7-7h12a7 7 0 0 1 7 7v7" fill="none" stroke="#8a5a35" strokeWidth="4" />
      <rect x="7" y="34" width="82" height="54" rx="8" fill="#d6492f" stroke={ENCRE} strokeWidth="3" />
      <path d="M78 35.5h3a6.5 6.5 0 0 1 6.5 6.5v38a6.5 6.5 0 0 1-6.5 6.5H15c-3 0-5-1.5-6-4h61a8 8 0 0 0 8-8z" fill="#a03020" />
      <path d="M12 47v-3a5 5 0 0 1 5-5h20" fill="none" stroke="#f5a48f" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M8.5 50H87.5" stroke={ENCRE} strokeWidth="2" />
      <g fill="#e9bd4a" stroke={ENCRE} strokeWidth="2">
        <rect x="17" y="45" width="10" height="11" rx="2" />
        <rect x="69" y="45" width="10" height="11" rx="2" />
      </g>
      <circle cx="48" cy="61" r="19" fill="#fbf6e6" stroke={ENCRE} strokeWidth="2.6" />
      <path d="M61 49a17.5 17.5 0 0 1-24.5 24.5A21 21 0 0 0 61 49z" fill="#d8caa6" />
      <path d="M43.5 49h9v7.5H60v9h-7.5V73h-9v-7.5H36v-9h7.5z" fill="#2f8a5f" stroke={ENCRE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M13 80h12M71 80h6" stroke="#7c2317" strokeWidth="2" strokeDasharray="3 2.5" />
    </>
  ),
  // Inoffensif : épée émoussée barrée d'une croix rouge
  O10: (
    <>
      <g transform="rotate(45 48 48)" strokeLinejoin="round">
        <path d="M41 58V12c0-5 3-8 7-9 4 1 7 4 7 9v46z" fill="#dfe7ea" stroke={ENCRE} strokeWidth="3" />
        <path d="M48 4.5c3.5 1 5.5 3.8 5.5 7.5v45H48z" fill="#9aa8af" />
        <path d="M44.5 14v38" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <path d="M30 58h36v8H30z" fill="#e9bd4a" stroke={ENCRE} strokeWidth="3" />
        <path d="M43.5 66h9v18h-9z" fill="#8a5a35" stroke={ENCRE} strokeWidth="3" />
        <path d="M44 71h8M44 77h8" stroke="#4d2f1a" strokeWidth="2" />
        <circle cx="48" cy="88" r="5" fill="#e9bd4a" stroke={ENCRE} strokeWidth="2.6" />
      </g>
      <path d="M20 20l56 56M76 20L20 76" stroke={ENCRE} strokeWidth="19" strokeLinecap="round" />
      <path d="M20 20l56 56M76 20L20 76" stroke="#d6362a" strokeWidth="12.5" strokeLinecap="round" />
      <path d="M19 17.5L46 44.5M77 17.5L52 42" stroke="#f79a8b" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  // Bloqueur : cadenas et chaîne, barrés d'une croix bleue
  O11: (
    <>
      <g fill="none" stroke={ENCRE} strokeWidth="9">
        <ellipse cx="12" cy="60" rx="9" ry="6" />
        <ellipse cx="84" cy="60" rx="9" ry="6" />
      </g>
      <g fill="none" stroke="#aab6bc" strokeWidth="4">
        <ellipse cx="12" cy="60" rx="9" ry="6" />
        <ellipse cx="84" cy="60" rx="9" ry="6" />
      </g>
      <path d="M31 44V28a17 17 0 0 1 34 0v16" fill="none" stroke={ENCRE} strokeWidth="13" />
      <path d="M31 44V28a17 17 0 0 1 34 0v16" fill="none" stroke="#c3cdd2" strokeWidth="7" />
      <rect x="20" y="41" width="56" height="47" rx="7" fill="#e9bd4a" stroke={ENCRE} strokeWidth="3" />
      <path d="M66 42.5h3a5.5 5.5 0 0 1 5.5 5.5v33a5.5 5.5 0 0 1-5.5 5.5H27c-3 0-5-1.5-5.5-4H60a6 6 0 0 0 6-6z" fill="#b07f22" />
      <path d="M25 50v-1a3.5 3.5 0 0 1 3.5-3.5H46" fill="none" stroke="#fff0b8" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M26 46l44 37M70 46L26 83" stroke={ENCRE} strokeWidth="16" strokeLinecap="round" />
      <path d="M26 46l44 37M70 46L26 83" stroke="#2f76c4" strokeWidth="10" strokeLinecap="round" />
      <path d="M26 44l19 16M70 44L52 59" stroke="#a9d0f5" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  // Usine : elle produit des éclairs
  O12: (
    <>
      <Batiment mur="#8aa1ab" ombre="#56707c" toit="#3f535d" />
      <circle cx="48" cy="70" r="17" fill="#26302b" />
      <circle cx="48" cy="70" r="14" fill="#33475a" stroke="#e9bd4a" strokeWidth="2.4" />
      <path d="M51 57L38 73h8l-3 12 14-17h-8.5z" fill="#ffd54a" stroke={ENCRE} strokeWidth="2" strokeLinejoin="round" />
    </>
  ),
  // Usine à bouclier : le même bâtiment, un écu sur la façade
  O13: (
    <>
      <Batiment mur="#c98a5a" ombre="#8a5a35" toit="#6d3f25" />
      <path d="M48 51c5 3.5 11 5 17 5v13c0 10-7 17-17 21-10-4-17-11-17-21V56c6 0 12-1.5 17-5z" fill="#c3cdd2" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M48 57c3.5 2.300 7.5 3.5 11.5 3.900V69c0 7-4.5 12-11.5 15z" fill="#2c628c" />
      <path d="M48 57c-3.5 2.300-7.5 3.5-11.5 3.900V69c0 7 4.5 12 11.5 15z" fill="#4a93c9" />
      <path d="M48 62v14M41 69h14" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  // Médecin actif : stéthoscope autour d'une croix verte
  O14: (
    <>
      <path d="M20 8v22c0 14 8 22 19 22s19-8 19-22V8" fill="none" stroke={ENCRE} strokeWidth="9" strokeLinecap="round" />
      <path d="M39 52v14c0 13 8 20 19 20s19-8 19-19V58" fill="none" stroke={ENCRE} strokeWidth="9" strokeLinecap="round" />
      <path d="M20 8v22c0 14 8 22 19 22s19-8 19-22V8" fill="none" stroke="#3f7fae" strokeWidth="4" strokeLinecap="round" />
      <path d="M39 52v14c0 13 8 20 19 20s19-8 19-19V58" fill="none" stroke="#3f7fae" strokeWidth="4" strokeLinecap="round" />
      <path d="M14 8h12M52 8h12" stroke={ENCRE} strokeWidth="7" strokeLinecap="round" />
      <CroixMedecin x={39} y={32} r={15} fond="#fbf6e6" croix="#2f8a5f" />
      <circle cx="77" cy="48" r="13" fill="#c3cdd2" stroke={ENCRE} strokeWidth="3" />
      <circle cx="77" cy="48" r="7" fill="#87959d" stroke={ENCRE} strokeWidth="2" />
      <path d="M69 43a9.5 9.5 0 0 1 6-4.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  // Médecin passif : un lit d'hôpital et sa croix bleue, pour les cartes au repos
  O15: (
    <>
      <CroixMedecin x={48} y={22} r={18} fond="#fbf6e6" croix="#2f76c4" />
      <path d="M8 38v50M88 56v32" stroke={ENCRE} strokeWidth="8" strokeLinecap="round" />
      <path d="M8 38v50M88 56v32" stroke="#aab6bc" strokeWidth="3" strokeLinecap="round" />
      <path d="M9 70h78v9H9z" fill="#87959d" stroke={ENCRE} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M12 60c0-6 4-8 9-8h8c5 0 8 3 8 8v10H12z" fill="#fff" stroke={ENCRE} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M35 70V60c0-4 3-6 7-6h36c6 0 9 4 9 9v7z" fill="#5da3d3" stroke={ENCRE} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M36.5 68.5V60c0-3 2-4.5 5.5-4.5h6c-3 0-4 2-4 5v8z" fill="#e4f1f6" />
      <path d="M56 61h24" stroke="#d3ecfa" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="8" cy="89" r="4" fill="#26302b" />
      <circle cx="88" cy="89" r="4" fill="#26302b" />
    </>
  ),
  // Come back : une carte qui fait demi-tour vers la main
  O16: (
    <>
      <g transform="rotate(10 56 54)">
        <rect x="36" y="24" width="42" height="60" rx="6" fill="#fbf6e6" stroke={ENCRE} strokeWidth="3" />
        <rect x="41" y="29" width="32" height="23" rx="2" fill="#2f8a5f" stroke={ENCRE} strokeWidth="1.8" />
        <path d="M41 37h32v7H41z" fill="#f7d873" />
        <path d="M42 59h22M42 66h28M42 73h18" stroke="#b9ab86" strokeWidth="2.8" strokeLinecap="round" />
      </g>
      <path d="M80 30C70 8 38 4 22 22l-8-8-5 31 31-4-8-9C44 19 62 20 69 34z" fill="#e2632f" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M31 24C44 13 61 14 71 24" fill="none" stroke="#f9b894" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M14 57l4 8 8 1-6 6 2 8-8-4-8 4 2-8-6-6 8-1z" fill="#f7d873" stroke={ENCRE} strokeWidth="2.2" strokeLinejoin="round" />
    </>
  ),
  // Retour à l'envoyeur : enveloppe tamponnée, une flèche qui repart
  O17: (
    <>
      <path d="M6 34h68v46H6z" fill="#f1dfb6" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M7.5 78.5l27-24h11l27 24z" fill="#d6bd85" />
      <path d="M6 34l34 28 34-28" fill="#fbf0d3" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M7.5 78.5L31 56M72.5 78.5L49 56" stroke={ENCRE} strokeWidth="2.2" />
      <circle cx="40" cy="60" r="10.5" fill="#c4402f" stroke={ENCRE} strokeWidth="2.8" />
      <path d={etoile(40, 60.5, 6)} fill="#f7b9a6" />
      <path d="M30 26C44 8 72 8 82 28l9-4-5 27-23-14 8-4C64 20 48 19 39 29z" fill="#3f7fae" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M42 21c10-7 24-6 32 4" fill="none" stroke="#b4d9f0" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  // Gaz lacrymogène : bombe qui fuit et deux larmes
  O18: (
    <>
      <g stroke={ENCRE} strokeWidth="6">
        {BOUFFEES.map((b) => (
          <circle key={b.x} cx={b.x} cy={b.y} r={b.r} />
        ))}
      </g>
      <g fill="#8fa03c">
        {BOUFFEES.map((b) => (
          <circle key={b.x} cx={b.x} cy={b.y} r={b.r} />
        ))}
      </g>
      <g fill="#cdd97a">
        {BOUFFEES.map((b) => (
          <circle key={b.x} cx={b.x - b.r * 0.13} cy={b.y - b.r * 0.16} r={b.r * 0.82} />
        ))}
      </g>
      <g transform="rotate(-18 48 70)">
        <rect x="24" y="58" width="50" height="26" rx="9" fill="#5d6a71" stroke={ENCRE} strokeWidth="3" />
        <path d="M26 73h46v2a7.5 7.5 0 0 1-7.5 7.5h-31A7.5 7.5 0 0 1 26 75z" fill="#3b464c" />
        <path d="M38 59.5h9v23h-9z" fill="#e9bd4a" />
        <path d="M31 64h4M53 64h13" stroke="#c3cdd2" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="74" y="65" width="9" height="12" rx="2" fill="#c8452f" stroke={ENCRE} strokeWidth="2.6" />
      </g>
      <g fill="#6cb8e6" stroke={ENCRE} strokeWidth="2.4" strokeLinejoin="round">
        <path d="M38 22c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z" />
        <path d="M62 17c4 6 6.5 9 6.5 12.5a6.5 6.5 0 0 1-13 0C55.5 26 58 23 62 17z" />
      </g>
      <path d="M34 37a4 4 0 0 0 3 4M59 29.5a3 3 0 0 0 2.5 3" fill="none" stroke="#e2f4ff" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  // Le réveillon : boule de Noël et sa branche de sapin.
  S1: (
    <>
      <path d="M8 22C26 8 58 4 90 16" fill="none" stroke="#5b3b28" strokeWidth="5" strokeLinecap="round" />
      <path
        d="M14 19l-6 14M24 14l-6 17M35 11l-4 18M61 9l5 18M72 11l8 16M83 14l7 13M20 16l12 9M66 9l-9 10"
        fill="none"
        stroke="#2f694c"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M48 12v14" stroke="#e9bd4a" strokeWidth="3" />
      <rect x="41" y="25" width="14" height="10" rx="2" fill="#e9bd4a" stroke={ENCRE} strokeWidth="2.6" />
      <circle cx="48" cy="61" r="27" fill="#c4402f" stroke={ENCRE} strokeWidth="3" />
      <path d="M66 42a27 27 0 0 1-32 42 30 30 0 0 0 32-42z" fill="#8f2a20" />
      <path d="M22 56c9 7 17-5 26 1s17-6 26 1v9c-9-6-17 5-26 0s-17 6-26-1z" fill="#fbf6e6" stroke={ENCRE} strokeWidth="2" />
      <path d={etoile(48, 77, 6)} fill="#e9bd4a" />
      <path d="M30 47c3-6 7-9 12-10" fill="none" stroke="#f5a48f" strokeWidth="3.4" strokeLinecap="round" />
    </>
  ),
  // Nerd originel : grosses lunettes rafistolées devant un écran de terminal.
  S2: (
    <>
      <rect x="10" y="8" width="76" height="54" rx="6" fill="#39443f" stroke={ENCRE} strokeWidth="3" />
      <rect x="16" y="14" width="64" height="42" rx="3" fill="#0f2a1e" />
      <path d="M22 22l6 4-6 4M32 31h12M22 39h20M48 39h14M22 47h9M36 47h24M66 22h8M50 22h10" fill="none" stroke="#7be0a4" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M40 62h16l3 9H37z" fill="#2c3632" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M5 66l8 3M91 66l-8 3" stroke={ENCRE} strokeWidth="5" strokeLinecap="round" />
      <rect x="11" y="63" width="31" height="24" rx="7" fill="#d7eff0" fillOpacity="0.88" stroke={ENCRE} strokeWidth="5" />
      <rect x="54" y="63" width="31" height="24" rx="7" fill="#d7eff0" fillOpacity="0.88" stroke={ENCRE} strokeWidth="5" />
      <path d="M42 72q6-5 12 0" fill="none" stroke={ENCRE} strokeWidth="5" />
      <path d="M44 66l9 1-1 9-9-1z" fill="#fbf6e6" stroke={ENCRE} strokeWidth="1.6" />
      <path d="M18 80l9-11M61 80l9-11" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
    </>
  ),
  // Le nouvel an : deux flûtes qui trinquent sous un feu d'artifice.
  S3: (
    <>
      <g strokeLinecap="round" fill="none">
        <path d="M48 4v9M31 9l5 8M65 9l-5 8M19 21l9 5M77 21l-9 5" stroke="#e9bd4a" strokeWidth="4" />
        <path d="M39 5l3 8M57 5l-3 8M24 14l7 6M72 14l-7 6" stroke="#d6492f" strokeWidth="3" />
      </g>
      <path d={etoile(48, 24, 8)} fill="#f7d873" stroke={ENCRE} strokeWidth="2" strokeLinejoin="round" />
      {[1, -1].map((sens) => (
        <g key={sens} transform={`translate(48 0) scale(${sens} 1) rotate(14 -20 60)`} strokeLinejoin="round">
          <path d="M-20 66v18" stroke={ENCRE} strokeWidth="6.5" />
          <path d="M-20 66v18" stroke="#d7eff0" strokeWidth="2.4" />
          <path d="M-32 88c2-5 22-5 24 0z" fill="#d7eff0" stroke={ENCRE} strokeWidth="2.6" />
          <path d="M-31 28h22c1 18 0 38-11 39-11-1-12-21-11-39z" fill="#e4f1f6" stroke={ENCRE} strokeWidth="3" />
          <path d="M-29.6 38h19.2c0 14-1.5 26-9.6 27-8.1-1-9.6-13-9.6-27z" fill="#f2b72f" />
          <path d="M-14 38h3.6c0 14-1.5 26-9.6 27 5-5 6-15 6-27z" fill="#b07f22" />
          <path d="M-29.6 38h19.2" stroke="#fff4c9" strokeWidth="2.6" />
          <path d="M-26.5 32v18" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="-21" cy="46" r="1.8" fill="#fff4c9" />
          <circle cx="-18" cy="54" r="1.5" fill="#fff4c9" />
          <circle cx="-22" cy="58" r="1.2" fill="#fff4c9" />
        </g>
      ))}
      <path d="M6 44l5 3M90 46l-5 3M10 70l4-4M87 72l-5-3" stroke="#2f8a5f" strokeWidth="3.6" strokeLinecap="round" />
    </>
  ),
  // Banque : coffre-fort entrouvert qui déborde de pièces.
  S4: (
    <>
      <path d="M14 78h12v10H14zM60 78h12v10H60z" fill="#2c3632" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <rect x="8" y="10" width="68" height="70" rx="6" fill="#5d7480" stroke={ENCRE} strokeWidth="3" />
      <path d="M70 11.5a5 5 0 0 1 4.5 5V74a5 5 0 0 1-5 4.5H14z" fill="#3f535d" opacity=".55" />
      <rect x="16" y="18" width="52" height="54" rx="3" fill="#1c2724" stroke={ENCRE} strokeWidth="2.6" />
      <g stroke={ENCRE} strokeWidth="2">
        {[0, 1, 2, 3, 4].map((i) => (
          <ellipse key={i} cx="52" cy={66 - i * 5.5} rx="11" ry="4" fill={i % 2 ? '#c8922b' : '#e9bd4a'} />
        ))}
        {[0, 1, 2].map((i) => (
          <ellipse key={i} cx="62" cy={70 - i * 5.5} rx="11" ry="4" fill={i % 2 ? '#e9bd4a' : '#c8922b'} />
        ))}
      </g>
      <path d="M16 18l26 7v44l-26 3z" fill="#8aa1ab" stroke={ENCRE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M36 23.5l6 1.5v44l-6 .7z" fill="#56707c" />
      <path d="M20 25l12 3" stroke="#e8f1f4" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="28" cy="47" r="9.5" fill="#e9bd4a" stroke={ENCRE} strokeWidth="2.6" />
      <circle cx="28" cy="47" r="3.5" fill="#8f6416" />
      <path d="M28 34v6M28 54v6M15.5 47h6M34.5 47h6" stroke={ENCRE} strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="78" cy="78" r="13" fill="#e9bd4a" stroke={ENCRE} strokeWidth="3" />
      <path d="M86 68.5a13 13 0 0 1-17 18.5 15 15 0 0 0 17-18.5z" fill="#b07f22" />
      <path d="M69.5 74l6 8M75.5 74l-6 8M79 75.5c1-3 7-2.5 6 1.2-.7 2.3-4.5 3.8-6 6.3h6.5" fill="none" stroke={ENCRE} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d={etoile(85, 22, 7)} fill="#f7d873" stroke={ENCRE} strokeWidth="1.8" strokeLinejoin="round" />
    </>
  ),
};

/** Illustration d'un objet ou d'une carte spéciale, en couleurs. */
export function SymboleObjet({ id, className }: { id: IdUtilisable; className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      {DESSINS[id]}
    </svg>
  );
}
