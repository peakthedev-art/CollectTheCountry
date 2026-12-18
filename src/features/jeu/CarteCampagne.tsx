import { useEffect, useRef, useState, type RefObject } from 'react';
import { COUT_ECLAIRS, nomRarete, rareteDe } from '@/entities/pays';
import {
  articleParId,
  MONDES,
  NIVEAUX_PAR_MONDE,
  progressionCampagne,
  recompenseNiveau,
  type Monde,
} from '@/entities/marche';
import type { NiveauSigne } from '@/entities/joueur/store';
import { nombre } from '@/shared/format';
import { adversaireDuNiveau } from './campagne';
import styles from './CarteCampagne.module.css';

/** Position d'un niveau sur le chemin sinueux de son monde, en % de la largeur et en px de hauteur. */
const ESPACE = 92;
const positionDe = (i: number) => ({ x: 50 + 34 * Math.sin(i * 1.15), y: 60 + i * ESPACE });
const HAUTEUR_MONDE = 60 * 2 + (NIVEAUX_PAR_MONDE - 1) * ESPACE;

/** Chemin SVG lissé entre les niveaux (largeur 100, hauteur en px). */
function chemin(): string {
  const points = Array.from({ length: NIVEAUX_PAR_MONDE }, (_, i) => positionDe(i));
  return points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prec = points[i - 1]!;
      const milieu = (prec.y + p.y) / 2;
      return `C ${prec.x} ${milieu}, ${p.x} ${milieu}, ${p.x} ${p.y}`;
    })
    .join(' ');
}
const CHEMIN = chemin();

type Props = {
  niveaux: readonly NiveauSigne[];
  /** Le deck actif est-il valide ? Sinon on ne peut pas lancer de niveau. */
  peutJouer: boolean;
  occupe: boolean;
  onJouer: (niveau: number) => void;
};

/** Carte de la campagne : 5 mondes de 10 niveaux reliés par un chemin, à finir dans l'ordre. */
export function CarteCampagne({ niveaux, peutJouer, occupe, onJouer }: Props) {
  const { finis, prochain } = progressionCampagne(niveaux);
  const [choisi, setChoisi] = useState<number>(prochain ?? 50);
  const actuel = useRef<HTMLButtonElement>(null);
  const carte = useRef<HTMLDivElement>(null);

  // À l'arrivée, la carte (et elle seule, pas la page) défile jusqu'au prochain niveau à jouer.
  useEffect(() => {
    const c = carte.current;
    const b = actuel.current;
    if (!c || !b) return;
    c.scrollTop += b.getBoundingClientRect().top - c.getBoundingClientRect().top - c.clientHeight / 2;
  }, []);

  const etatDe = (n: number): 'fini' | 'ouvert' | 'verrouille' =>
    finis.has(n) ? 'fini' : n === prochain ? 'ouvert' : 'verrouille';

  return (
    <div className={styles.campagne}>
      <div className={styles.carte} ref={carte}>
        {[...MONDES].reverse().map((monde) => (
          <MondeCarte
            key={monde.numero}
            monde={monde}
            etatDe={etatDe}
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
        peutJouer={peutJouer}
        occupe={occupe}
        finis={finis.size}
        onJouer={() => onJouer(choisi)}
      />
    </div>
  );
}

function MondeCarte({
  monde,
  etatDe,
  choisi,
  prochain,
  refActuel,
  onChoisir,
}: {
  monde: Monde;
  etatDe: (n: number) => 'fini' | 'ouvert' | 'verrouille';
  choisi: number;
  prochain: number | null;
  refActuel: RefObject<HTMLButtonElement | null>;
  onChoisir: (n: number) => void;
}) {
  const premier = (monde.numero - 1) * NIVEAUX_PAR_MONDE + 1;
  // Le chemin se lit de bas en haut : niveau 1 en bas de la carte.
  const niveaux = Array.from({ length: NIVEAUX_PAR_MONDE }, (_, i) => premier + i);
  return (
    <section className={styles.monde} data-monde={monde.numero} aria-label={`Monde ${monde.numero} : ${monde.nom}`}>
      <h3 className={styles.nomMonde}>
        Monde {monde.numero} · {monde.nom}
      </h3>
      <div className={styles.terrain} style={{ height: HAUTEUR_MONDE }}>
        <svg
          className={styles.chemin}
          viewBox={`0 0 100 ${HAUTEUR_MONDE}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={CHEMIN} transform={`translate(0 ${HAUTEUR_MONDE}) scale(1 -1)`} />
        </svg>
        <ol className={styles.niveaux}>
          {niveaux.map((n, i) => {
            const { x, y } = positionDe(i);
            const etat = etatDe(n);
            const boss = n % NIVEAUX_PAR_MONDE === 0;
            return (
              <li key={n} style={{ left: `${x}%`, bottom: y }}>
                <button
                  type="button"
                  ref={n === prochain ? refActuel : undefined}
                  className={styles.niveau}
                  data-etat={etat}
                  data-boss={boss || undefined}
                  aria-pressed={choisi === n}
                  aria-label={`Niveau ${n}${boss ? ', boss' : ''} : ${
                    etat === 'fini' ? 'réussi' : etat === 'ouvert' ? 'à jouer' : 'verrouillé'
                  }`}
                  onClick={() => onChoisir(n)}
                >
                  {etat === 'verrouille' ? '🔒' : boss ? '👑' : n}
                  {etat === 'fini' && (
                    <span className={styles.etoile} aria-hidden="true">
                      ★
                    </span>
                  )}
                </button>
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
  peutJouer,
  occupe,
  finis,
  onJouer,
}: {
  niveau: number;
  etat: 'fini' | 'ouvert' | 'verrouille';
  peutJouer: boolean;
  occupe: boolean;
  finis: number;
  onJouer: () => void;
}) {
  const adversaire = adversaireDuNiveau(niveau);
  const recompense = recompenseNiveau(niveau);
  const pack = recompense.pack ? articleParId(recompense.pack) : undefined;
  return (
    <aside className={styles.fiche} aria-live="polite" data-boss={adversaire.boss || undefined}>
      <p className={styles.progression}>
        {finis} / 50 niveaux réussis
      </p>
      <h3>
        Niveau {niveau}
        {adversaire.boss && <span className={styles.badgeBoss}>Boss</span>}
      </h3>
      <p className={styles.sousTitre}>
        Monde {adversaire.monde.numero} · {adversaire.monde.nom} — {adversaire.nom}
      </p>
      <p className={styles.difficulte} aria-label={`Difficulté ${adversaire.etoiles} sur 5`}>
        {'★'.repeat(adversaire.etoiles)}
        <span>{'★'.repeat(5 - adversaire.etoiles)}</span>
        {adversaire.eclairs > 0 && <small> · le bot commence avec +{adversaire.eclairs} ⚡</small>}
      </p>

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
                  {nomRarete(rarete)} · {COUT_ECLAIRS[rarete]} ⚡ · ⚔ {p.pouvoir} · 🛡 {p.defense}
                </small>
              </span>
            </li>
          );
        })}
      </ul>

      <h4>Récompense</h4>
      <p className={styles.recompense} data-fini={etat === 'fini' || undefined}>
        {nombre(recompense.pieces)} pièces{pack ? ` + ${pack.nom}` : ''}
        {etat === 'fini' && <small> · déjà reçue</small>}
      </p>

      {etat === 'verrouille' ? (
        <p className={styles.verrou}>🔒 Réussissez le niveau {niveau - 1} pour débloquer celui-ci.</p>
      ) : !peutJouer ? (
        <p className={styles.verrou}>Votre deck n’est pas prêt : complétez-le pour jouer.</p>
      ) : (
        <button type="button" className={styles.jouer} onClick={onJouer} disabled={occupe}>
          {occupe ? 'Préparation…' : etat === 'fini' ? 'Rejouer' : 'Jouer'}
        </button>
      )}
    </aside>
  );
}
