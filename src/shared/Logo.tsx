import { etoile } from './etoile';
import { Laurier, PetitGlobe } from './ornements';
import { TERRE_GLOBE } from './terre';

/**
 * Logo du site : trois cartes en éventail, un globe serti de laiton où l'on a planté un drapeau, et un ruban.
 * `Logo` est en couleurs (public/favicon.svg et les icônes en sont tirés : node scripts/generer-images.ts) ;
 * `Embleme`, dans la couleur du texte, décore les packs, le dos des cartes et la couverture de l'album.
 */
const ENCRE = '#1b2a22';

/** Dos de carte : cadre et treillis de losanges. */
function DosDeCarte({ fond, clair, sombre }: { fond: string; clair: string; sombre: string }) {
  return (
    <>
      <rect x="33" y="14" width="62" height="88" rx="7" fill={fond} stroke={ENCRE} strokeWidth="3" />
      <rect x="38.5" y="19.5" width="51" height="77" rx="3.5" fill={sombre} />
      <path
        d="M38.5 32l12.5-12.5M38.5 49l29.5-29.5M38.5 66l46.5-46.5M89.5 32l-12.5-12.5M89.5 49l-29.5-29.5M89.5 66l-46.5-46.5M38.5 83l51-51M89.5 83l-51-51"
        stroke={clair}
        strokeWidth="1.6"
      />
      <rect x="38.5" y="19.5" width="51" height="77" rx="3.5" fill="none" stroke={clair} strokeWidth="1.8" />
    </>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" className={className} aria-hidden="true">
      <g transform="rotate(-17 64 118)">
        <DosDeCarte fond="#d9583f" sombre="#a93826" clair="#f3b49f" />
      </g>
      <g transform="rotate(17 64 118)">
        <DosDeCarte fond="#f0c856" sombre="#c8922b" clair="#fff0b8" />
      </g>

      <rect x="30" y="17" width="68" height="91" rx="8" fill="#fbf6e6" stroke={ENCRE} strokeWidth="3.2" />
      <path d="M90 18.6h1a5.5 5.5 0 0 1 5.5 5.5v77a5.5 5.5 0 0 1-5.5 5.5h-54c-2 0-4-1-5-3h50a8 8 0 0 0 8-8z" fill="#e3d6b4" />
      <rect x="35.5" y="22.5" width="57" height="80" rx="4" fill="none" stroke="#b58a3c" strokeWidth="1.4" />
      <path d="M35.5 32c6 0 9.5-3.5 9.5-9.5M92.5 32c-6 0-9.5-3.5-9.5-9.5" fill="none" stroke="#b58a3c" strokeWidth="1.4" />

      {/* Globe et son cercle de laiton */}
      <g transform="translate(64 64)">
        <circle r="30.5" fill="#e9bd4a" stroke={ENCRE} strokeWidth="2.4" />
        <circle r="28.4" fill="none" stroke="#8f6416" strokeWidth="2" strokeDasharray="1 2.717" />
        <PetitGlobe r={26} contour={ENCRE} />
      </g>

      {/* Drapeau planté au sommet */}
      <path d="M60 42V7" stroke={ENCRE} strokeWidth="6" strokeLinecap="round" />
      <path d="M60 41V7" stroke="#c99a5b" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M62 8c9-6 16 5 28-1l-4.5 10L91 27c-12 6-20-5-29 1z" fill="#d6492f" stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M72 7.5c4 1 7 3.5 11 2.5l-2 7 3 9c-4 .6-8-1.5-12-2.3z" fill="#a93222" />
      <path d="M63.3 15.5c8-4 14 4.5 23 1.5l1.4 2.7c-9 3.3-16-5.2-24.4-.7z" fill="#fbf6e6" />
      <circle cx="60" cy="6.5" r="3.6" fill="#f7d873" stroke={ENCRE} strokeWidth="2" />

      {/* Ruban */}
      <g stroke={ENCRE} strokeWidth="2.6" strokeLinejoin="round">
        <path d="M26 92L7 87l7 10-5 11 24 4zM102 92l19-5-7 10 5 11-24 4z" fill="#1c5a3e" />
        <path d="M26 92l7 20 1-8zM102 92l-7 20-1-8z" fill="#0f3827" />
        <path d="M20 88q44 15 88 0v17q-44 15-88 0z" fill="#2f8a5f" />
      </g>
      <path d="M22 91q42 13.5 84 0" fill="none" stroke="#8fd0ac" strokeWidth="1.5" />
      <path d="M22 102.8q42 13.5 84 0" fill="none" stroke="#1c5a3e" strokeWidth="1.5" />
      <path d={`${etoile(64, 104, 6.5)}${etoile(46, 102.6, 4.6)}${etoile(82, 102.6, 4.6)}${etoile(31.5, 99.5, 3.2)}${etoile(96.5, 99.5, 3.2)}`} fill="#f7d873" />
    </svg>
  );
}

export function Embleme({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <g transform="translate(64 72)">
          <circle r="31" strokeWidth="2.6" />
          <circle r="35.5" strokeWidth="1.2" />
          <circle r="33.2" strokeWidth="2.6" strokeDasharray=".1 4.236" />
          <g transform="scale(.31)">
            <path d={TERRE_GLOBE} fill="currentColor" stroke="none" />
            <path d="M-100 0H100M-86.6-50H86.6M-86.6 50H86.6M0-100V100" strokeWidth="3" opacity=".6" />
            <ellipse rx="50" ry="100" strokeWidth="3" opacity=".6" />
          </g>
          <Laurier r={44} feuilles={10} taille={13} de={12} a={132} />
        </g>
        <path d="M64 37V6" strokeWidth="3.2" />
        <path d="M64 9c8-5 15 4 26-1l-4 8.5 5 8.5c-11 5-19-4-27 1z" fill="currentColor" strokeWidth="1.5" />
        <circle cx="64" cy="5.5" r="2.4" fill="currentColor" strokeWidth="1" />
        <path d={etoile(64, 117, 7)} fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}
