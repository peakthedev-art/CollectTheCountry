import { etoile } from '@/shared/etoile';
import styles from './RecompenseDuJour.module.css';

const ENCRE = '#26180d';
const trait = { stroke: ENCRE, strokeWidth: 3, strokeLinejoin: 'round' } as const;

/** Pièces du trésor, du fond vers l'avant. */
const PIECES = [
  [38, 60], [58, 52], [78, 48], [100, 51], [122, 60], [48, 68], [68, 62], [90, 60], [112, 68], [30, 74], [56, 76], [80, 73], [103, 76], [130, 74],
] as const;

/** Bande de fer doré rivetée. */
function Ferrure({ x, y, hauteur, rivets }: { x: number; y: number; hauteur: number; rivets: readonly number[] }) {
  return (
    <>
      <rect x={x} y={y} width="14" height={hauteur} fill="#e0a93a" stroke={ENCRE} strokeWidth="2.4" />
      <rect x={x + 9} y={y + 1.2} width="3.8" height={hauteur - 2.4} fill="#a06c18" />
      <path d={`M${x + 3} ${y + 4}V${y + hauteur - 4}`} stroke="#fff0b8" strokeWidth="1.6" strokeLinecap="round" />
      {rivets.map((r) => (
        <circle key={r} cx={x + 7} cy={r} r="2.3" fill="#7c5210" />
      ))}
    </>
  );
}

/**
 * Coffre de la récompense du jour. Ouvert, le couvercle bascule vers l'arrière (il s'écrase, sa doublure de velours
 * apparaît) et le trésor remonte ; les mouvements sont dans RecompenseDuJour.module.css.
 */
export function Coffre({ etat }: { etat: 'repos' | 'secousse' | 'ouvert' }) {
  return (
    <div className={styles.coffre} data-etat={etat} aria-hidden="true">
      <span className={styles.lueur} />
      <svg viewBox="0 0 160 136" className={styles.svg}>
        <ellipse cx="80" cy="129" rx="70" ry="6" fill="#000" opacity=".28" />

        {/* Intérieur du couvercle, visible une fois ouvert */}
        <g className={styles.doublure}>
          <path d="M15 72V34C15 18 28 10 46 10h68c18 0 31 8 31 24v38z" fill="#8a5527" {...trait} />
          <path d="M23 72V36c0-12 10-18 24-18h66c14 0 24 6 24 18v36z" fill="#8c2a28" stroke={ENCRE} strokeWidth="2.2" />
          <path d="M23 44l26-26M23 70l52-52M49 70l52-52M75 70l50-50M101 70l36-36M137 44l-26-26M137 70L85 18M111 70L59 18M85 70L35 20M59 70L23 34" stroke="#b8453f" strokeWidth="1.5" />
          <path d="M15 72V34C15 18 28 10 46 10h68c18 0 31 8 31 24v38" fill="none" stroke="#e0a93a" strokeWidth="2" transform="translate(4 3.7) scale(.95)" />
        </g>

        {/* Trésor */}
        <g className={styles.tresor}>
          <g transform="rotate(-14 42 50)">
            <rect x="26" y="26" width="28" height="42" rx="3.5" fill="#fbf6e6" {...trait} strokeWidth="2.4" />
            <rect x="30" y="30" width="20" height="14" fill="#3f7fae" />
            <path d={etoile(40, 37, 5.5)} fill="#f7d873" />
            <path d="M31 50h13M31 55h17" stroke="#b9a678" strokeWidth="2" />
          </g>
          <g transform="rotate(12 118 48)">
            <path d="M102 58l-3-22 9 8 9-14 9 14 9-8-3 22z" fill="#f2b72f" {...trait} strokeWidth="2.4" />
            <path d="M118 33l8 12.5 6-5-2 16h-12z" fill="#b87a1c" />
            <circle cx="117" cy="30" r="3" fill="#d6492f" stroke={ENCRE} strokeWidth="1.8" />
          </g>
          {PIECES.map(([x, y]) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
              <circle cy="1.5" r="11.5" fill="#7c5210" stroke={ENCRE} strokeWidth="1.8" />
              <circle r="11" fill="#f2b72f" stroke={ENCRE} strokeWidth="1.8" />
              <circle r="7.5" fill="#fbdc6a" stroke="#a8741a" strokeWidth="1.2" />
              <path d={etoile(0, 0.3, 4.8)} fill="#a8741a" />
            </g>
          ))}
          <path d="M66 66l6-6h12l6 6-12 13z" fill="#d6492f" {...trait} strokeWidth="2.2" />
          <path d="M66 66h24L78 79zM72 60l6 6 6-6" fill="none" stroke="#7c1f14" strokeWidth="1.5" />
          <path d="M71 64l3-2.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M108 72l5-5h9l5 5-9.5 10z" fill="#3aa27a" {...trait} strokeWidth="2.2" />
          <path d="M108 72h19" stroke="#17573f" strokeWidth="1.5" />
        </g>

        {/* Caisse */}
        <rect x="14" y="70" width="132" height="56" rx="4" fill="#a8683a" {...trait} />
        <path d="M114 71.5h29a1.5 1.5 0 0 1 1.5 1.5v50a1.5 1.5 0 0 1-1.5 1.5h-29z" fill="#6f3f1d" opacity=".55" />
        <path d="M15 88h130M15 106h130" stroke={ENCRE} strokeWidth="2" />
        <path d="M18 74.5h124M18 91.5h124M18 109.5h124" stroke="#d49a63" strokeWidth="1.6" />
        <path d="M50 80q9-3 16 0M96 81q8 3 15 0M50 98q6 3 12 0t10 1M98 97q8-3 14 1M50 116q10-3 18 1M94 117q9 3 17-1" fill="none" stroke="#6f3f1d" strokeWidth="1.5" strokeLinecap="round" />
        <Ferrure x={28} y={70} hauteur={56} rivets={[79, 98, 117]} />
        <Ferrure x={118} y={70} hauteur={56} rivets={[79, 98, 117]} />
        <g fill="#e0a93a" stroke={ENCRE} strokeWidth="2.2" strokeLinejoin="round">
          <path d="M12.5 112v11a4.5 4.5 0 0 0 4.5 4.5h12c0-8-7-15.5-16.5-15.5zM147.5 112v11a4.5 4.5 0 0 1-4.5 4.5h-12c0-8 7-15.5 16.5-15.5z" />
          <rect x="11" y="67" width="138" height="8" rx="2.5" />
        </g>
        <path d="M14 69.7h130" stroke="#fff0b8" strokeWidth="1.6" strokeLinecap="round" />

        {/* Couvercle fermé */}
        <g className={styles.couvercle}>
          <path d="M12 70V50C12 30 26 20 46 20h68c20 0 34 10 34 30v20z" fill="#b87543" {...trait} />
          <path d="M114 21.5c19 0 32.5 9 32.5 28.5v18.5H112c3-14 4-32 2-47z" fill="#6f3f1d" opacity=".55" />
          <path d="M13 54h134M19 36h122" stroke={ENCRE} strokeWidth="2" />
          <path d="M16 57.5h128M20 39.5h118M44 24h70" stroke="#e0ad78" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M50 46q8-3 16 0M95 47q9 3 17-1M52 62q7 3 14 0M96 63q8-3 14 0M54 30q6-2 11 0" fill="none" stroke="#6f3f1d" strokeWidth="1.5" strokeLinecap="round" />
          <Ferrure x={28} y={23.5} hauteur={46} rivets={[33, 46, 60]} />
          <Ferrure x={118} y={23.5} hauteur={46} rivets={[33, 46, 60]} />
          <rect x="9" y="63" width="142" height="9" rx="2.5" fill="#e0a93a" stroke={ENCRE} strokeWidth="2.4" />
          <path d="M12.5 66h134" stroke="#fff0b8" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M70 16h20v14H70z" fill="#e0a93a" stroke={ENCRE} strokeWidth="2.2" />
          <path d={etoile(80, 23, 5.5)} fill="#7c5210" />
        </g>

        {/* Serrure */}
        <path d="M66 62h28v22c0 9-6 14-14 17-8-3-14-8-14-17z" fill="#f2b72f" {...trait} />
        <path d="M86 63.5h6.5V84c0 8-5 12.5-12 15.3C86 90 88 77 86 63.5z" fill="#a8741a" />
        <path d="M69.5 66v17" stroke="#fff4c9" strokeWidth="2" strokeLinecap="round" />
        <circle cx="80" cy="76" r="5" fill={ENCRE} />
        <path d="M80 77l3.5 12h-7z" fill={ENCRE} />
      </svg>
    </div>
  );
}
