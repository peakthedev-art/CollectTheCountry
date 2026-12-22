import { etoile } from './etoile';
import { Laurier } from './ornements';
import { TERRE_GLOBE } from './terre';
import styles from './Piece.module.css';

/** Pièce d'or (décorative : le nombre de pièces est toujours écrit à côté) : tranche cannelée, listel et drapeau en relief. */
export function Piece({ taille = '1.15em' }: { taille?: string }) {
  return (
    <svg className={styles.piece} viewBox="0 0 48 48" width={taille} height={taille} aria-hidden="true">
      <ellipse cx="24" cy="26" rx="22" ry="21" fill="#6e4a0c" />
      <path d="M4 27v2M8 34v3M13 39.5v3M19 43v3M24.5 44v3M30 43v3M35.5 39.5v3M40 34v3M44 27v2" stroke="#d9a53a" strokeWidth="1.6" />
      <circle cx="24" cy="22.5" r="21.5" fill="#e9b53c" stroke="#6e4a0c" strokeWidth="1.8" />
      <circle cx="24" cy="22.5" r="18.6" fill="none" stroke="#a8741a" strokeWidth="2" strokeDasharray="1.2 1.722" />
      <circle cx="24" cy="22.5" r="16" fill="#f8d467" stroke="#9a6a14" strokeWidth="1.5" />
      <path d="M35.5 12.5A15.2 15.2 0 0 1 14 34a18 18 0 0 0 21.5-21.5z" fill="#d79a2b" />
      <path d="M13 30.5c4-4 7-.5 11-2.5s7-2 11.5-1c-1.5 5-6 8.7-11.5 8.7-5 0-8.8-2-11-5.2z" fill="#a8741a" />
      <path d="M19.5 11v19" stroke="#6e4a0c" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M20 11.5c4.5-2.5 8 2 13.5-.5l-2.7 5 2.7 5c-5.5 2.5-9-2-13.5.5z" fill="#8f5f10" />
      <path d="M21.5 13c3.5-1 6 1.5 9 .7" fill="none" stroke="#ffeeb0" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M6 18A19 19 0 0 1 18 5" fill="none" stroke="#fff6d2" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** Texte frappé autour de la pièce, lettre par lettre. */
function Legende({ texte, r, de, pas }: { texte: string; r: number; de: number; pas: number }) {
  return (
    <g aria-hidden="true" fontSize="13" fontWeight="800" textAnchor="middle" fill="#6e4a0c">
      {[...texte].map((l, i) => (
        <text key={i} transform={`rotate(${de + i * pas}) translate(0 ${-r})`}>
          {l}
        </text>
      ))}
    </g>
  );
}

/** Grande pièce du pile ou face. Face : le globe et le drapeau ; pile : la valeur dans une couronne de laurier. */
export function PieceGravee({ cote, className }: { cote: 'face' | 'pile'; className?: string }) {
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden="true">
      <circle r="98" fill="#d9a53a" stroke="#6e4a0c" strokeWidth="4" />
      <circle r="92" fill="none" stroke="#8f6416" strokeWidth="6" strokeDasharray="2.5 3.28" />
      <circle r="86.5" fill="#f0c04c" stroke="#8f6416" strokeWidth="2.5" />
      <path d="M61-61A86 86 0 0 1-61 61 100 100 0 0 0 61-61z" fill="#d79a2b" />
      <circle r="82" fill="none" stroke="#fff0b8" strokeWidth="1.5" opacity=".8" />
      {cote === 'face' ? (
        <>
          <Legende texte="COLLECT THE COUNTRY" r={67} de={-108} pas={12} />
          <circle r="61" fill="#f8d467" stroke="#8f6416" strokeWidth="2" />
          <path d="M43-43A60 60 0 0 1-43 43 72 72 0 0 0 43-43z" fill="#e0aa38" />
          <g transform="translate(0 14) scale(.36)" stroke="#6e4a0c" fill="none">
            <circle r="100" fill="#e9b53c" strokeWidth="8" />
            <path d={TERRE_GLOBE} fill="#8f5f10" stroke="#fff0b8" strokeWidth="2.5" />
            <path d="M-100 0H100M-86.6-50H86.6M-86.6 50H86.6M0-100V100" strokeWidth="2.5" opacity=".5" />
            <ellipse rx="50" ry="100" strokeWidth="2.5" opacity=".5" />
          </g>
          <path d="M0-20v-34" stroke="#6e4a0c" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M1-54c9-5 16 4 28-1l-5 9.5 5 9.5c-12 5-19-4-28 1z" fill="#8f5f10" stroke="#6e4a0c" strokeWidth="2" strokeLinejoin="round" />
          <path d="M4-50c7-2 12 3 19 1.5" fill="none" stroke="#ffe9a3" strokeWidth="2" strokeLinecap="round" />
          <path d={`${etoile(0, 74, 7)}${etoile(-22, 71, 5)}${etoile(22, 71, 5)}`} fill="#8f5f10" />
        </>
      ) : (
        <>
          <g transform="translate(0 -2)">
            <Laurier r={60} feuilles={13} taille={21} de={12} a={148} couleur="#c08a22" ombre="#8f5f10" />
          </g>
          <path d="M-22-28L4-46H15V30h15v13h-49V30h15v-51l-13 8z" fill="#6e4a0c" transform="translate(2 3)" />
          <path d="M-22-28L4-46H15V30h15v13h-49V30h15v-51l-13 8z" fill="#fbe08a" stroke="#6e4a0c" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M7-44h6.5V31.5h15v10H7z" fill="#d79a2b" />
          <path d={etoile(0, -65, 10)} fill="#8f5f10" />
          <path d={etoile(0, 63, 8)} fill="#8f5f10" />
        </>
      )}
      <path d="M-83-26A87 87 0 0 1-32-81" fill="none" stroke="#fffbe6" strokeWidth="5" strokeLinecap="round" opacity=".85" />
    </svg>
  );
}
