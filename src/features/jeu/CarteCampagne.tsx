import { useEffect, useRef, useState, type RefObject } from 'react';
import { COUT_ECLAIRS, nomRarete, rareteDe, scoresCombat } from '@/entities/pays';
import {
  articleParId,
  ETOILES_MAX,
  etoilesParNiveau,
  MONDES,
  NIVEAUX_CAMPAGNE,
  NIVEAUX_PAR_MONDE,
  piecesNiveau,
  progressionCampagne,
  recompenseNiveau,
  totalEtoiles,
  type Monde,
} from '@/entities/marche';
import type { NiveauSigne } from '@/shared/evenements';
import { nombre } from '@/shared/format';
import { adversaireDuNiveau } from './campagne';
import styles from './CarteCampagne.module.css';

/** Position d'un niveau sur le chemin sinueux de son monde : x en % de la largeur, y en px depuis le bas. */
const ESPACE = 104;
const MARGE = 70;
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
  peutJouer: boolean;
  occupe: boolean;
  onJouer: (niveau: number) => void;
};

type Etat = 'fini' | 'ouvert' | 'verrouille';

/** Carte de la campagne : 5 mondes de 10 niveaux reliés par un chemin, à finir dans l'ordre. */
export function CarteCampagne({ niveaux, peutJouer, occupe, onJouer }: Props) {
  const { finis, prochain } = progressionCampagne(niveaux);
  const etoiles = etoilesParNiveau(niveaux);
  const [choisi, setChoisi] = useState<number>(prochain ?? NIVEAUX_CAMPAGNE);
  const actuel = useRef<HTMLButtonElement>(null);
  const carte = useRef<HTMLDivElement>(null);

  // À l'arrivée, la carte (et elle seule, pas la page) défile jusqu'au prochain niveau à jouer.
  useEffect(() => {
    const c = carte.current;
    const b = actuel.current;
    if (!c || !b) return;
    c.scrollTop += b.getBoundingClientRect().top - c.getBoundingClientRect().top - c.clientHeight / 2;
  }, []);

  const etatDe = (n: number): Etat => (finis.has(n) ? 'fini' : n === prochain ? 'ouvert' : 'verrouille');

  return (
    <div className={styles.campagne}>
      <div className={styles.carte} ref={carte}>
        {[...MONDES].reverse().map((monde) => (
          <MondeCarte
            key={monde.numero}
            monde={monde}
            etatDe={etatDe}
            etoiles={etoiles}
            choisi={choisi}
            prochain={prochain}
            refActuel={actuel}
            onChoisir={setChoisi}
          />
        ))}
      </div>
      <Fiche
        niveau={choisi}
        etat={etatDe(choisi)}
        record={etoiles.get(choisi) ?? 0}
        peutJouer={peutJouer}
        occupe={occupe}
        finis={finis.size}
        total={totalEtoiles(niveaux)}
        onJouer={() => onJouer(choisi)}
      />
    </div>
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
  refActuel,
  onChoisir,
}: {
  monde: Monde;
  etatDe: (n: number) => Etat;
  etoiles: Map<number, number>;
  choisi: number;
  prochain: number | null;
  refActuel: RefObject<HTMLButtonElement | null>;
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
                  ref={n === prochain ? refActuel : undefined}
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

function Fiche({
  niveau,
  etat,
  record,
  peutJouer,
  occupe,
  finis,
  total,
  onJouer,
}: {
  niveau: number;
  etat: Etat;
  record: number;
  peutJouer: boolean;
  occupe: boolean;
  finis: number;
  total: number;
  onJouer: () => void;
}) {
  const adversaire = adversaireDuNiveau(niveau);
  const pack = recompenseNiveau(niveau, 1).pack;
  const article = pack ? articleParId(pack) : undefined;
  return (
    <aside className={styles.fiche} aria-live="polite" data-boss={adversaire.boss || undefined}>
      <p className={styles.progression}>
        {finis} / {NIVEAUX_CAMPAGNE} niveaux · ★ {total} / {NIVEAUX_CAMPAGNE * ETOILES_MAX}
      </p>
      <h3>
        Niveau {niveau}
        {adversaire.boss && <span className={styles.badgeBoss}>Boss</span>}
      </h3>
      <p className={styles.sousTitre}>
        Monde {adversaire.monde.numero} · {adversaire.monde.nom} — {adversaire.nom}
      </p>
      <p className={styles.difficulte} aria-label={`Difficulté ${adversaire.etoiles} sur 5`}>
        {'🔥'.repeat(adversaire.etoiles)}
        <span>{'🔥'.repeat(5 - adversaire.etoiles)}</span>
        {adversaire.eclairs > 0 && <small> · le bot commence avec +{adversaire.eclairs} ⚡</small>}
        {adversaire.etoilesObjets > 0 && <small> · ses objets ont {adversaire.etoilesObjets} ★</small>}
      </p>

      <h4>Votre record</h4>
      <div className={styles.record}>
        <Etoiles nombre={record} className={styles.etoilesFiche} />
        <small>3 ★ sans carte détruite à la fin, 2 ★ avec une seule, 1 ★ sinon.</small>
      </div>

      <h4>Son deck</h4>
      <ul className={styles.deck}>
        {adversaire.deck.map((p) => {
          const rarete = rareteDe(p.pouvoir, p.defense);
          return (
            <li key={p.id} data-rarete={rarete}>
              <img src={`/drapeaux/${p.code}.svg`} alt="" />
              <span>
                <strong>{p.nom}</strong>
                <small>
                  {nomRarete(rarete)} · {COUT_ECLAIRS[rarete]} ⚡ · ⚔ {scoresCombat(p).pouvoir} · 🛡 {scoresCombat(p).defense}
                </small>
              </span>
            </li>
          );
        })}
      </ul>

      <h4>Récompense</h4>
      <ul className={styles.paliers}>
        {Array.from({ length: ETOILES_MAX }, (_, i) => {
          const etoiles = i + 1;
          return (
            <li key={etoiles} data-recu={etoiles <= record || undefined}>
              <span aria-label={`${etoiles} étoile${etoiles > 1 ? 's' : ''}`}>{'★'.repeat(etoiles)}</span>
              {nombre(piecesNiveau(niveau, etoiles))} pièces
              {etoiles > 1 && (
                <small>
                  (ou +{nombre(piecesNiveau(niveau, etoiles) - piecesNiveau(niveau, etoiles - 1))} si vous avez déjà{' '}
                  {etoiles - 1} étoile{etoiles > 2 ? 's' : ''})
                </small>
              )}
            </li>
          );
        })}
      </ul>
      {article && (
        <p className={styles.recompense} data-fini={etat === 'fini' || undefined}>
          + {article.nom} à la première victoire{etat === 'fini' && <small> · déjà reçu</small>}
        </p>
      )}
      <small className={styles.noteRecompense}>
        Chaque étoile n’est payée qu’une fois : rejouer ne rapporte que les étoiles qui manquent.
      </small>

      {etat === 'verrouille' ? (
        <p className={styles.verrou}>🔒 Réussissez le niveau {niveau - 1} pour débloquer celui-ci.</p>
      ) : !peutJouer ? (
        <p className={styles.verrou}>Votre deck n’est pas prêt : complétez-le pour jouer.</p>
      ) : (
        <button type="button" className={styles.jouer} onClick={onJouer} disabled={occupe}>
          {occupe
            ? 'Préparation…'
            : etat !== 'fini'
              ? 'Jouer'
              : record < ETOILES_MAX
                ? 'Rejouer pour plus d’étoiles'
                : 'Rejouer'}
        </button>
      )}
    </aside>
  );
}
