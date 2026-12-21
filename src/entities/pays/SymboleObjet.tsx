import type { ReactNode } from 'react';
import type { IdObjet } from './objets';

const DESSINS: Record<IdObjet, ReactNode> = {
  // Bouclier
  O1: (
    <>
      <path d="M24 5 40 11v12c0 10-7 17-16 20C15 40 8 33 8 23V11Z" />
      <path d="M24 16v14M17 23h14" />
    </>
  ),
  // Tank
  O2: (
    <>
      <path d="M15 24v-6a3 3 0 0 1 3-3h9a4 4 0 0 1 4 4v5M31 18h13" />
      <rect x="5" y="24" width="36" height="13" rx="6.5" />
      <circle cx="13" cy="30.5" r="2.5" />
      <circle cx="23" cy="30.5" r="2.5" />
      <circle cx="33" cy="30.5" r="2.5" />
    </>
  ),
  // Missile
  O3: (
    <>
      <path d="M41 7c-11 0-19 5-25 15l10 10C36 26 41 18 41 7Z" />
      <circle cx="30" cy="18" r="3.5" />
      <path d="M17 21 8 24l7 4M27 31l-3 9-4-7M12 36l-5 5" />
    </>
  ),
  // Rafales : trois balles
  O4: (
    <>
      <path d="M8 36V20c0-5 3-8 4-10 1 2 4 5 4 10v16ZM20 30V14c0-5 3-8 4-10 1 2 4 5 4 10v16ZM32 36V20c0-5 3-8 4-10 1 2 4 5 4 10v16Z" />
      <path d="M8 31h8M20 25h8M32 31h8M24 36v8M12 41v3M36 41v3" />
    </>
  ),
  // ONU : globe entre deux rameaux
  O5: (
    <>
      <circle cx="24" cy="20" r="11" />
      <path d="M13 20h22M24 9c-6 6-6 16 0 22M24 9c6 6 6 16 0 22" />
      <path d="M8 18c-3 11 4 21 16 24 12-3 19-13 16-24M9 28l-4-1M13 35l-5 1M39 28l4-1M35 35l5 1" />
    </>
  ),
  // Appel : mégaphone
  O6: (
    <>
      <path d="M8 19v10h7l17 9V10l-17 9ZM15 29l3 12h5l-3-10" />
      <path d="M37 18c3 3 3 9 0 12M41 13c6 6 6 16 0 22" />
    </>
  ),
  // Libre échange : deux flèches croisées
  O7: (
    <>
      <path d="M7 17h32M31 8l9 9-9 9" />
      <path d="M41 32H9M17 23l-9 9 9 9" />
    </>
  ),
  // Gaz hallucinogène : nuage et spirale
  O8: (
    <>
      <path d="M14 38a9 9 0 0 1-2-17 12 12 0 0 1 23-4 10.500 10.500 0 0 1 0 21Z" />
      <path d="M25 28a2 2 0 1 0-3-2 5 5 0 0 0 8 4 7 7 0 0 0-5-12 9 9 0 0 0-8 5" />
    </>
  ),
  // Troupes médicales : trousse à croix
  O9: (
    <>
      <rect x="6" y="15" width="36" height="25" rx="4" />
      <path d="M17 15v-3a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v3M24 21v13M17.500 27.500h13" />
    </>
  ),
};

/** Symbole d'une carte objet, au trait, de la couleur du texte. */
export function SymboleObjet({ id, className }: { id: IdObjet; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {DESSINS[id]}
    </svg>
  );
}
