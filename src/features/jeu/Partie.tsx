import { useEffect, useRef, useState } from 'react';
import { carteParId, type Pays, type RareteMutation } from '@/entities/pays';
import { articleParId, PACK_VICTOIRE, PIECES_PAR_SURVIVANTE, SKIN_DEFAUT } from '@/entities/marche';
import { Piece } from '@/shared/Piece';
import { nombre } from '@/shared/format';
import { COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';
import { OuverturePack, type CarteTiree } from '@/entities/marche/OuverturePack';
import { demanderVictoire, ErreurJeu, type JetonPartie } from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { enregistrerVictoire, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { deckBot, prochaineAction } from './bot';
import { CarteCombat, DosCarte } from './CarteCombat';
import {
  attaquer,
  ciblesPossibles,
  commencer,
  COUT_ATTAQUE,
  COUT_REVIVRE,
  COUT_SOIN,
  creerPartie,
  DEFENSEURS_MAX,
  DUREE_TOUR,
  finirTour,
  peutAttaquer,
  peutPoser,
  peutRevivre,
  peutSoigner,
  placable,
  poser,
  revivre,
  soigner,
  surPlateau,
  survivantes,
  type Camp,
  type CarteEnJeu,
  type Partie as EtatPartie,
} from './moteur';
import styles from './Partie.module.css';

const DELAI_BOT = 850;

/** Action choisie avec les boutons, puis la ou les cartes concernées. */
type Mode =
  | { action: 'attaquer'; attaquant: string | null }
  | { action: 'poser'; carte: string | null }
  | { action: 'soigner' }
  | { action: 'revivre' }
  | null;

/** Minuteur d'un tour (remonté à chaque tour via `key`) : à 0, `onFin` passe la main. */
function Chrono({ onFin }: { onFin: () => void }) {
  const [limite] = useState(() => Date.now() + DUREE_TOUR);
  const [restant, setRestant] = useState(DUREE_TOUR);
  const fin = useRef(onFin);
  useEffect(() => {
    fin.current = onFin;
  });
  useEffect(() => {
    const minuteur = window.setInterval(() => {
      const r = limite - Date.now();
      setRestant(Math.max(0, r));
      if (r <= 0) {
        window.clearInterval(minuteur);
        fin.current();
      }
    }, 250);
    return () => {
      window.clearInterval(minuteur);
    };
  }, [limite]);
  const secondes = Math.ceil(restant / 1000);
  return (
    <span className={styles.chrono} data-urgent={secondes <= 10} aria-label={`${secondes} secondes restantes`}>
      {secondes} s
    </span>
  );
}

/** Une partie contre le bot : placement gratuit, tirage au sort, puis tours jusqu'à la victoire ou la défaite. */
export function Partie({
  deck,
  jeton,
  onQuitter,
}: {
  deck: readonly Pays[];
  /** Jeton signé du début de partie : sans lui, pas de pack à la victoire. */
  jeton: JetonPartie | null;
  onQuitter: () => void;
}) {
  const [partie, setPartie] = useState<EtatPartie>(() => creerPartie(deck, deckBot(deck.length)));
  const [mode, setMode] = useState<Mode>(null);
  /** Placement gratuit avant le premier tour : défenseur et attaquant choisis dans la main. */
  const [placement, setPlacement] = useState<{ defenseur: string | null; attaquant: string | null }>({
    defenseur: null,
    attaquant: null,
  });
  /** Carte de la main choisie pendant le placement. */
  const [aPlacer, setAPlacer] = useState<string | null>(null);
  const enPlacement = partie.phase === 'placement';
  const enCours = partie.phase === 'jeu' && partie.vainqueur === null;
  const tourJoueur = partie.tour === 'joueur' && enCours;
  const vrai = partie.cotes.joueur;
  const bot = partie.cotes.bot;

  // Pendant le placement, les cartes choisies apparaissent déjà à leur place.
  const moi = enPlacement
    ? {
        ...vrai,
        defenseurs: vrai.main.filter((c) => c.uid === placement.defenseur),
        attaquants: vrai.main.filter((c) => c.uid === placement.attaquant),
        main: vrai.main.filter((c) => c.uid !== placement.defenseur && c.uid !== placement.attaquant),
      }
    : vrai;

  const numero = partie.numeroTour;
  function tempsEcoule() {
    setMode(null);
    setPartie((p) => (p.numeroTour === numero ? finirTour(p) : p));
  }

  // Le bot joue un coup toutes les ~0,85 s, pour qu'on voie chaque action.
  useEffect(() => {
    if (partie.tour !== 'bot' || partie.vainqueur !== null || partie.phase !== 'jeu') return;
    const minuteur = window.setTimeout(() => {
      setPartie((p) => {
        const action = prochaineAction(p);
        switch (action.type) {
          case 'poser':
            return poser(p, 'bot', action.uid, action.role);
          case 'attaquer':
            return attaquer(p, 'bot', action.attaquant, action.cible);
          case 'soigner':
            return soigner(p, 'bot', action.uid);
          case 'revivre':
            return revivre(p, 'bot', action.uid);
          default:
            return finirTour(p);
        }
      });
    }, DELAI_BOT);
    return () => {
      window.clearTimeout(minuteur);
    };
  }, [partie]);

  // Ce que chaque bouton d'action permet en ce moment.
  const possible = {
    attaquer: moi.attaquants.some((c) => peutAttaquer(partie, 'joueur', c.uid)),
    poser: moi.main.some((c) => peutPoser(partie, 'joueur', c.uid, 'attaquant')),
    soigner: surPlateau(moi).some((c) => peutSoigner(partie, 'joueur', c.uid)),
    revivre: moi.cimetiere.some((c) => peutRevivre(partie, 'joueur', c.uid)),
  };

  const attaquantChoisi = mode?.action === 'attaquer' ? mode.attaquant : null;
  const carteAPoser = mode?.action === 'poser' ? moi.main.find((c) => c.uid === mode.carte) : undefined;
  const cibles = attaquantChoisi ? new Set(ciblesPossibles(partie, 'joueur').map((c) => c.uid)) : new Set<string>();

  function effetSur(uid: string) {
    const coup = partie.dernierCoup;
    if (!coup) return null;
    if (coup.cible === uid) return { id: coup.id, type: coup.type, valeur: coup.valeur };
    if (coup.riposte?.cible === uid) return { id: coup.id, type: 'attaque' as const, valeur: coup.riposte.valeur };
    return null;
  }

  function jouer(suite: EtatPartie) {
    setPartie(suite);
    setMode(null);
  }

  /** Clic sur une de mes cartes, selon l'action en cours. */
  function clicMaCarte(c: CarteEnJeu, zone: 'main' | 'defenseur' | 'attaquant' | 'cimetiere'): (() => void) | undefined {
    if (enPlacement) {
      if (zone === 'main') return placable(c) ? () => setAPlacer(aPlacer === c.uid ? null : c.uid) : undefined;
      if (zone === 'defenseur' || zone === 'attaquant') return () => setPlacement((p) => ({ ...p, [zone]: null }));
      return undefined;
    }
    if (!tourJoueur || !mode) return undefined;
    if (mode.action === 'attaquer' && zone === 'attaquant' && peutAttaquer(partie, 'joueur', c.uid)) {
      return () => setMode({ action: 'attaquer', attaquant: c.uid });
    }
    if (mode.action === 'poser' && zone === 'main' && peutPoser(partie, 'joueur', c.uid, 'attaquant')) {
      return () => setMode({ action: 'poser', carte: c.uid });
    }
    if (mode.action === 'soigner' && (zone === 'defenseur' || zone === 'attaquant') && peutSoigner(partie, 'joueur', c.uid)) {
      return () => jouer(soigner(partie, 'joueur', c.uid));
    }
    if (mode.action === 'revivre' && zone === 'cimetiere' && peutRevivre(partie, 'joueur', c.uid)) {
      return () => jouer(revivre(partie, 'joueur', c.uid));
    }
    return undefined;
  }

  function maCarte(c: CarteEnJeu, zone: 'main' | 'defenseur' | 'attaquant' | 'cimetiere') {
    const clic = clicMaCarte(c, zone);
    const choisie = c.uid === attaquantChoisi || c.uid === carteAPoser?.uid || (enPlacement && c.uid === aPlacer);
    return (
      <CarteCombat
        key={c.uid}
        carte={c}
        cout={zone === 'main'}
        detruite={zone === 'cimetiere'}
        effet={effetSur(c.uid)}
        selectionnee={choisie}
        choisissable={clic !== undefined && !choisie && !(enPlacement && zone !== 'main')}
        onClick={clic}
        libelle={enPlacement && zone !== 'main' ? `Reprendre ${c.nom} en main` : `Choisir ${c.nom}`}
      />
    );
  }

  const rangee = (cartes: CarteEnJeu[], camp: Camp, role: 'defenseur' | 'attaquant') => (
    <div className={styles.rangee} data-role={role} data-camp={camp}>
      <span className={styles.etiquette}>{role === 'defenseur' ? 'Défense' : 'Attaque'}</span>
      <div className={styles.cartes}>
        {cartes.map((c) =>
          camp === 'bot' ? (
            <CarteCombat
              key={c.uid}
              carte={c}
              ciblable={cibles.has(c.uid)}
              effet={effetSur(c.uid)}
              onClick={
                attaquantChoisi && cibles.has(c.uid)
                  ? () => jouer(attaquer(partie, 'joueur', attaquantChoisi, c.uid))
                  : undefined
              }
              libelle={`Attaquer ${c.nom}`}
            />
          ) : (
            maCarte(c, role)
          ),
        )}
        {role === 'defenseur' &&
          Array.from({ length: DEFENSEURS_MAX - cartes.length }, (_, i) => (
            <span key={`vide-${i}`} className={styles.emplacementVide} aria-hidden="true" />
          ))}
        {role === 'attaquant' && cartes.length === 0 && <span className={styles.emplacementVide} aria-hidden="true" />}
      </div>
    </div>
  );

  /** Consigne et boutons de la barre d'actions. */
  function barre() {
    if (enPlacement) {
      const carte = moi.main.find((c) => c.uid === aPlacer);
      const placer = (role: 'defenseur' | 'attaquant') => {
        if (!carte) return;
        setPlacement((p) => ({ ...p, [role]: carte.uid }));
        setAPlacer(null);
      };
      const pret = placement.defenseur !== null && placement.attaquant !== null;
      return (
        <>
          <p className={styles.consigne}>
            {pret
              ? 'Prêt ! Touchez une carte posée pour la reprendre en main.'
              : carte
                ? `${carte.nom} : où la placer ?`
                : `Placement gratuit : choisissez dans votre main un défenseur et un attaquant à ${COUT_PLACEMENT_MAX} ⚡ ou moins.`}
          </p>
          <div className={styles.boutons}>
            {carte && (
              <>
                <button type="button" className={styles.action} onClick={() => placer('defenseur')}>
                  En défense · gratuit
                </button>
                <button type="button" className={styles.action} onClick={() => placer('attaquant')}>
                  En attaque · gratuit
                </button>
              </>
            )}
            <button
              type="button"
              className={styles.finTour}
              disabled={!pret}
              onClick={() => {
                if (placement.defenseur && placement.attaquant) {
                  jouer(commencer(partie, placement.defenseur, placement.attaquant));
                }
              }}
            >
              Commencer la partie
            </button>
          </div>
        </>
      );
    }

    if (!tourJoueur) {
      return <p className={styles.consigne}>{enCours ? 'Le bot joue son tour…' : 'Partie terminée.'}</p>;
    }

    if (mode) {
      const consigne =
        mode.action === 'attaquer'
          ? attaquantChoisi
            ? 'Choisissez la carte adverse à attaquer.'
            : 'Choisissez votre attaquant.'
          : mode.action === 'poser'
            ? carteAPoser
              ? `${carteAPoser.nom} : où la poser ?`
              : 'Choisissez la carte de votre main à poser.'
            : mode.action === 'soigner'
              ? 'Choisissez la carte à soigner.'
              : 'Choisissez la carte détruite à faire revivre.';
      return (
        <>
          <p className={styles.consigne}>{consigne}</p>
          <div className={styles.boutons}>
            {carteAPoser && (
              <>
                <button
                  type="button"
                  className={styles.action}
                  disabled={!peutPoser(partie, 'joueur', carteAPoser.uid, 'defenseur')}
                  onClick={() => jouer(poser(partie, 'joueur', carteAPoser.uid, 'defenseur'))}
                >
                  En défense · {carteAPoser.cout} ⚡
                </button>
                <button
                  type="button"
                  className={styles.action}
                  onClick={() => jouer(poser(partie, 'joueur', carteAPoser.uid, 'attaquant'))}
                >
                  En attaque · {carteAPoser.cout} ⚡
                </button>
              </>
            )}
            <button type="button" className={styles.annuler} onClick={() => setMode(null)}>
              Annuler
            </button>
          </div>
        </>
      );
    }

    return (
      <>
        <p className={styles.consigne}>Que voulez-vous faire ?</p>
        <div className={styles.boutons}>
          <button
            type="button"
            className={styles.action}
            data-action="attaquer"
            disabled={!possible.attaquer}
            onClick={() => setMode({ action: 'attaquer', attaquant: null })}
          >
            Attaquer <small>{COUT_ATTAQUE} ⚡</small>
          </button>
          <button
            type="button"
            className={styles.action}
            data-action="poser"
            disabled={!possible.poser}
            onClick={() => setMode({ action: 'poser', carte: null })}
          >
            Poser une carte <small>son coût</small>
          </button>
          <button
            type="button"
            className={styles.action}
            data-action="soigner"
            disabled={!possible.soigner}
            onClick={() => setMode({ action: 'soigner' })}
          >
            Soigner <small>{COUT_SOIN} ⚡</small>
          </button>
          <button
            type="button"
            className={styles.action}
            data-action="revivre"
            disabled={!possible.revivre}
            onClick={() => setMode({ action: 'revivre' })}
          >
            Faire revivre <small>{COUT_REVIVRE} ⚡</small>
          </button>
          <button type="button" className={styles.finTour} onClick={() => jouer(finirTour(partie))}>
            OK, fin du tour
          </button>
        </div>
      </>
    );
  }

  return (
    <div className={styles.partie}>
      {/* ---------- Bot ---------- */}
      <div className={styles.bandeau} data-camp="bot" data-actif={partie.tour === 'bot' && enCours}>
        <span className={styles.qui}>Bot</span>
        <span className={styles.eclairs}>{bot.eclairs} ⚡</span>
        <span className={styles.compte}>
          Main {bot.main.length} · Détruites {bot.cimetiere.length}
        </span>
        {enPlacement && <span className={styles.compte}>prépare son placement…</span>}
        <div className={styles.mainBot} aria-label={`${bot.main.length} cartes en main`}>
          {bot.main.map((c) => (
            <DosCarte key={c.uid} />
          ))}
        </div>
      </div>
      {rangee(bot.attaquants, 'bot', 'attaquant')}
      {rangee(bot.defenseurs, 'bot', 'defenseur')}

      {/* ---------- Milieu : tour, minuteur et dernier coup ---------- */}
      <div className={styles.milieu}>
        <p className={styles.tour}>
          {enPlacement ? 'Placement' : !enCours ? 'Partie terminée' : tourJoueur ? 'Votre tour' : 'Tour du bot'}
          {enCours && <Chrono key={numero} onFin={tempsEcoule} />}
        </p>
        <p key={partie.journal.length + (partie.journal[0] ?? '')} className={styles.journal} aria-live="polite">
          {partie.journal[0]}
        </p>
      </div>

      {/* ---------- Joueur ---------- */}
      {rangee(moi.defenseurs, 'joueur', 'defenseur')}
      {rangee(moi.attaquants, 'joueur', 'attaquant')}

      <div className={styles.bandeau} data-camp="joueur" data-actif={tourJoueur}>
        <span className={styles.qui}>Vous</span>
        <span className={styles.eclairs}>{moi.eclairs} ⚡</span>
        <span className={styles.compte}>Détruites {moi.cimetiere.length}</span>
      </div>

      <div className={styles.actions} aria-live="polite">
        {barre()}
      </div>

      <div className={styles.zones}>
        <div className={styles.main} aria-label="Votre main">
          {moi.main.map((c) => maCarte(c, 'main'))}
          {moi.main.length === 0 && <p className={styles.vide}>Aucune carte en main.</p>}
        </div>
        {moi.cimetiere.length > 0 && (
          <div className={styles.cimetiere} aria-label="Vos cartes détruites">
            <span className={styles.etiquette}>Détruites</span>
            <div className={styles.cartes}>{moi.cimetiere.map((c) => maCarte(c, 'cimetiere'))}</div>
          </div>
        )}
      </div>

      <button type="button" className={styles.quitter} onClick={onQuitter}>
        Quitter la partie
      </button>

      {partie.vainqueur && (
        <FinDePartie
          gagne={partie.vainqueur === 'joueur'}
          raison={partie.raison}
          jeton={jeton}
          survivantes={survivantes(partie.cotes.joueur)}
          onQuitter={onQuitter}
        />
      )}
    </div>
  );
}

const ARTICLE_VICTOIRE = articleParId(PACK_VICTOIRE);

function FinDePartie({
  gagne,
  raison,
  jeton,
  survivantes: vivantes,
  onQuitter,
}: {
  gagne: boolean;
  raison: string | null;
  jeton: JetonPartie | null;
  /** Cartes du joueur encore en vie : 200 pièces chacune à la victoire. */
  survivantes: number;
  onQuitter: () => void;
}) {
  const pieces = vivantes * PIECES_PAR_SURVIVANTE;
  const dialogue = useRef<HTMLDialogElement>(null);
  const { skinPack } = useJoueur();
  const [pack, setPack] = useState<'attente' | 'demande' | 'ouvert' | 'recu'>('attente');
  const [cartes, setCartes] = useState<{ cartes: CarteTiree[] | null; mutation: RareteMutation | null } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const d = dialogue.current;
    if (pack === 'ouvert') {
      d?.close();
      return;
    }
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, [pack]);

  async function ouvrirPack() {
    if (!jeton) return;
    setErreur(null);
    setPack('demande');
    try {
      const d = obtenirDonnees();
      const avant = paysPossedes(d.ouvertures);
      const r = await demanderVictoire({ partie: jeton, victoires: d.victoires, survivantes: vivantes });
      enregistrerVictoire(r.victoire, r.ouverture);
      const tirees = r.ouverture.cartes.flatMap((id) => {
        const carte = carteParId(id);
        if (!carte) return [];
        const nouvelle = !avant.has(id);
        avant.add(id);
        return [{ pays: carte, nouvelle }];
      });
      setCartes({ cartes: tirees, mutation: r.mutation });
      setPack('ouvert');
    } catch (e) {
      setPack('attente');
      setErreur(
        e instanceof ErreurJeu && e.code === 'reseau'
          ? 'Connexion impossible : réessayez dans un instant.'
          : e instanceof Error
            ? e.message
            : 'Une erreur inattendue est survenue.',
      );
    }
  }

  return (
    <>
      <dialog
        ref={dialogue}
        className={styles.fin}
        data-gagne={gagne}
        aria-labelledby="titre-fin"
        onCancel={(e) => {
          e.preventDefault();
          onQuitter();
        }}
      >
        <p className={styles.finEmoji} aria-hidden="true">
          {gagne ? '🏆' : '💥'}
        </p>
        <h2 id="titre-fin">{gagne ? 'Victoire !' : 'Défaite…'}</h2>
        {raison && <p>{raison}</p>}
        {gagne && pack !== 'recu' && jeton && (
          <div className={styles.cadeau}>
            <p>
              Récompense : <strong>Super pack</strong> (5 cartes, il peut muter) et{' '}
              <strong>
                {nombre(pieces)} <Piece />
              </strong>{' '}
              ({vivantes} carte{vivantes > 1 ? 's' : ''} en vie × {PIECES_PAR_SURVIVANTE})
            </p>
            <button
              type="button"
              className={styles.finBouton}
              onClick={() => void ouvrirPack()}
              disabled={pack === 'demande'}
              autoFocus
            >
              {pack === 'demande' ? 'Ouverture…' : 'Récupérer ma récompense'}
            </button>
          </div>
        )}
        {gagne && pack === 'recu' && (
          <p className={styles.cadeau}>
            Super pack ajouté à votre collection et {nombre(pieces)} <Piece /> gagnées.
          </p>
        )}
        {gagne && !jeton && (
          <p className={styles.cadeau}>Partie lancée hors ligne : pas de récompense pour cette victoire.</p>
        )}
        {erreur && (
          <p className={styles.erreur} role="alert">
            {erreur}
          </p>
        )}
        <button
          type="button"
          className={gagne && jeton && pack !== 'recu' ? styles.quitter : styles.finBouton}
          onClick={onQuitter}
          autoFocus={!gagne || !jeton || pack === 'recu'}
        >
          Retour au menu
        </button>
      </dialog>

      {pack === 'ouvert' && cartes && ARTICLE_VICTOIRE?.type === 'pack' && (
        <OuverturePack
          cartes={cartes.cartes}
          mutation={cartes.mutation}
          nombreCartes={ARTICLE_VICTOIRE.cartes}
          rarete={ARTICLE_VICTOIRE.rarete}
          skin={skinPack ?? SKIN_DEFAUT}
          onFermer={() => setPack('recu')}
        />
      )}
    </>
  );
}
