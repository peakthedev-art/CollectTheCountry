import { useRef, useState, type RefObject } from 'react';
import { rareteDe, scoresCombat } from '@/entities/pays';
import {
  articleParId,
  ETOILES_MAX,
  etoilesParNiveau,
  mondeDe,
  MONDES,
  NIVEAUX_CAMPAGNE,
  NIVEAUX_PAR_MONDE,
  progressionCampagne,
  recompenseNiveau,
  type Monde,
} from '@/entities/marche';
import type { NiveauSigne } from '@/shared/evenements';
import { nombre } from '@/shared/format';
import { adversaireDuNiveau } from './campagne';
import styles from './CarteCampagne.module.css';

/** Position d'un niveau sur le chemin sinueux de son monde : x en % de la largeur, y en px depuis le bas. */
const ESPACE = 84;
const MARGE = 64;
const xDuChemin = (i: number) => 50 + 32 * Math.sin(i * 1.15);
const positionDe = (i: number) => ({ x: xDuChemin(i), y: MARGE + i * ESPACE });
const HAUTEUR_MONDE = MARGE * 2 + (NIVEAUX_PAR_MONDE - 1) * ESPACE;

/** Chemin SVG lissé entre les niveaux (largeur 100, hauteur en px, origine en haut). */
const CHEMIN = Array.from({ length: NIVEAUX_PAR_MONDE }, (_, i) => positionDe(i))
  .map((p, i, points) => {
    const y = HAUTEUR_MONDE - p.y;
    if (i === 0) return `M ${p.x} ${HAUTEUR_MONDE} L ${p.x} ${y}`;
    const prec = points[i - 1]!;
    const milieu = HAUTEUR_MONDE - (prec.y + p.y) / 2;
    return `C ${prec.x} ${milieu}, ${p.x} ${milieu}, ${p.x} ${y}`;
  })
  .join(' ');

type Theme = { embleme: string; repere: string; decor: readonly string[] };

/** Décor de chaque monde : un emblème, un grand repère près du boss et des éléments semés le long du chemin. */
const THEMES: Record<number, Theme> = {
  1: { embleme: '🌍', repere: '🏜️', decor: ['🌴', '🦁', '🐘', '🦒', '🌵', '🐪', '🌴', '🦓', '🪨', '🦏', '🌾', '🐆', '🌴', '🛖'] },
  2: { embleme: '🌎', repere: '🗽', decor: ['🌵', '🦅', '🌽', '🦙', '🌲', '🐻', '🏈', '🦜', '🌋', '🐊', '🌲', '🎸', '🦬', '🌮'] },
  3: { embleme: '🌏', repere: '🏯', decor: ['🎋', '🐼', '🗻', '🌸', '🐉', '🍵', '🐅', '🏮', '🎋', '🐒', '🌾', '🛕', '🌸', '🐘'] },
  4: { embleme: '🏝️', repere: '🌋', decor: ['🌊', '🐨', '🦘', '🐠', '🏄', '🐚', '🌺', '🐢', '🌊', '🦈', '🌴', '🐙', '🌊', '🦩'] },
  5: { embleme: '🏰', repere: '🏰', decor: ['🌲', '🐑', '⛰️', '🍇', '🗼', '🧀', '🌷', '🐄', '🌲', '⛪', '🥨', '🦌', '🌻', '🏛️'] },
};

/** Éléments de décor placés de l'autre côté du chemin, à des hauteurs régulières. */
function decorDe(monde: number): { emoji: string; x: number; y: number; taille: number }[] {
  const { decor } = THEMES[monde]!;
  return decor.map((emoji, k) => {
    const y = 30 + (k * (HAUTEUR_MONDE - 60)) / (decor.length - 1);
    const xChemin = xDuChemin((y - MARGE) / ESPACE);
    // Petit décalage fixe pour que le décor ne soit pas aligné.
    const jitter = ((k * 37 + monde * 11) % 13) - 6;
    const x = xChemin > 50 ? 10 + ((k * 7) % 14) + jitter : 76 + ((k * 5) % 14) + jitter;
    return { emoji, x, y, taille: 1.4 + ((k * 3 + monde) % 4) * 0.3 };
  });
}

type Props = {
  niveaux: readonly NiveauSigne[];
  /** Le deck actif est-il valide ? Sinon on ne peut pas lancer de niveau. */
  /** Cartes par deck, pour le joueur comme pour l'adversaire. */
  cartes: number;
  peutJouer: boolean;
  occupe: boolean;
  onJouer: (niveau: number) => void;
};

type Etat = 'fini' | 'ouvert' | 'verrouille';

/**
 * Carte de la campagne : un monde de 10 niveaux à la fois, reliés par un chemin, à finir dans l'ordre. La carte n'a pas
 * son propre défilement : c'est la page qui défile.
 */
export function CarteCampagne({ niveaux, cartes, peutJouer, occupe, onJouer }: Props) {
  const { finis, prochain } = progressionCampagne(niveaux);
  const etoiles = etoilesParNiveau(niveaux);
  const [choisi, setChoisi] = useState<number>(prochain ?? NIVEAUX_CAMPAGNE);
  const fiche = useRef<HTMLElement>(null);
  const monde = mondeDe(choisi);

  const etatDe = (n: number): Etat => (finis.has(n) ? 'fini' : n === prochain ? 'ouvert' : 'verrouille');

  /** Autre monde : son niveau à jouer, sinon son premier. */
  function voirMonde({ numero }: Monde) {
    setChoisi(prochain !== null && mondeDe(prochain).numero === numero ? prochain : (numero - 1) * NIVEAUX_PAR_MONDE + 1);
  }

  function choisir(n: number) {
    setChoisi(n);
    // Sur téléphone, la fiche est au-dessus de la carte : elle revient à l'écran si elle en était sortie.
    fiche.current?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <>
      <div className={styles.mondes} role="group" aria-label="Monde affiché">
        {MONDES.map((m) => (
          <button key={m.numero} type="button" aria-pressed={m.numero === monde.numero} onClick={() => voirMonde(m)}>
            <span aria-hidden="true">{THEMES[m.numero]!.embleme}</span> {m.nom}
          </button>
        ))}
      </div>
      <div className={styles.campagne}>
        <Fiche
          refFiche={fiche}
          niveau={choisi}
          etat={etatDe(choisi)}
          record={etoiles.get(choisi) ?? 0}
          cartes={cartes}
          peutJouer={peutJouer}
          occupe={occupe}
          onJouer={() => onJouer(choisi)}
        />
        <div className={styles.carte}>
          <MondeCarte key={monde.numero} monde={monde} etatDe={etatDe} etoiles={etoiles} choisi={choisi} prochain={prochain} onChoisir={choisir} />
        </div>
      </div>
    </>
  );
}

function Etoiles({ nombre: n, className }: { nombre: number; className?: string }) {
  return (
    <span className={className} role="img" aria-label={`${n} étoile${n > 1 ? 's' : ''} sur ${ETOILES_MAX}`}>
      {Array.from({ length: ETOILES_MAX }, (_, i) => (
        <span key={i} data-gagnee={i < n || undefined}>
          ★
        </span>
      ))}
    </span>
  );
}

function MondeCarte({
  monde,
  etatDe,
  etoiles,
  choisi,
  prochain,
  onChoisir,
}: {
  monde: Monde;
  etatDe: (n: number) => Etat;
  etoiles: Map<number, number>;
  choisi: number;
  prochain: number | null;
  onChoisir: (n: number) => void;
}) {
  const theme = THEMES[monde.numero]!;
  const premier = (monde.numero - 1) * NIVEAUX_PAR_MONDE + 1;
  const niveaux = Array.from({ length: NIVEAUX_PAR_MONDE }, (_, i) => premier + i);
  const etoilesMonde = niveaux.reduce((s, n) => s + (etoiles.get(n) ?? 0), 0);
  const ouvert = etatDe(premier) !== 'verrouille';
  return (
    <section
      className={styles.monde}
      data-monde={monde.numero}
      data-verrouille={!ouvert || undefined}
      aria-label={`Monde ${monde.numero} : ${monde.nom}`}
    >
      <h3 className={styles.nomMonde}>
        <span aria-hidden="true">{theme.embleme}</span> Monde {monde.numero} · {monde.nom}
        <span className={styles.etoilesMonde}>
          ★ {etoilesMonde} / {NIVEAUX_PAR_MONDE * ETOILES_MAX}
        </span>
      </h3>
      <div className={styles.terrain} style={{ height: HAUTEUR_MONDE }}>
        <span className={styles.nuage} style={{ top: '12%', animationDuration: '38s' }} aria-hidden="true" />
        <span
          className={styles.nuage}
          style={{ top: '58%', animationDuration: '52s', animationDelay: '-20s' }}
          aria-hidden="true"
        />
        <span className={styles.repere} aria-hidden="true">
          {theme.repere}
        </span>
        {decorDe(monde.numero).map((d, k) => (
          <span
            key={k}
            className={styles.decor}
            style={{ left: `${d.x}%`, bottom: d.y, fontSize: `${d.taille}rem` }}
            aria-hidden="true"
          >
            {d.emoji}
          </span>
        ))}
        <svg className={styles.chemin} viewBox={`0 0 100 ${HAUTEUR_MONDE}`} preserveAspectRatio="none" aria-hidden="true">
          <path className={styles.bord} d={CHEMIN} />
          <path className={styles.route} d={CHEMIN} />
          <path className={styles.pointilles} d={CHEMIN} />
        </svg>
        <span className={styles.panneau} aria-hidden="true">
          🪧 Monde {monde.numero}
        </span>
        <ol className={styles.niveaux}>
          {niveaux.map((n, i) => {
            const { x, y } = positionDe(i);
            const etat = etatDe(n);
            const boss = n % NIVEAUX_PAR_MONDE === 0;
            const e = etoiles.get(n) ?? 0;
            return (
              <li key={n} style={{ left: `${x}%`, bottom: y }}>
                <span className={styles.socle} aria-hidden="true" />
                <button
                  type="button"
                  className={styles.niveau}
                  data-etat={etat}
                  data-boss={boss || undefined}
                  aria-pressed={choisi === n}
                  aria-label={`Niveau ${n}${boss ? ', boss' : ''} : ${
                    etat === 'fini' ? `réussi, ${e} étoile${e > 1 ? 's' : ''}` : etat === 'ouvert' ? 'à jouer' : 'verrouillé'
                  }`}
                  onClick={() => onChoisir(n)}
                >
                  {n}
                  {(etat === 'verrouille' || boss) && (
                    <span className={styles.badgeNiveau} aria-hidden="true">
                      {etat === 'verrouille' ? '🔒' : '👑'}
                    </span>
                  )}
                </button>
                {etat === 'fini' && <Etoiles nombre={e} className={styles.etoilesNiveau} />}
                {n === prochain && (
                  <span className={styles.pion} aria-hidden="true">
                    🚩
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/** Niveau choisi : l'essentiel et le bouton pour jouer ; le reste se déplie. */
function Fiche({
  refFiche,
  niveau,
  etat,
  record,
  cartes,
  peutJouer,
  occupe,
  onJouer,
}: {
  refFiche: RefObject<HTMLElement | null>;
  niveau: number;
  etat: Etat;
  record: number;
  /** Cartes par deck, pour le joueur comme pour l'adversaire. */
  cartes: number;
  peutJouer: boolean;
  occupe: boolean;
  onJouer: () => void;
}) {
  const adversaire = adversaireDuNiveau(niveau, cartes);
  const reste = recompenseNiveau(niveau, ETOILES_MAX, record);
  const article = reste.pack ? articleParId(reste.pack) : undefined;
  return (
    <aside ref={refFiche} className={styles.fiche} aria-live="polite" data-boss={adversaire.boss || undefined}>
      <h3>
        Niveau {niveau}
        {adversaire.boss && <span className={styles.badgeBoss}>Boss</span>}
        <Etoiles nombre={record} className={styles.etoilesFiche} />
      </h3>
      <p className={styles.difficulte} role="img" aria-label={`Difficulté ${adversaire.etoiles} sur 5`}>
        {'🔥'.repeat(adversaire.etoiles)}
        <span>{'🔥'.repeat(5 - adversaire.etoiles)}</span>
      </p>
      <p className={styles.recompense}>
        {reste.pieces > 0 ? `À gagner : ${nombre(reste.pieces)} pièces${article ? ` + ${article.nom}` : ''}` : 'Tout est gagné ✓'}
      </p>

      {etat === 'verrouille' ? (
        <p className={styles.verrou}>🔒 Réussissez d’abord le niveau {niveau - 1}.</p>
      ) : !peutJouer ? (
        <p className={styles.verrou}>Votre deck n’est pas prêt : complétez-le plus bas.</p>
      ) : (
        <button type="button" className={styles.jouer} onClick={onJouer} disabled={occupe}>
          {occupe ? 'Préparation…' : etat === 'fini' ? 'Rejouer' : 'Jouer'}
        </button>
      )}

      <details className={styles.details}>
        <summary>Voir l’adversaire et les étoiles</summary>
        <ul className={styles.deck}>
          {adversaire.deck.map((p) => (
            <li key={p.id} data-rarete={rareteDe(p.pouvoir, p.defense)}>
              <img src={`/drapeaux/${p.code}.svg`} alt="" />
              <strong>{p.nom}</strong>
              <small>
                ⚔ {scoresCombat(p).pouvoir} · 🛡 {scoresCombat(p).defense}
              </small>
            </li>
          ))}
        </ul>
        <p>
          {adversaire.objetsMax === 0
            ? 'Il n’a aucun objet.'
            : `Il emporte autant d’objets que vous${adversaire.objetsMax === 1 ? ', 1 au plus' : ''}${adversaire.etoilesObjets > 0 ? `, à ${adversaire.etoilesObjets} ★` : ', sans étoile'}.`}
        </p>
        <p>3 ★ sans carte détruite, 2 ★ avec une seule, 1 ★ sinon. Chaque étoile n’est payée qu’une fois.</p>
      </details>
    </aside>
  );
}
