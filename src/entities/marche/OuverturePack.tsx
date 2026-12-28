import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CarteJeu, nomRarete, rareteCarte, type Carte, type Categorie, type RareteMutation } from '@/entities/pays';
import type { GenrePack, RareteImposee } from './catalogue';
import { CarteAgrandie } from '@/entities/joueur/CarteAgrandie';
import { possessions } from '@/entities/joueur/collection';
import { etoilesDe, etoilesObjets } from '@/entities/joueur/etoiles';
import { obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { sonCarte, sonMutation, sonOuverture, type SonCarte } from '@/shared/sons';
import { Embleme } from '@/shared/Logo';
import { pluriel } from '@/shared/format';
import { Pack } from './Pack';
import { RecyclerDoublons } from './RecyclerDoublons';
import styles from './OuverturePack.module.css';

/**
 * `ouverture` : identifiant du pack ouvert, pour recycler ses doublons.
 * `exemplaires` : combien le joueur en a, celui-ci compris (les suivants du même pack comptent à leur tour).
 */
export type CarteTiree = { pays: Carte; nouvelle: boolean; ouverture: string; exemplaires: number };

type Props = {
  /** null tant que le serveur n'a pas répondu. */
  cartes: CarteTiree[] | null;
  /** Rareté du pack s'il a muté (connue avec les cartes). */
  mutation: RareteMutation | null;
  /** Nombre de cartes du pack (3, 5 ou 10), connu avant le tirage. */
  nombreCartes?: number;
  /** Pack acheté déjà muté (Rare, Epic…) : sa couleur dès le départ, sans animation de mutation. */
  rarete?: RareteImposee | null;
  /** Pack continent : son propre habillage. */
  continent?: boolean;
  /** Pack évènement : des pièces de ce puzzle. */
  puzzle?: string;
  /** Pack d'objets. */
  genre?: GenrePack;
  /** Décoration du pack. */
  skin?: string;
  onFermer: () => void;
  /** Absent s'il ne reste aucun pack. */
  onSuivant?: () => void;
};

const DUREE_MUTATION = 1300;

/** Raretés qui ont leur grande révélation (retournement lent, lumière, flash), de la plus forte à la moins forte. */
const REVELATIONS = ['ultime', 'mythique', 'legendaire'] as const;
type Revelation = (typeof REVELATIONS)[number];

/** La plus belle révélation parmi ces cartes (null : aucune carte Légendaire ou mieux). */
function meilleureRevelation(cartes: readonly CarteTiree[]): Revelation | null {
  const raretes = new Set<string>(cartes.map((c) => rareteCarte(c.pays)));
  return REVELATIONS.find((r) => raretes.has(r)) ?? null;
}
/** Durée du retournement d'une carte, en ms (voir --duree dans le CSS). */
const DUREES: Partial<Record<string, number>> = { legendaire: 2200, mythique: 3000, ultime: 4000 };
const DUREE_RETOURNEMENT = 650;

/** Heure à laquelle ces cartes, retournées maintenant, seront toutes visibles. */
function finDe(tirees: readonly CarteTiree[], reduit: boolean): number {
  const duree = reduit ? 250 : Math.max(...tirees.map((c) => DUREES[rareteCarte(c.pays)] ?? DUREE_RETOURNEMENT));
  return Date.now() + duree;
}

/** Types de cartes, du son le plus discret au plus fort. */
const ORDRE_SONS: readonly SonCarte[] = ['commun', 'rare', 'objet', 'epic', 'continent', 'legendaire', 'mythique', 'ultime'];

/** Une pièce de puzzle sonne comme un objet, une carte spéciale comme une Ultime. */
const SONS: Record<Categorie, SonCarte> = {
  commun: 'commun',
  rare: 'rare',
  epic: 'epic',
  legendaire: 'legendaire',
  mythique: 'mythique',
  ultime: 'ultime',
  continent: 'continent',
  objet: 'objet',
  piece: 'objet',
  speciale: 'ultime',
};

/** Son des cartes retournées : celui de la plus belle, une seule fois. */
function sonner(cartes: readonly CarteTiree[]): void {
  if (!obtenirDonnees().sons) return;
  const types = new Set(cartes.map((c) => SONS[rareteCarte(c.pays)]));
  const meilleur = ORDRE_SONS.findLast((t) => types.has(t));
  if (meilleur) sonCarte(meilleur);
}

/** Chaque carte dit combien le joueur en a, celle-ci comprise : « Nouvelle ! ×1 », « Doublon ×3 ». */
const badgeDe = (c: CarteTiree): string => `${c.nouvelle ? 'Nouvelle !' : 'Doublon'} ×${c.exemplaires}`;

/** Instant du flash, où le pack prend sa nouvelle couleur. */
const INSTANT_COULEUR = 700;

/**
 * Fenêtre d'ouverture : attente du tirage, mutation éventuelle (le pack tremble, flash, nouvelle
 * couleur), déchirure, cartes face cachée retournées une par une, récapitulatif.
 * Toucher une carte retournée montre ses scores, et de quoi l'améliorer si c'est possible.
 * Un clic sur le pack passe l'étape en cours.
 */
export function OuverturePack({
  cartes,
  mutation,
  nombreCartes = 3,
  rarete = null,
  continent = false,
  puzzle,
  genre,
  skin,
  onFermer,
  onSuivant,
}: Props) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const { ouvertures, recyclages, ameliorations } = useJoueur();
  const etoiles = etoilesObjets(ameliorations);
  /** Carte gagnée dont on regarde le détail. */
  const [agrandie, setAgrandie] = useState<Carte | null>(null);
  const [couleurMutee, setCouleurMutee] = useState(false);
  const [mutationFinie, setMutationFinie] = useState(false);
  const [dechirureFinie, setDechirureFinie] = useState(false);
  const [retournees, setRetournees] = useState<boolean[]>([]);
  /** Flash plein écran au moment où une grande carte se révèle (la clé le rejoue à chaque carte). */
  const [flash, setFlash] = useState<{ rarete: Revelation; id: number } | null>(null);
  const noterFlash = (tirees: readonly CarteTiree[]) => {
    const rarete = meilleureRevelation(tirees);
    if (rarete) setFlash((f) => ({ rarete, id: (f?.id ?? 0) + 1 }));
  };
  /** Heure de fin du dernier retournement en cours : rien ne résume le pack avant (pas de surprise gâchée). */
  const finRetournement = useRef(0);
  const [bilanVisible, setBilanVisible] = useState(false);
  const noterRetournement = (tirees: readonly CarteTiree[]) => {
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    finRetournement.current = Math.max(finRetournement.current, finDe(tirees, reduit));
  };
  const boutonsDos = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  const etape: 'attente' | 'mutation' | 'dechirure' | 'cartes' =
    cartes === null ? 'attente' : mutation && !mutationFinie ? 'mutation' : dechirureFinie ? 'cartes' : 'dechirure';
  const enCartes = etape === 'cartes' && cartes !== null;

  // Mutation : la couleur change au flash, puis le pack se déchire.
  useEffect(() => {
    if (etape !== 'mutation') return;
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const couleur = window.setTimeout(() => setCouleurMutee(true), reduit ? 150 : INSTANT_COULEUR);
    const fin = window.setTimeout(() => setMutationFinie(true), reduit ? 500 : DUREE_MUTATION);
    return () => {
      window.clearTimeout(couleur);
      window.clearTimeout(fin);
    };
  }, [etape]);

  // Un son par étape : mutation (selon sa rareté), puis pack déchiré.
  useEffect(() => {
    if (!obtenirDonnees().sons) return;
    if (etape === 'mutation' && mutation) sonMutation(mutation, INSTANT_COULEUR / 1000);
    if (etape === 'dechirure') sonOuverture();
  }, [etape, mutation]);

  function passerEtape() {
    if (etape === 'mutation') {
      setCouleurMutee(true);
      setMutationFinie(true);
    } else if (etape === 'dechirure') {
      setDechirureFinie(true);
    }
  }
  const toutesRetournees = enCartes && cartes.every((_, i) => retournees[i] === true);

  // Le bilan attend que la dernière carte ait fini de se retourner.
  useEffect(() => {
    if (!toutesRetournees) return;
    const minuteur = window.setTimeout(() => setBilanVisible(true), Math.max(0, finRetournement.current - Date.now()));
    return () => {
      window.clearTimeout(minuteur);
    };
  }, [toutesRetournees]);

  useEffect(() => {
    if (enCartes) boutonsDos.current[0]?.focus();
  }, [enCartes]);

  function retourner(i: number) {
    const total = cartes?.length ?? 0;
    const carte = cartes?.[i];
    if (carte) {
      noterRetournement([carte]);
      noterFlash([carte]);
      sonner([carte]);
    }
    setRetournees((r) => Array.from({ length: total }, (_, j) => r[j] === true || j === i));
    const suivante = Array.from({ length: total }, (_, j) => j).find((j) => j !== i && retournees[j] !== true) ?? -1;
    if (suivante >= 0) boutonsDos.current[suivante]?.focus();
  }

  const nouvelles = cartes?.filter((c) => c.nouvelle).length ?? 0;

  return (
    <dialog
      ref={dialogue}
      className={styles.dialogue}
      data-cartes={enCartes ? cartes.length : undefined}
      aria-labelledby="titre-ouverture"
      onCancel={(e) => {
        // Échap ne ferme qu'une fois toutes les cartes retournées : aucune carte gagnée sans être vue.
        e.preventDefault();
        if (cartes !== null && bilanVisible) onFermer();
      }}
      onClose={() => {
        // Au second Échap (ou retour Android), le navigateur ferme de force : la fenêtre revient tant qu'il reste des cartes à voir.
        const d = dialogue.current;
        if (!d || d.open) return;
        if (cartes !== null && bilanVisible) onFermer();
        else d.showModal();
      }}
    >
      <h2 id="titre-ouverture" className={styles.titre}>
        {etape === 'attente' || (etape === 'dechirure' && !mutation)
          ? 'Ouverture du pack…'
          : !enCartes
            ? couleurMutee
              ? 'Pack muté !'
              : 'Le pack réagit…'
            : bilanVisible
              ? 'Votre pack'
              : puzzle
                ? 'Retournez vos pièces'
                : 'Retournez vos cartes'}
      </h2>

      {mutation && couleurMutee && (
        <p className={styles.mutation} data-rarete={mutation} role="status">
          Pack {nomRarete(mutation)}
        </p>
      )}

      {!enCartes && (
        // Un clic passe l'étape ; les cartes ne s'affichent qu'une fois enregistrées.
        <button type="button" className={styles.zonePack} onClick={passerEtape}>
          <span className={styles.pack} data-attente={etape === 'attente'}>
            <Pack
              dechire={etape === 'dechirure'}
              onAnimationFinie={() => setDechirureFinie(true)}
              mutation={couleurMutee ? mutation : rarete}
              mute={etape === 'mutation'}
              skin={skin}
              cartes={nombreCartes}
              continent={continent}
              puzzle={puzzle}
              genre={genre}
            />
          </span>
          <span className={styles.attente} aria-live="polite">
            {etape === 'attente' ? 'Tirage en cours…' : <span className="visuellement-cache">Passer l’animation</span>}
          </span>
        </button>
      )}

      {flash && <span key={flash.id} className={styles.flash} data-rarete={flash.rarete} aria-hidden="true" />}

      {enCartes && (
        <>
          <div className={styles.scene}>
            <ul className={styles.cartes} data-nombre={cartes.length}>
              {cartes.map((c, i) => {
                const retournee = retournees[i] ?? false;
                return (
                  <li
                    key={i}
                    className={styles.emplacement}
                    data-retournee={retournee}
                    data-rarete={rareteCarte(c.pays)}
                    style={{ '--rang': i } as CSSProperties}
                  >
                    <span className={styles.eclat} aria-hidden="true" />
                    <span className={styles.rayons} aria-hidden="true" />
                    <span className={styles.onde} aria-hidden="true" />
                    <span className={styles.etincelles} aria-hidden="true" />
                    <div className={styles.pivot}>
                      <button
                        type="button"
                        ref={(el) => {
                          boutonsDos.current[i] = el;
                        }}
                        className={styles.dos}
                        onClick={() => retourner(i)}
                        disabled={retournee}
                        aria-hidden={retournee}
                        tabIndex={retournee ? -1 : 0}
                      >
                        <Embleme className={styles.embleme} />
                        <span className="visuellement-cache">Retourner la carte {i + 1}</span>
                      </button>
                      <div className={styles.face} aria-hidden={!retournee}>
                        <CarteJeu
                          carte={c.pays}
                          etoiles={etoilesDe(etoiles, c.pays.id)}
                          badge={badgeDe(c)}
                          onSelection={
                            retournee
                              ? () => {
                                  // Pas avant la fin des retournements : aucune surprise gâchée.
                                  if (Date.now() >= finRetournement.current) setAgrandie(c.pays);
                                }
                              : undefined
                          }
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={styles.actions}>
            {!toutesRetournees ? (
              <button
                type="button"
                className={styles.secondaire}
                onClick={() => {
                  const restantes = (cartes ?? []).filter((_, i) => retournees[i] !== true);
                  noterRetournement(restantes);
                  noterFlash(restantes);
                  sonner(restantes);
                  setRetournees((cartes ?? []).map(() => true));
                }}
              >
                Tout retourner
              </button>
            ) : bilanVisible ? (
              <>
                <p className={styles.astuce}>Touchez une carte pour voir ses détails{puzzle ? '' : ' et ses étoiles'}.</p>
                <p className={styles.bilan} role="status">
                  {nouvelles > 0
                    ? puzzle
                      ? pluriel(nouvelles, 'nouvelle pièce', 'nouvelles pièces')
                      : pluriel(nouvelles, 'nouvelle carte', 'nouvelles cartes')
                    : `Aucune nouvelle ${puzzle ? 'pièce' : 'carte'}`}
                  {cartes.length - nouvelles > 0 && `, ${pluriel(cartes.length - nouvelles, 'doublon')}`}
                </p>
                {nouvelles < cartes.length && <RecyclerDoublons ouverture={cartes[0]!.ouverture} />}
                {onSuivant && (
                  <button type="button" className={styles.principal} onClick={onSuivant}>
                    Ouvrir le pack suivant
                  </button>
                )}
                <button type="button" className={onSuivant ? styles.secondaire : styles.principal} onClick={onFermer}>
                  Fermer
                </button>
              </>
            ) : null}
          </div>
        </>
      )}
      {agrandie && (
        <CarteAgrandie
          carte={agrandie}
          info={possessions(ouvertures, recyclages, ameliorations).get(agrandie.id)}
          onFermer={() => setAgrandie(null)}
        />
      )}
    </dialog>
  );
}
