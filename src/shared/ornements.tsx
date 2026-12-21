/** Motifs communs aux logos : lauriers et globe. Aucun dégradé, la lumière vient toujours d'en haut à gauche. */
import { arrondi } from './etoile';
import { TERRE_GLOBE } from './terre';

type PropsLaurier = {
  /** Rayon de la couronne, centrée en 0,0. */
  r: number;
  /** Feuilles par branche, et longueur d'une feuille. */
  feuilles: number;
  taille: number;
  /** Angles de départ et d'arrivée, en degrés depuis le bas. */
  de?: number;
  a?: number;
  couleur?: string;
  ombre?: string;
};

/** Couronne de laurier ouverte en haut : deux branches, des feuilles alternées dont une moitié est à l'ombre. */
export function Laurier({ r, feuilles, taille, de = 8, a = 140, couleur = 'currentColor', ombre }: PropsLaurier) {
  const t = taille;
  const demi = `C${0.36 * t} ${-0.3 * t} ${0.32 * t} ${-0.72 * t} 0 ${-t}`;
  const autre = `C${-0.32 * t} ${-0.72 * t} ${-0.36 * t} ${-0.3 * t} 0 0z`;
  const rad = (d: number) => (d * Math.PI) / 180;
  const branche = (
    <>
      <path
        d={`M${arrondi(r * Math.sin(rad(de - 6)))} ${arrondi(r * Math.cos(rad(de - 6)))}A${r} ${r} 0 0 0 ${arrondi(r * Math.sin(rad(a)))} ${arrondi(r * Math.cos(rad(a)))}`}
        fill="none"
        stroke={ombre ?? couleur}
        strokeWidth={t * 0.11}
        strokeLinecap="round"
      />
      {Array.from({ length: feuilles }, (_, i) => {
        const angle = de + ((a - de) * i) / (feuilles - 1);
        const ouverture = i === feuilles - 1 ? 0 : i % 2 ? 38 : -38;
        return (
          <g
            key={i}
            transform={`translate(${arrondi(r * Math.sin(rad(angle)))} ${arrondi(r * Math.cos(rad(angle)))}) rotate(${arrondi(90 - angle + ouverture)})`}
          >
            <path d={`M0 0${demi}${autre}`} fill={couleur} />
            {ombre && <path d={`M0 0${demi}z`} fill={ombre} />}
          </g>
        );
      })}
    </>
  );
  return (
    <>
      {branche}
      <g transform="scale(-1 1)">{branche}</g>
    </>
  );
}

/** Globe centré en 0,0 : mer, terres, grille et ombre du bord. */
export function PetitGlobe({ r, contour = '#1b2a22' }: { r: number; contour?: string }) {
  return (
    <g transform={`scale(${r / 100})`}>
      <circle r="100" fill="#3b86a8" />
      <path d="M-62-78A100 100 0 0 0-62 78A130 130 0 0 1-62-78z" fill="#6fb3cc" opacity=".7" />
      <path d={TERRE_GLOBE} fill="#7fb069" stroke="#2f6b46" strokeWidth="3" strokeLinejoin="round" />
      <g fill="none" stroke="#f7f2e3" strokeWidth="2" opacity=".42">
        <path d="M-100 0H100M-86.6-50H86.6M-86.6 50H86.6M0-100V100" />
        <ellipse rx="50" ry="100" />
        <ellipse rx="86" ry="100" />
      </g>
      <path d="M30-95.4A100 100 0 0 1-70 71.4A104 104 0 0 0 30-95.4z" fill="#14303f" opacity=".32" />
      <path d="M-74-42A86 86 0 0 1-34-78" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".75" />
      <circle r="100" fill="none" stroke={contour} strokeWidth="9" />
    </g>
  );
}
