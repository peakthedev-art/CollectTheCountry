import { useEffect, useRef, useState } from 'react';
import { carteParId, type Pays, type RareteMutation } from '@/entities/pays';
import {
  articleParId,
  PACK_VICTOIRE,
  PIECES_PAR_SURVIVANTE,
  SKIN_DEFAUT,
  tropheesDefaite,
  tropheesVictoire,
} from '@/entities/marche';
import { Confirmation } from '@/shared/Confirmation';
import { Piece } from '@/shared/Piece';
import { nombre } from '@/shared/format';
import { COUT_PLACEMENT_MAX } from '@/entities/joueur/deck';
import { OuverturePack, type CarteTiree } from '@/entities/marche/OuverturePack';
import {
  demanderDefaite,
  demanderVictoire,
  ErreurJeu,
  type JetonNiveau,
  type JetonPartie,
} from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { enregistrerDefaite, enregistrerVictoire, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { decrireAction, deckBot, prochaineAction, STRATEGIE_COMPLETE, type ActionBot } from './bot';
import type { Adversaire } from './campagne';
import { FinNiveau } from './FinNiveau';
import { CarteCombat, DosCarte } from './CarteCombat';
import {
  attaquer,
  cartePoseeDOffice,
  ciblesPossibles,
  commencer,
  COUT_ATTAQUE,
  COUT_REVIVRE,
  COUT_SOIN,
  creerPartie,
  DEFENSEURS_MAX,
  DUREE_TOUR,
  estMortSubite,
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

/** Le bot « réfléchit » avant chaque action… */
const PAUSE_REFLEXION = 1300;
/** …puis montre ce qu'il va faire avant de le jouer. */
const PAUSE_INTENTION = 1300;
/** Au début de son tour, le bot attend la fin de l'annonce « À l'adversaire ». */
const DELAI_BOT_DEBUT = 1700;

type Anim = 'pose' | 'attaque-haut' | 'attaque-bas' | 'touche' | 'soin' | 'revit';

function appliquer(p: EtatPartie, action: ActionBot): EtatPartie {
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
      return finirTour(p, action.message);
  }
}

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

/** Grande annonce du changement de tour, qui s'efface d'elle-même. */
function Annonce({ texte, camp }: { texte: string; camp: Camp }) {
  return (
    <div className={styles.annonce} data-camp={camp} role="status">
      <span>{texte}</span>
    </div>
  );
}

/** Niveau de campagne joué : adversaire imposé, récompense de niveau au lieu des trophées. */
export type PartieCampagne = {
  adversaire: Adversaire;
  /** Jeton signé du début du niveau : sans lui (hors ligne, ou niveau déjà fini), pas de récompense. */
  jeton: JetonNiveau | null;
  dejaFini: boolean;
  /** Meilleur nombre d'étoiles déjà obtenu à ce niveau (0 s'il n'est pas réussi). */
  record: number;
  onSuivant: (() => void) | null;
  onRejouer: () => void;
};

/** Une partie contre le bot : placement gratuit, tirage au sort, puis tours jusqu'à la victoire ou la défaite. */
export function Partie({
  deck,
  jeton,
  campagne,
  onQuitter,
}: {
  deck: readonly Pays[];
  /** Jeton signé du début de partie : sans lui, pas de pack à la victoire. */
  jeton: JetonPartie | null;
  /** Niveau de campagne (absent : partie classée contre le bot). */
  campagne?: PartieCampagne;
  onQuitter: () => void;
}) {
  const [partie, setPartie] = useState<EtatPartie>(() =>
    campagne
      ? creerPartie(deck, campagne.adversaire.deck, campagne.adversaire.eclairs)
      : creerPartie(deck, deckBot(deck.length)),
  );
  const strategie = campagne?.adversaire.strategie ?? STRATEGIE_COMPLETE;
  const [mode, setMode] = useState<Mode>(null);
  /** Placement gratuit avant le premier tour : défenseur et attaquant choisis dans la main. */
  const [placement, setPlacement] = useState<{ defenseur: string | null; attaquant: string | null }>({
    defenseur: null,
    attaquant: null,
  });
  /** Carte de la main choisie pendant le placement. */
  const [aPlacer, setAPlacer] = useState<string | null>(null);
  /** Confirmation avant d'abandonner (compte comme une défaite). */
  const [abandon, setAbandon] = useState(false);
  const enPlacement = partie.phase === 'placement';
  const enCours = partie.phase === 'jeu' && partie.vainqueur === null;
  const mortSubite = estMortSubite(partie);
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

  // Le bot réfléchit, annonce son action (cartes en surbrillance), puis la joue.
  const [intention, setIntention] = useState<{ action: ActionBot; numero: number; texte: string } | null>(null);
  const tourBot = partie.tour === 'bot' && enCours;
  const intentionActive = tourBot && intention?.numero === numero ? intention : null;
  useEffect(() => {
    if (!tourBot) return;
    let minuteur: number;
    if (!intentionActive) {
      const debut = /^(Tour du bot|Mort subite|Tirage au sort)/.test(partie.journal[0] ?? '');
      minuteur = window.setTimeout(
        () => {
          const action = prochaineAction(partie, strategie);
          setIntention({ action, numero: partie.numeroTour, texte: decrireAction(partie, action) });
        },
        debut ? DELAI_BOT_DEBUT : PAUSE_REFLEXION,
      );
    } else {
      minuteur = window.setTimeout(
        () => {
          setPartie((p) => (p.tour === 'bot' && p.numeroTour === intentionActive.numero ? appliquer(p, intentionActive.action) : p));
          setIntention(null);
        },
        intentionActive.action.type === 'fin' ? PAUSE_INTENTION / 2 : PAUSE_INTENTION,
      );
    }
    return () => {
      window.clearTimeout(minuteur);
    };
  }, [partie, tourBot, intentionActive, strategie]);

  // Cartes mises en avant par l'intention du bot.
  const intentionSource =
    intentionActive?.action.type === 'attaquer'
      ? intentionActive.action.attaquant
      : intentionActive?.action.type === 'soigner'
        ? intentionActive.action.uid
        : null;
  const intentionCible = intentionActive?.action.type === 'attaquer' ? intentionActive.action.cible : null;
  const intentionCarte =
    intentionActive?.action.type === 'poser' || intentionActive?.action.type === 'revivre'
      ? [...bot.main, ...bot.cimetiere].find(
          (c) => c.uid === (intentionActive.action as { uid: string }).uid,
        )
      : undefined;

  /** Animation de la carte `uid` selon la dernière action (clé = id de l'action, pour la rejouer). */
  function animDe(uid: string): { anim: Anim; id: number } | null {
    const coup = partie.dernierCoup;
    if (!coup) return null;
    if (coup.source === uid) return { anim: coup.camp === 'joueur' ? 'attaque-haut' : 'attaque-bas', id: coup.id };
    if (coup.cible !== uid) return null;
    const anim: Anim =
      coup.type === 'attaque' ? 'touche' : coup.type === 'soin' ? 'soin' : coup.type === 'pose' ? 'pose' : 'revit';
    return { anim, id: coup.id };
  }

  /** Carte détruite par la dernière attaque, montrée le temps de son animation dans sa rangée. */
  function fantome(camp: Camp, role: 'defenseur' | 'attaquant') {
    const coup = partie.dernierCoup;
    if (!coup || coup.type !== 'attaque' || !coup.detruite || coup.camp === camp || coup.zone !== role) return null;
    const carte = partie.cotes[camp].cimetiere.find((c) => c.uid === coup.cible);
    if (!carte) return null;
    return <CarteCombat key={`fantome-${coup.id}`} carte={carte} anim="detruite" effet={{ id: coup.id, type: 'attaque', valeur: coup.valeur }} />;
  }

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
    if (!coup || coup.cible !== uid || (coup.type !== 'attaque' && coup.type !== 'soin')) return null;
    return { id: coup.id, type: coup.type, valeur: coup.valeur };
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
    const a = zone === 'cimetiere' ? null : animDe(c.uid);
    return (
      <CarteCombat
        key={a ? `${c.uid}-${a.id}` : c.uid}
        carte={c}
        anim={a?.anim ?? (enPlacement && zone !== 'main' ? 'pose' : undefined)}
        ciblable={c.uid === intentionCible}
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
        {cartes.map((c) => {
          if (camp !== 'bot') return maCarte(c, role);
          const a = animDe(c.uid);
          return (
            <CarteCombat
              key={a ? `${c.uid}-${a.id}` : c.uid}
              carte={c}
              anim={a?.anim}
              selectionnee={c.uid === intentionSource}
              ciblable={cibles.has(c.uid)}
              effet={effetSur(c.uid)}
              onClick={
                attaquantChoisi && cibles.has(c.uid)
                  ? () => jouer(attaquer(partie, 'joueur', attaquantChoisi, c.uid))
                  : undefined
              }
              libelle={`Attaquer ${c.nom}`}
            />
          );
        })}
        {fantome(camp, role)}
        {role === 'defenseur' && cartes.length < DEFENSEURS_MAX && (
          <span className={styles.emplacementVide} aria-hidden="true" />
        )}
        {role === 'attaquant' && cartes.length === 0 && <span className={styles.emplacementVide} aria-hidden="true" />}
      </div>
    </div>
  );

  /** Consigne et boutons de la barre d'actions. */
  function barre() {
    const posee = tourJoueur ? cartePoseeDOffice(partie) : null;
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
      if (!enCours) return <p className={styles.consigne}>Partie terminée.</p>;
      return (
        <div className={styles.reflexion} aria-live="polite">
          {intentionActive ? (
            <>
              {intentionCarte && <CarteCombat carte={intentionCarte} cout anim="pose" />}
              <p className={styles.intention}>{intentionActive.texte}</p>
            </>
          ) : (
            <p className={styles.consigne}>
              Le bot réfléchit
              <span className={styles.points} aria-hidden="true">
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </span>
            </p>
          )}
        </div>
      );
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
            onClick={() => {
              const prets = moi.attaquants.filter((c) => peutAttaquer(partie, 'joueur', c.uid));
              setMode({ action: 'attaquer', attaquant: prets.length === 1 ? prets[0]!.uid : null });
            }}
            aria-label={`Attaquer, ${COUT_ATTAQUE} éclairs`}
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
            aria-label={mortSubite ? 'Soigner : impossible pendant la mort subite' : `Soigner, ${COUT_SOIN} éclairs`}
          >
            Soigner <small>{mortSubite ? 'mort subite' : `${COUT_SOIN} ⚡`}</small>
          </button>
          <button
            type="button"
            className={styles.action}
            data-action="revivre"
            disabled={!possible.revivre}
            onClick={() => setMode({ action: 'revivre' })}
            aria-label={`Faire revivre, ${COUT_REVIVRE} éclairs`}
          >
            Faire revivre <small>{COUT_REVIVRE} ⚡</small>
          </button>
          <button
            type="button"
            className={styles.finTour}
            onClick={() => jouer(finirTour(partie))}
            title={posee ? `Plateau vide : ${posee.nom} sera posée d’office en défense` : undefined}
          >
            OK, fin du tour
            {posee && <small> · {posee.nom} posée d’office</small>}
          </button>
        </div>
      </>
    );
  }

  return (
    <div className={styles.partie} data-tour={enCours ? partie.tour : undefined}>
      {/* ---------- Bot ---------- */}
      <div className={styles.bandeau} data-camp="bot" data-actif={partie.tour === 'bot' && enCours}>
        <span className={styles.qui}>{campagne ? campagne.adversaire.nom : 'Bot'}</span>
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

      {enCours && <Annonce key={numero} texte={tourJoueur ? 'À vous !' : 'À l’adversaire'} camp={partie.tour} />}

      {/* ---------- Milieu : tour, minuteur et dernier coup ---------- */}
      <div className={styles.milieu} data-camp={enCours ? partie.tour : undefined}>
        <p className={styles.tour}>
          {enPlacement ? 'Placement' : !enCours ? 'Partie terminée' : tourJoueur ? 'Votre tour' : 'Tour du bot'}
          {enCours && <Chrono key={numero} onFin={tempsEcoule} />}
          {mortSubite && enCours && <span className={styles.mortSubite}>Mort subite</span>}
          {!mortSubite && enCours && (
            <span className={styles.manche}>Manche {Math.ceil(numero / 2)}</span>
          )}
        </p>
        <div className={styles.journaux}>
          <p key={partie.journal.length + (partie.journal[0] ?? '')} className={styles.journal} aria-live="polite">
            {partie.journal[0]}
          </p>
          {partie.journal[1] && <p className={styles.journalAvant}>{partie.journal[1]}</p>}
        </div>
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

      <button
        type="button"
        className={styles.quitter}
        onClick={() => (partie.phase === 'jeu' && enCours && jeton && !campagne ? setAbandon(true) : onQuitter())}
      >
        Quitter la partie
      </button>

      {abandon && jeton && (
        <Confirmation
          titre="Abandonner la partie ?"
          libelleConfirmer="Abandonner"
          danger
          onAnnuler={() => setAbandon(false)}
          onConfirmer={() => {
            void envoyerDefaite(jeton, vrai.cimetiere.length, survivantes(bot));
            onQuitter();
          }}
        >
          <p>
            Abandonner compte comme une défaite : vous perdez{' '}
            <strong>🏆 {-tropheesDefaite(vrai.cimetiere.length, survivantes(bot))} trophées</strong>.
          </p>
        </Confirmation>
      )}

      {partie.vainqueur && campagne && (
        <FinNiveau
          gagne={partie.vainqueur === 'joueur'}
          raison={partie.raison}
          detruites={partie.cotes.joueur.cimetiere.length}
          campagne={campagne}
          onQuitter={onQuitter}
        />
      )}
      {partie.vainqueur && !campagne && (
        <FinDePartie
          gagne={partie.vainqueur === 'joueur'}
          raison={partie.raison}
          jeton={jeton}
          survivantes={survivantes(partie.cotes.joueur)}
          battues={partie.cotes.bot.cimetiere.length}
          perdues={partie.cotes.joueur.cimetiere.length}
          adversesVivantes={survivantes(partie.cotes.bot)}
          onQuitter={onQuitter}
        />
      )}
    </div>
  );
}

const ARTICLE_VICTOIRE = articleParId(PACK_VICTOIRE);

/** Parties dont la défaite est déjà envoyée (évite un double envoi). */
const defaitesEnvoyees = new Set<string>();

/** Défaite signée par le serveur puis enregistrée : trophées perdus. `false` si l'envoi échoue. */
async function envoyerDefaite(jeton: JetonPartie, perdues: number, adversesVivantes: number): Promise<boolean> {
  if (defaitesEnvoyees.has(jeton.id)) return true;
  defaitesEnvoyees.add(jeton.id);
  try {
    const d = obtenirDonnees();
    const { defaite } = await demanderDefaite({
      partie: jeton,
      victoires: d.victoires,
      defaites: d.defaites,
      perdues,
      adversesVivantes,
    });
    enregistrerDefaite(defaite);
    return true;
  } catch (e) {
    // Déjà enregistrée côté serveur : rien à refaire ; sinon on pourra réessayer.
    if (!(e instanceof ErreurJeu && e.code === 'deja')) defaitesEnvoyees.delete(jeton.id);
    return e instanceof ErreurJeu && e.code === 'deja';
  }
}

function FinDePartie({
  gagne,
  raison,
  jeton,
  survivantes: vivantes,
  battues,
  perdues,
  adversesVivantes,
  onQuitter,
}: {
  gagne: boolean;
  raison: string | null;
  jeton: JetonPartie | null;
  /** Cartes du joueur encore en vie : 200 pièces et 2 trophées chacune à la victoire. */
  survivantes: number;
  /** Cartes du bot détruites : 1 trophée chacune à la victoire. */
  battues: number;
  /** Cartes du joueur détruites : −1 trophée chacune à la défaite. */
  perdues: number;
  /** Cartes du bot encore en vie : −2 trophées chacune à la défaite. */
  adversesVivantes: number;
  onQuitter: () => void;
}) {
  const pieces = vivantes * PIECES_PAR_SURVIVANTE;
  const trophees = gagne ? tropheesVictoire(battues, vivantes) : tropheesDefaite(perdues, adversesVivantes);
  const [defaite, setDefaite] = useState<'envoi' | 'ok' | 'erreur'>('envoi');

  // La défaite est enregistrée d'elle-même (trophées perdus), sans attendre de clic.
  useEffect(() => {
    if (gagne || !jeton) return;
    let actif = true;
    void envoyerDefaite(jeton, perdues, adversesVivantes).then((ok) => {
      if (actif) setDefaite(ok ? 'ok' : 'erreur');
    });
    return () => {
      actif = false;
    };
  }, [gagne, jeton, perdues, adversesVivantes]);
  const dialogue = useRef<HTMLDialogElement>(null);
  const { skinPack } = useJoueur();
  const [pack, setPack] = useState<'attente' | 'demande' | 'ouvert' | 'recu'>('attente');
  const [cartes, setCartes] = useState<{ cartes: CarteTiree[] | null; mutation: RareteMutation | null } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  // Ouverte une seule fois : la refermer à chaque changement rejouerait son apparition (« Victoire ! » en double).
  // Le pack s'ouvre par-dessus, dans sa propre fenêtre.
  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  async function ouvrirPack() {
    if (!jeton) return;
    setErreur(null);
    setPack('demande');
    try {
      const d = obtenirDonnees();
      const avant = paysPossedes(d.ouvertures);
      const r = await demanderVictoire({
        partie: jeton,
        victoires: d.victoires,
        defaites: d.defaites,
        survivantes: vivantes,
        battues,
      });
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
            <p className={styles.tropheesGagnes}>🏆 +{trophees} trophées</p>
            <p>
              Récompense : <strong>Super pack</strong>, <strong>{nombre(pieces)} pièces</strong>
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
            Super pack ajouté à votre collection, {nombre(pieces)} <Piece /> et 🏆 {trophees} trophées gagnés.
          </p>
        )}
        {!gagne && jeton && (
          <p className={styles.perte}>
            <strong>🏆 {trophees} trophées</strong>
            {defaite === 'envoi' && ' · enregistrement…'}
            {defaite === 'erreur' && ' · connexion impossible, non enregistrée'}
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
