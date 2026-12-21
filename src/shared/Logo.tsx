/**
 * Logo du site : une carte à jouer où un drapeau est planté sur une terre, posée sur une seconde carte.
 * `Logo` est la version en couleurs (la même que public/favicon.svg, à modifier ensemble) ;
 * `Embleme` la version au trait, dans la couleur du texte (packs, dos des cartes, couverture de l'album).
 */
const TERRE = 'M8 46c7-7 15-1 21-4s9-5 14-4v15a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z';
const DRAPEAU = 'M18.5 17h19l-5 6.5 5 6.5h-19z';
const MAT = 'M18.5 14v30';

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <g stroke="#1b2a22" strokeWidth="2.5" strokeLinejoin="round">
        <rect x="26" y="8" width="30" height="47" rx="4" fill="#e9bd4a" transform="rotate(11 39 32)" />
        <g transform="rotate(-6 26 33)">
          <rect x="8" y="9" width="35" height="48" rx="4" fill="#f7f2e3" />
          <path d={TERRE} fill="#2f7d58" />
          <path d={DRAPEAU} fill="#c8452f" />
          <path d={MAT} fill="none" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

export function Embleme({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
        {/* Carte du dessous : seule la partie qui dépasse. */}
        <path d="M43 9.5l12.5 2.400a4 4 0 0 1 3.200 4.700l-7.200 37.200a4 4 0 0 1-4.700 3.200l-1.600-.3" />
        <g transform="rotate(-6 26 33)">
          <rect x="8" y="9" width="35" height="48" rx="4" />
          <path d="M8 46c7-7 15-1 21-4s9-5 14-4" />
          <path d={DRAPEAU} fill="currentColor" />
          <path d={MAT} />
        </g>
      </g>
    </svg>
  );
}
