/** Icônes du menu (traits, 24 × 24, couleur du texte). Décoratives : le libellé est toujours présent. */
const base = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

/** Accueil : un pack scellé. */
export function IconePack() {
  return (
    <svg {...base}>
      <path d="M6 4.5h12l-.6 2.2H6.6z" />
      <rect x="5" y="6.7" width="14" height="13.3" rx="2.2" />
      <circle cx="12" cy="13.3" r="3.2" />
      <path d="M8.8 13.3h6.4" />
    </svg>
  );
}

export function IconeCartes() {
  return (
    <svg {...base}>
      <rect x="8" y="3.5" width="11" height="15" rx="2" />
      <path d="M5.5 6.5 5 7a2 2 0 0 0-.3 2.4l5.6 10a2 2 0 0 0 2.6.8l2.3-1.2" />
    </svg>
  );
}

export function IconeAlbum() {
  return (
    <svg {...base}>
      <path d="M4 5.5c2.7-1.3 5.4-1.3 8 0v14c-2.6-1.3-5.3-1.3-8 0z" />
      <path d="M20 5.5c-2.7-1.3-5.4-1.3-8 0v14c2.6-1.3 5.3-1.3 8 0z" />
    </svg>
  );
}

export function IconeMarche() {
  return (
    <svg {...base}>
      <path d="M4 9.5 5.5 4.5h13L20 9.5" />
      <path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" />
      <path d="M5.5 11.8V19.5h13v-7.7" />
      <path d="M10 19.5v-4.5h4v4.5" />
    </svg>
  );
}

export function IconeProfil() {
  return (
    <svg {...base}>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20c1.4-3.6 4.1-5.3 7.5-5.3s6.1 1.7 7.5 5.3" />
    </svg>
  );
}

export function IconeParametres() {
  return (
    <svg {...base}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    </svg>
  );
}
