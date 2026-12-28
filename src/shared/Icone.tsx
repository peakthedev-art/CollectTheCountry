import type { ReactNode } from 'react';
import type { NomIcone } from './nomsIcones';
import { etoile } from './etoile';
import { Laurier, PetitGlobe } from './ornements';

const ENCRE = '#26302b';
const trait = { stroke: ENCRE, strokeWidth: 2.2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** Épée pointe en haut, centrée sur x = 0. */
const EPEE = (
  <>
    <path d="M0-30L5-22V10H-5V-22z" fill="#dfe6ea" {...trait} />
    <path d="M.5-27.5L4-21.5V9H.5z" fill="#8f9da5" />
    <path d="M-2.5-19V6" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M-12 9c3 3 6 1.5 12 1.5S9 12 12 9l1 5c-4 3-8 2-13 2s-9 1-13-2z" fill="#e9bd4a" {...trait} />
    <path d="M-3 16h6v9h-6z" fill="#8a5a35" {...trait} />
    <path d="M-3 19.5l6-1.5M-3 23l6-1.5" stroke={ENCRE} strokeWidth="1.2" />
    <circle cy="28" r="3.6" fill="#c8452f" {...trait} />
  </>
);

const DESSINS: Record<NomIcone, ReactNode> = {
  trophee: (
    <>
      <g fill="none">
        <path d="M18 14H7c0 12 5 18 14 19M46 14h11c0 12-5 18-14 19" stroke={ENCRE} strokeWidth="7" />
        <path d="M18 14H7c0 12 5 18 14 19M46 14h11c0 12-5 18-14 19" stroke="#c8922b" strokeWidth="2.8" />
      </g>
      <path d="M27 36h10l2 13H25z" fill="#c8922b" {...trait} />
      <path d="M16 7h32c0 18-3 33-16 33S16 25 16 7z" fill="#e9bd4a" {...trait} />
      <path d="M38 8.5h8.5c-.2 16-3 28.5-12.5 30C39 32 40 20 38 8.5z" fill="#b07f22" />
      <path d="M20.5 12c.3 8 1.5 14 4 18.5" fill="none" stroke="#fff4c9" strokeWidth="2.8" strokeLinecap="round" />
      <rect x="13" y="4" width="38" height="6" rx="2.5" fill="#f7d873" {...trait} />
      <path d={etoile(32, 22, 7.5)} fill="#fff4c9" stroke="#8f6416" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M22 47h20v5H22z" fill="#f7d873" {...trait} />
      <path d="M16 52h32l2 9H14z" fill="#8a5a35" {...trait} />
      <path d="M42 53h5.3l1.5 7H42z" fill="#5f3b21" />
      <rect x="25" y="54.5" width="14" height="4" rx="1" fill="#e9bd4a" />
    </>
  ),
  eclair: (
    <>
      <path d="M38 2L10 36h16l-6 26 34-37H37l9-23z" fill="#f2b72f" {...trait} strokeWidth="3" />
      <path d="M43.5 4L34 27.5h15.5L23.5 56l5.5-22.5H20z" fill="#d18a1a" />
      <path d="M38 5L14.5 33.8H29l-3.5 14L46 27.3H31.5L41 5z" fill="#fbdc6a" />
      <path d="M36 9L20 29" stroke="#fffbe6" strokeWidth="2.8" strokeLinecap="round" />
    </>
  ),
  medaille: (
    <>
      <path d="M14 2h14l8 24-10 5z" fill="#3f7fae" {...trait} />
      <path d="M50 2H36l-8 24 10 5z" fill="#c8452f" {...trait} />
      <path d="M18.5 3.5h4l9 23-3.2 1.7zM45.5 3.5h-4l-7 19 2 5z" fill="#fbf6e6" />
      <circle cx="32" cy="43" r="19" fill="#e9bd4a" {...trait} />
      <circle cx="32" cy="43" r="16.5" fill="none" stroke="#8f6416" strokeWidth="2" strokeDasharray="1 1.96" />
      <circle cx="32" cy="43" r="13.5" fill="#f7d873" stroke="#8f6416" strokeWidth="1.4" />
      <path d="M42 34a13 13 0 0 1-19 18A15 15 0 0 0 42 34z" fill="#c8922b" />
      <g transform="translate(32 43)">
        <Laurier r={10} feuilles={6} taille={4.5} de={20} a={140} couleur="#8f6416" />
      </g>
      <path d={etoile(32, 42.5, 7)} fill="#fffbe6" stroke="#8f6416" strokeWidth="1.2" strokeLinejoin="round" />
    </>
  ),
  epees: (
    <>
      <g transform="translate(32 32) rotate(42)">{EPEE}</g>
      <g transform="translate(32 32) rotate(-42)">{EPEE}</g>
      <path d="M32 21.5l1.7 5 5-1.7-2.5 4.7 4.8 2.5-4.8 2.3 2.5 4.7-5-1.7-1.7 5-1.7-5-5 1.7 2.5-4.7L23 32l4.8-2.5-2.5-4.7 5 1.7z" fill="#f7d873" stroke="#c8452f" strokeWidth="1.2" />
    </>
  ),
  monde: (
    <>
      <path d="M3 13l18-7 22 7 18-7v45l-18 7-22-7-18 7z" fill="#f4e7c4" {...trait} />
      <path d="M21 6l22 7v45l-22-7z" fill="#dcc894" />
      <path d="M5 24c7-5 11 2 14.5-2v13C15 40 11 33 5 37zM24 14c7-1 13 4 17 3v14c-7 4-10-3-17-1zM46 32c5-5 9-1 13-4v14c-5 5-9 1-13 4z" fill="#86a268" />
      <path d="M3 13l18-7 22 7 18-7v45l-18 7-22-7-18 7zM21 6v45M43 13v45" fill="none" {...trait} />
      <path d="M10 47c5-6 12-1 17-6s5-9 12-9" fill="none" stroke="#c8452f" strokeWidth="2.6" strokeDasharray="3.5 3.5" strokeLinecap="round" />
      <path d="M48 42C40 32 37.5 28 37.5 22.5a10.5 10.5 0 0 1 21 0C58.5 28 56 32 48 42z" fill="#d6492f" {...trait} />
      <path d="M53 14.5a9 9 0 0 1 4 8c0 4.5-2.5 9-8.5 16.5C52 31 55 23 53 14.5z" fill="#93301f" />
      <circle cx="48" cy="22.5" r="4.3" fill="#fbf6e6" stroke={ENCRE} strokeWidth="1.8" />
    </>
  ),
  livre: (
    <>
      <path d="M12 5h38a4 4 0 0 1 4 4v50H14a6 6 0 0 1-6-6V9a4 4 0 0 1 4-4z" fill="#8c3230" {...trait} />
      <path d="M12 50h42v9H14a4.5 4.5 0 0 1-2-9z" fill="#f4e7c4" {...trait} />
      <path d="M14 53h40M14 56h40" stroke="#b9a678" strokeWidth="1.3" />
      <path d="M8 9a4 4 0 0 1 4-4h4v45h-4c-2 0-3 1-4 2z" fill="#5c2221" {...trait} />
      <rect x="20.5" y="9.5" width="29" height="36.5" rx="2" fill="none" stroke="#e9bd4a" strokeWidth="1.7" />
      <path d="M20.5 15c4 0 5.5-2 5.5-5.5M49.5 15c-4 0-5.5-2-5.5-5.5M20.5 40.5c4 0 5.5 2 5.5 5.5M49.5 40.5c-4 0-5.5 2-5.5 5.5" fill="none" stroke="#e9bd4a" strokeWidth="1.5" />
      <g transform="translate(35 27.5)">
        <PetitGlobe r={10.5} contour={ENCRE} />
      </g>
      <path d="M42 46v15l4-3.5 4 3.5V46z" fill="#3f7fae" {...trait} strokeWidth="1.8" />
    </>
  ),
  cadeau: (
    <>
      <path d="M8 28h48v30a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z" fill="#2f8a5f" {...trait} />
      <path d="M44 28h11v30a2 2 0 0 1-2 2h-9z" fill="#1c5a3e" />
      <path d="M13 35v20M20 35v20M45 35v20M51 35v20" stroke="#6fbf97" strokeWidth="1.6" strokeDasharray="3 4" strokeLinecap="round" />
      <path d="M26 28h12v33H26z" fill="#f2b72f" {...trait} />
      <path d="M34 28h3v32h-3z" fill="#c8922b" />
      <rect x="4" y="18" width="56" height="12" rx="3" fill="#3da473" {...trait} />
      <path d="M46 19.5h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H46z" fill="#1c5a3e" />
      <path d="M25 18h14v12H25z" fill="#f7d873" {...trait} />
      <path d="M32 18C24 18 13 17 13 9.5 13 3 24 1 32 17c8-16 19-14 19-7.5C51 17 40 18 32 18z" fill="#f2b72f" {...trait} />
      <path d="M28 14.5C23 14.5 17.5 13 18 9.5c.5-3 6-2.5 10 5zM36 14.5c5 0 10.5-1.5 10-5-.5-3-6-2.5-10 5z" fill="#b07f22" />
      <rect x="27.5" y="12" width="9" height="8" rx="2.5" fill="#f7d873" {...trait} />
    </>
  ),
  cartes: (
    <>
      <g transform="rotate(-20 32 58)">
        <rect x="17" y="8" width="30" height="42" rx="4" fill="#c8452f" {...trait} />
        <rect x="20.5" y="11.5" width="23" height="35" rx="2" fill="none" stroke="#f3b49f" strokeWidth="1.5" />
        <path d="M20.5 20l8.5-8.5M20.5 29L38 11.5M20.5 38l23-23" stroke="#f3b49f" strokeWidth="1.3" />
      </g>
      <g transform="rotate(20 32 58)">
        <rect x="17" y="8" width="30" height="42" rx="4" fill="#3f7fae" {...trait} />
        <rect x="20.5" y="11.5" width="23" height="35" rx="2" fill="none" stroke="#b9dcef" strokeWidth="1.5" />
        <path d="M43.5 20L35 11.5M43.5 29L26 11.5M43.5 38l-23-23" stroke="#b9dcef" strokeWidth="1.3" />
      </g>
      <rect x="16" y="10" width="32" height="46" rx="4" fill="#fbf6e6" {...trait} />
      <path d="M44 11.3a2.8 2.8 0 0 1 2.7 2.7v38a2.8 2.8 0 0 1-2.7 2.7H20c-1 0-2-.5-2.5-1.5H40a4 4 0 0 0 4-4z" fill="#d8caa6" />
      <path d={`${etoile(22.5, 17.5, 3.5)}${etoile(40.5, 48.5, 3.5)}`} fill="#c8452f" />
      <g transform="translate(32 33)">
        <PetitGlobe r={10.5} contour={ENCRE} />
      </g>
    </>
  ),
  banque: (
    <>
      <path d="M32 3L4 19v5h56v-5z" fill="#e4d6b0" {...trait} />
      <path d="M32 3l28 16v5H32z" fill="#b9a678" />
      <path d="M32 3L4 19v5h56v-5z" fill="none" {...trait} />
      <circle cx="32" cy="15" r="5" fill="#f2b72f" {...trait} strokeWidth="1.8" />
      <path d="M32 12.5v5" stroke="#8f6416" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 27h48v24H8z" fill="#6b5a3c" />
      {[9, 21.5, 34, 46.5].map((x) => (
        <g key={x}>
          <rect x={x} y="26" width="8.5" height="26" fill="#fbf6e6" {...trait} strokeWidth="1.9" />
          <path d={`M${x + 5.5} 27h2v24h-2z`} fill="#c9ba90" />
          <path d={`M${x + 2.5} 30v18`} stroke="#d8caa6" strokeWidth="1.2" />
          <rect x={x - 1.2} y="24.5" width="10.9" height="3.6" rx="1" fill="#e4d6b0" {...trait} strokeWidth="1.6" />
        </g>
      ))}
      <path d="M6 50h52v5H6z" fill="#e4d6b0" {...trait} />
      <path d="M2 55h60v6H2z" fill="#c9ba90" {...trait} />
    </>
  ),
  sac: (
    <>
      <path d="M22 22v-7a10 10 0 0 1 20 0v7" fill="none" stroke={ENCRE} strokeWidth="6.5" strokeLinecap="round" />
      <path d="M22 22v-7a10 10 0 0 1 20 0v7" fill="none" stroke="#b27c4d" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M10 19h44l5 38a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="#d6492f" {...trait} />
      <path d="M45 20.5h7.7L57.4 57a2.5 2.5 0 0 1-2.5 2.7H46C48 47 47 33 45 20.5z" fill="#93301f" />
      <path d="M10 19h44l1 7.5c-3 3-6 3-9 0-3 3-6 3-9 0-3 3-7 3-10 0-3 3-6 3-9 0-3 3-6 3-9 0z" fill="#fbf6e6" {...trait} />
      <circle cx="22" cy="22.5" r="2" fill={ENCRE} />
      <circle cx="42" cy="22.5" r="2" fill={ENCRE} />
      <circle cx="32" cy="45" r="10.5" fill="#e9bd4a" {...trait} />
      <circle cx="32" cy="45" r="7.5" fill="#f7d873" stroke="#8f6416" strokeWidth="1.3" />
      <path d={etoile(32, 45.3, 5)} fill="#8f6416" />
      <path d="M11 36l-1.8 15" stroke="#f5a48f" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  lunettes: (
    <>
      <path d="M8 47l24 6 24-6v9l-24 6-24-6z" fill="#3f7fae" {...trait} />
      <path d="M32 53l24-6v9l-24 6z" fill="#29587d" />
      <path d="M8 47l24-5 24 5-24 6z" fill="#79aed1" {...trait} />
      <path d="M10 52.5l20 5" stroke="#fbf6e6" strokeWidth="1.6" />
      <path d="M3 21c0-6 3-11 8-13M61 21c0-6-3-11-8-13" fill="none" stroke={ENCRE} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M27 24c3-3 7-3 10 0" fill="none" stroke={ENCRE} strokeWidth="5" />
      <path d="M27 24c3-3 7-3 10 0" fill="none" stroke="#b27c4d" strokeWidth="2" />
      <circle cx="16.5" cy="25" r="13" fill="#cfe6f3" stroke={ENCRE} strokeWidth="4.8" />
      <circle cx="47.5" cy="25" r="13" fill="#cfe6f3" stroke={ENCRE} strokeWidth="4.8" />
      <circle cx="16.5" cy="25" r="13" fill="none" stroke="#b27c4d" strokeWidth="1.7" />
      <circle cx="47.5" cy="25" r="13" fill="none" stroke="#b27c4d" strokeWidth="1.7" />
      <path d="M9 25l9-9M12 30l12-12M40 25l9-9M43 30l12-12" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  couronne: (
    <>
      <path d="M8 47L4 17l14 13L32 8l14 22 14-13-4 30z" fill="#e9bd4a" {...trait} />
      <path d="M32 11l13 21.5L58 20l-3.5 26H36C39 34 37 21 32 11z" fill="#c8922b" />
      <path d="M10 42L7.5 23.5 18 33" fill="none" stroke="#fff4c9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 45h48l-1 13H9z" fill="#f7d873" {...trait} />
      <path d="M44 46.2h10.7l-.8 10.6H44z" fill="#b07f22" />
      <path d="M32 46l5.5 5.5L32 57l-5.5-5.5z" fill="#c8452f" {...trait} strokeWidth="1.7" />
      <path d="M32 47.5l3.5 4H32z" fill="#f5a48f" />
      <circle cx="17.5" cy="51.5" r="3.3" fill="#3f7fae" {...trait} strokeWidth="1.7" />
      <circle cx="46.5" cy="51.5" r="3.3" fill="#2f8a5f" {...trait} strokeWidth="1.7" />
      {[[4.5, 16], [32, 7], [59.5, 16]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="4" fill="#d6492f" {...trait} strokeWidth="1.9" />
      ))}
    </>
  ),
  eclat: (
    <>
      <path d="M32 2l6 13 12-9-2 14 14-1-9 11 10 9-14 2 4 14-13-6-6 13-8-12-12 8 1-15-13 1 8-12L1 23l14-3L9 7l14 8z" fill="#d6492f" {...trait} strokeWidth="2.6" />
      <path d="M32 12l4 9 8-5-1 9 9 0-6 7 7 6-9 1 2 8-8-4-5 8-5-8-8 5 1-9-9 0 6-7-7-6 9-1-3-8 9 4z" fill="#f2b72f" />
      <path d="M32 21l3 6 6-1-3 5 4 5-6 0-2 6-4-5-6 2 2-6-4-4 6-1z" fill="#fff4c9" />
    </>
  ),
  cible: (
    <>
      <path d="M20 50l-7 12M44 50l7 12" stroke={ENCRE} strokeWidth="6.5" strokeLinecap="round" />
      <path d="M20 50l-7 12M44 50l7 12" stroke="#8a5a35" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="32" cy="32" r="25" fill="#fbf6e6" {...trait} />
      <circle cx="32" cy="32" r="20.5" fill="#d6492f" />
      <circle cx="32" cy="32" r="15.5" fill="#fbf6e6" />
      <circle cx="32" cy="32" r="10.5" fill="#3f7fae" />
      <circle cx="32" cy="32" r="5" fill="#f2b72f" />
      <path d="M50 14A25 25 0 0 1 14 49 30 30 0 0 0 50 14z" fill={ENCRE} opacity=".22" />
      <path d="M32 32L52 12" stroke={ENCRE} strokeWidth="5.5" strokeLinecap="round" />
      <path d="M32 32L52 12" stroke="#dfe6ea" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M49 15l1-9 7-5 1 6 6 1-5 7z" fill="#f2b72f" {...trait} strokeWidth="1.8" />
    </>
  ),
  crane: (
    <>
      <path d="M6 44l52 14M58 44L6 58" stroke={ENCRE} strokeWidth="10.5" strokeLinecap="round" />
      <path d="M6 44l52 14M58 44L6 58" stroke="#e4d6b0" strokeWidth="6" strokeLinecap="round" />
      <path d="M32 3c15 0 24 10 24 22 0 8-4 13-9 15v9a3 3 0 0 1-3 3H20a3 3 0 0 1-3-3v-9c-5-2-9-7-9-15C8 13 17 3 32 3z" fill="#fbf6e6" {...trait} />
      <path d="M42 6.5c8 3.5 12.5 10.5 12.5 18.5 0 7-3.5 12-9 14v9a2 2 0 0 1-2 2H37c5-12 11-28 5-43.5z" fill="#cdbd94" />
      <path d="M22 20c5-1 8 3 7.5 7.5S24 34 20 33s-6-4-5-8 4-4.7 7-5zM42 20c-5-1-8 3-7.5 7.5S40 34 44 33s6-4 5-8-4-4.7-7-5z" fill={ENCRE} />
      <circle cx="22" cy="27" r="2.4" fill="#d6492f" />
      <circle cx="42" cy="27" r="2.4" fill="#d6492f" />
      <path d="M32 33l3.5 6h-7z" fill={ENCRE} />
      <path d="M24 44v7M29.5 44v7M34.5 44v7M40 44v7" stroke={ENCRE} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M13.5 20c1-6 5-10 11-11.5" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
    </>
  ),
  pose: (
    <>
      <path d="M4 44l10-12h36l10 12v12a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="#8a5a35" {...trait} />
      <path d="M14 32h36l10 12H46l-3 6H21l-3-6H4z" fill="#2f8a5f" {...trait} />
      <path d="M8 55h48" stroke="#5f3b21" strokeWidth="2" />
      <rect x="20" y="3" width="24" height="33" rx="3.5" fill="#fbf6e6" {...trait} />
      <path d="M41 4.2a2 2 0 0 1 1.8 2v27a1.8 1.8 0 0 1-1.8 1.7H26a12 12 0 0 0 15-12z" fill="#d8caa6" />
      <path d="M32 40l-9-10h5.5V12h7v18H41z" fill="#d6492f" {...trait} />
      <path d="M32.5 13.2h1.8V31h3.7l-5.5 6z" fill="#93301f" />
    </>
  ),
  etoile: (
    <>
      <path d={etoile(32, 35, 31)} fill="#e9bd4a" {...trait} strokeWidth="3" />
      <path d="M32 7v28l-7-11.5zM61.5 25.4L32 35l12.5-10zM50.2 60L32 35l11.6 4zM13.8 60L32 35v12zM2.5 25.4L32 35l-12.4 4z" fill="#b07f22" />
      <path d="M32 7v28l7.6-10zM61.5 25.4L32 35l12.5 4z" fill="#f7d873" />
      <path d="M22 26.5l-9 .6" stroke="#fffbe6" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  parchemin: (
    <>
      <path d="M13 9h36v40a7 7 0 0 1-7 7H18a5 5 0 0 1-5-5z" fill="#f3e6c4" {...trait} />
      <path d="M43 10.3h4.8V49a6 6 0 0 1-6 5.7H34c7-8 10-24 9-44.4z" fill="#cdb57f" />
      <path d="M13 9c-6-4-11 0-9 5 1 3 5 3 9 3zM22 56c-6 6-15 2-14-5h34c-1 6 2 8 6 5-1 4-3 5-6 5H19" fill="#e0c88f" {...trait} />
      {[19, 29, 39].map((y, i) => (
        <g key={y}>
          <rect x="18" y={y - 3.5} width="7.5" height="7.5" rx="1.5" fill="#fbf6e6" stroke={ENCRE} strokeWidth="1.7" />
          {i < 2 && <path d={`M19 ${y}l2.5 3 5.5-7`} fill="none" stroke="#2f8a5f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
          <path d={`M30 ${y}h11`} stroke="#8a5a35" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ))}
      <path d="M48 44l-4 15 6-3 5 4-1-15z" fill="#93301f" {...trait} strokeWidth="1.8" />
      <circle cx="50" cy="41" r="8.5" fill="#d6492f" {...trait} />
      <path d={etoile(50, 41.3, 4.8)} fill="#f7d873" />
    </>
  ),
  calendrier: (
    <>
      <rect x="7" y="11" width="50" height="48" rx="5" fill="#fbf6e6" {...trait} />
      <path d="M50 26h5.7v28a3.7 3.7 0 0 1-3.7 3.7H18C36 55 47 45 50 26z" fill="#d8caa6" />
      <path d="M12 11h40a5 5 0 0 1 5 5v10H7V16a5 5 0 0 1 5-5z" fill="#d6492f" {...trait} />
      <path d="M47 12.2h5a3.8 3.8 0 0 1 3.8 3.8v8.8H40c4-3 6.5-7 7-12.6z" fill="#93301f" />
      <path d="M11 18c0-2 1-3 3-3" fill="none" stroke="#f5a48f" strokeWidth="2.2" strokeLinecap="round" />
      {[19, 45].map((x) => (
        <g key={x}>
          <path d={`M${x} 6v11`} stroke={ENCRE} strokeWidth="6.5" strokeLinecap="round" />
          <path d={`M${x} 6v11`} stroke="#dfe6ea" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      ))}
      {[[13, 32], [23, 32], [33, 32], [43, 32], [13, 43], [23, 43]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="7" height="7" rx="1.5" fill="#5a9a87" stroke={ENCRE} strokeWidth="1.4" />
      ))}
      <circle cx="43" cy="47" r="10" fill="#e9bd4a" {...trait} />
      <path d="M38 47l4 4 7-8" fill="none" stroke={ENCRE} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  bouclier: (
    <>
      <path d="M32 3c8 5 16 7 25 7 1 24-6 41-25 51C13 51 6 34 7 10c9 0 17-2 25-7z" fill="#e9bd4a" {...trait} />
      <path d="M32 9c6.5 3.8 13 5.5 19.8 5.9C52 34 46 47.5 32 55.5 18 47.5 12 34 12.2 14.9 19 14.5 25.5 12.8 32 9z" fill="#3f7fae" stroke={ENCRE} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M32 9c6.5 3.8 13 5.5 19.8 5.9C52 34 46 47.5 32 55.5z" fill="#29587d" />
      <path d="M16 18.5c4.5-.5 8-1.5 11-3" fill="none" stroke="#a9d0ea" strokeWidth="2.6" strokeLinecap="round" />
      <path d={etoile(32, 32, 13)} fill="#fbf6e6" {...trait} strokeWidth="2" />
      <path d="M32 19v13l7.6 10.5L32 38.2zM32 32l12.4-4-7.5 6z" fill="#d8caa6" />
      {[[32, 6], [10, 13], [54, 13], [14, 37], [50, 37], [32, 58]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" fill="#8f6416" />
      ))}
    </>
  ),
  recyclage: (
    <>
      <rect x="20" y="16" width="24" height="33" rx="3" fill="#fbf6e6" transform="rotate(-9 32 32)" {...trait} />
      <rect x="21" y="16" width="24" height="33" rx="3" fill="#f3e6c4" transform="rotate(7 32 32)" {...trait} />
      <circle cx="32.5" cy="32" r="8" fill="#e9bd4a" {...trait} strokeWidth="1.9" />
      <path d={etoile(32.5, 32.3, 4.8)} fill="#8f6416" />
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 32 32)`}>
          <path d="M7 36C5 19 17 7 33 7c6 0 10 1.5 14 4" fill="none" stroke={ENCRE} strokeWidth="10" strokeLinecap="round" />
          <path d="M42 20l16-1L55 3z" fill="#2f8a5f" {...trait} />
          <path d="M7 36C5 19 17 7 33 7c6 0 10 1.5 14 4" fill="none" stroke="#2f8a5f" strokeWidth="5.6" strokeLinecap="round" />
          <path d="M6.5 29C8 16 19 7.5 32 6.5" fill="none" stroke="#8fd0a0" strokeWidth="1.9" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  enclume: (
    <>
      <path d="M15 52h34l5 9H10z" fill="#8a5a35" {...trait} />
      <path d="M44 53h4.3l3.5 6.7H40z" fill="#5f3b21" />
      <path d="M3 30h54c0 7-7 11-15 12 0 5 2 8 6 11H18c4-3 6-6 6-11C13 41 5 37 3 30z" fill="#7d8f98" {...trait} />
      <path d="M55.5 31.2c-1.5 5-7 8.5-14.7 9.6 0 5 1 8 4 11H34c-3-8 4-13 21.5-20.6z" fill="#4c5d66" />
      <path d="M8 32.5h38" stroke="#dfe6ea" strokeWidth="2.2" strokeLinecap="round" />
      <g transform="translate(5 4.5) rotate(28 36 16) scale(.92)">
        <path d="M34 14h26" stroke={ENCRE} strokeWidth="7.5" strokeLinecap="round" />
        <path d="M34 14h26" stroke="#b27c4d" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M20 3h15v22H20l-3-4V7z" fill="#dfe6ea" {...trait} />
        <path d="M29 4.2h4.8v19.6H26c2-5 3-12 3-19.6z" fill="#8f9da5" />
      </g>
      <path d="M12 26L5 21M16 21l-4-8M9 29l-7-1" stroke="#f2b72f" strokeWidth="3" strokeLinecap="round" />
      <path d={etoile(8, 10, 5)} fill="#f7d873" stroke={ENCRE} strokeWidth="1.5" strokeLinejoin="round" />
    </>
  ),
  avion: (
    <>
      <g transform="translate(30 36)">
        <PetitGlobe r={24} contour={ENCRE} />
      </g>
      <path d="M5 50C16 66 46 62 55 30" fill="none" stroke={ENCRE} strokeWidth="5" strokeLinecap="round" />
      <path d="M5 50C16 66 46 62 55 30" fill="none" stroke="#fbf6e6" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="4 5" />
      <g transform="translate(51 16) rotate(24)" {...trait}>
        <path d="M-3 0L-17 8v4L-3 8zM3 0l14 8v4L3 8z" fill="#c8452f" />
        <path d="M-2 14l-7 5v3l7-2zM2 14l7 5v3l-7-2z" fill="#c8452f" />
        <path d="M0-15c3.5 3 4 8 4 13 0 8-1.5 16-4 23-2.5-7-4-15-4-23 0-5 .5-10 4-13z" fill="#fbf6e6" />
      </g>
      <path d="M51 5l-4 9" stroke="#79aed1" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  ville: (
    <>
      <g {...trait}>
        <path d="M5 58V34h13v24z" fill="#79aed1" />
        <path d="M46 58V30h13v28z" fill="#c8452f" />
        <path d="M34 58V24h14v34z" fill="#fbf6e6" />
        <path d="M16 58V26l10-14 10 14v32z" fill="#3f8f73" />
        <path d="M22 58V46h8v12z" fill="#fbf6e6" />
        <path d="M3 58h58" />
      </g>
      <path d="M21 32h3M28 32h3M21 39h3M28 39h3M40 31h3M40 38h3M40 45h3M51 37h3M51 44h3M10 41h3M10 48h3" stroke={ENCRE} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M50 4l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="#e8b23a" stroke={ENCRE} strokeWidth="2" strokeLinejoin="round" />
    </>
  ),
  plan: (
    <>
      <path d="M4 20l18-6 20 6 18-6v40l-18 6-20-6-18 6z" fill="#fbf6e6" {...trait} />
      <path d="M22 14l20 6v40l-20-6z" fill="#d5e4c4" stroke={ENCRE} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M5.500 45q10-9 16.500-4t20 8 16.500-6" fill="none" stroke="#3f7fae" strokeWidth="4" />
      <path d="M9 30h8M10 36h5M47 28h8M48 34h6" stroke="#b9a883" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M33 44Q19 29 19 18a14 14 0 0 1 28 0Q47 29 33 44z" fill="#d6492f" {...trait} />
      <circle cx="33" cy="18" r="5.5" fill="#fbf6e6" stroke={ENCRE} strokeWidth="2.2" />
    </>
  ),
  pinceau: (
    <>
      <path d="M30 14C14 14 4 25 4 38s10 21 23 21c6 0 7-4 5-8s1-8 7-8h7c7 0 10-5 10-10 0-11-11-19-26-19z" fill="#e3b980" {...trait} />
      <circle cx="16" cy="33" r="4.5" fill="#d6492f" />
      <circle cx="26" cy="24" r="4.5" fill="#f2b72f" />
      <circle cx="39" cy="25" r="4.5" fill="#3f8f73" />
      <circle cx="17" cy="46" r="4.5" fill="#3f7fae" />
      <path d="M57 4L35 33l5 4L61 8z" fill="#8a5a35" {...trait} strokeWidth="2.4" />
      <path d="M35 33q-7 1-8 12 9 0 13-8z" fill="#b157c4" {...trait} strokeWidth="2.4" />
    </>
  ),
};

/** Icône décorative (le texte à côté dit toujours la même chose), à la taille du texte par défaut. */
export function Icone({ nom, taille = '1.15em', className }: { nom: NomIcone; taille?: string; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={taille} height={taille} className={className} style={{ verticalAlign: '-0.2em', flex: 'none' }} aria-hidden="true">
      {DESSINS[nom]}
    </svg>
  );
}
