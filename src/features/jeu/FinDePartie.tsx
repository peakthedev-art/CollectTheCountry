import { useEffect, useState } from 'react';
import {
  articleParId,
  PACK_VICTOIRE,
  paliersARecuperer,
  piecesParSurvivante,
  recordTrophees,
  textePerteTrophees,
  TEXTE_TROPHEES_MAX,
  TROPHEES_MAX,
  tropheesDefaite,
  tropheesJoueur,
  tropheesVictoire,
} from '@/entities/marche';
import { demanderVictoire, type JetonPartie } from '@/entities/joueur/api';
import { envoyerDefaite } from '@/entities/joueur/defaites';
import { enregistrer, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { avecTalentPieces, FOIS_BANQUE, PACKS_TALENT } from '@/entities/pays';
import { Icone } from '@/shared/Icone';
import { Piece } from '@/shared/Piece';
import { nombre, pluriel } from '@/shared/format';
import { FenetreFin } from './FenetreFin';
import { useRecompense } from './useRecompense';
import styles from './Partie.module.css';

const ARTICLE_VICTOIRE = articleParId(PACK_VICTOIRE);

/** Fin d'une partie contre le bot : récompense de la victoire, ou défaite enregistrée d'elle-même. */
export function FinDePartie({
  gagne,
  raison,
  jeton,
  cartes,
  survivantes,
  battues,
  perdues,
  adversesVivantes,
  banque,
  inde,
  londres,
  seoul,
  onQuitter,
  onRetenir,
}: {
  gagne: boolean;
  raison: string | null;
  /** null : partie lancée hors ligne, sans récompense. */
  jeton: JetonPartie | null;
  /** Taille des decks. */
  cartes: number;
  /** Cartes du joueur encore en vie : 2 trophées et des pièces (selon les trophées) chacune à la victoire. */
  survivantes: number;
  /** Cartes du bot détruites : 1 trophée chacune à la victoire. */
  battues: number;
  /** Cartes du joueur détruites : −1 trophée chacune à la défaite. */
  perdues: number;
  /** Cartes du bot encore en vie : −2 trophées chacune à la défaite. */
  adversesVivantes: number;
  /** Carte Banque utilisée : pièces doublées à la victoire. */
  banque: boolean;
  /** Étoiles de l'Inde si elle finit en vie sur le plateau : pièces en plus (0 : sans son talent). */
  inde: number;
  /** De même pour Londres : trophées en plus. */
  londres: number;
  /** De même pour Séoul : pack en plus. */
  seoul: number;
  onQuitter: () => void;
  /** Un pack attend d'être ouvert : on ne quitte pas encore. */
  onRetenir: (retenu: boolean) => void;
}) {
  const trophees = gagne ? tropheesVictoire(battues, survivantes) + londres : tropheesDefaite(perdues, adversesVivantes);
  const recompense = useRecompense(gagne && jeton ? jeton.id : null, async () => {
    const r = await demanderVictoire(jeton!, { cartes, survivantes, battues, banque, inde, londres, seoul });
    enregistrer('victoires', r.victoire, r.ouverture, r.enPlus?.ouverture);
    return r;
  });
  const [defaite, setDefaite] = useState<'envoi' | 'ok' | 'erreur'>('envoi');
  // Trophées avant ce résultat : ils fixent les pièces d'une victoire, et on ne peut pas en perdre plus.
  const [tropheesAvant] = useState(() => tropheesJoueur(obtenirDonnees().victoires, obtenirDonnees().defaites));
  // Au plafond, une victoire ne rapporte plus que les trophées qui manquaient.
  const gagnes = Math.min(trophees, TROPHEES_MAX - tropheesAvant);
  const pieces = survivantes * avecTalentPieces(piecesParSurvivante(tropheesAvant), inde) * (banque ? FOIS_BANQUE : 1);
  const { victoires, defaites, route } = useJoueur();
  const aRecuperer = paliersARecuperer(recordTrophees(victoires, defaites), route).length;
  const { enAttente } = recompense;
  const nomEnPlus = PACKS_TALENT[seoul - 1];
  const articleEnPlus = nomEnPlus && articleParId(nomEnPlus.id);
  const enregistree = defaite === 'ok' || (jeton !== null && defaites.some((d) => d.partie === jeton.id));
  useEffect(() => {
    onRetenir(enAttente);
    return () => onRetenir(false);
  }, [enAttente, onRetenir]);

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

  return (
    <FenetreFin
      gagne={gagne}
      icone={gagne ? 'trophee' : 'eclat'}
      titre={gagne ? 'Victoire !' : 'Défaite…'}
      onQuitter={onQuitter}
      retenu={enAttente}
      pack={{
        article: ARTICLE_VICTOIRE?.type === 'pack' ? ARTICLE_VICTOIRE : undefined,
        tirage: recompense.pack,
        ouvert: recompense.etat === 'ouvert',
      }}
      packEnPlus={{ article: articleEnPlus?.type === 'pack' ? articleEnPlus : undefined, tirage: recompense.packEnPlus }}
    >
      {raison && <p>{raison}</p>}
      {gagne && jeton && (
        <div className={styles.cadeau}>
          {recompense.etat !== 'refusee' && (
            <p className={styles.tropheesGagnes}>
              <Icone nom="trophee" /> +{gagnes} {gagnes > 1 ? 'trophées' : 'trophée'}
              {londres > 0 && ` (dont ${londres} grâce à Londres)`}
            </p>
          )}
          {recompense.etat !== 'refusee' && gagnes < trophees && <p>{TEXTE_TROPHEES_MAX}</p>}
          {recompense.etat === 'demande' && <p>Enregistrement de la victoire…</p>}
          {(recompense.etat === 'pret' || recompense.etat === 'ouvert') && (
            <p>
              Gagné : <strong>Super pack</strong> et{' '}
              <strong>
                {nombre(pieces)} <Piece />
              </strong>
              {inde > 0 && ' (avec le talent de l’Inde)'}
              {banque && ' (doublées par la carte Banque)'}
            </p>
          )}
          {(recompense.etat === 'pret' || recompense.etat === 'ouvert') && recompense.packEnPlus && nomEnPlus && (
            <p>
              Grâce à Séoul : <strong>{nomEnPlus.nom}</strong> en plus, à ouvrir juste après
            </p>
          )}
          {recompense.etat === 'pret' && aRecuperer > 0 && (
            <p>{pluriel(aRecuperer, 'récompense')} de trophées à récupérer depuis l’accueil</p>
          )}
          {recompense.etat === 'pret' && (
            <button type="button" className={styles.finBouton} onClick={recompense.ouvrirPack} autoFocus>
              Ouvrir mon Super pack
            </button>
          )}
          {recompense.etat === 'refusee' && (
            <p className={styles.erreur} role="alert">
              {recompense.erreur} Cette victoire ne rapporte rien.
            </p>
          )}
          {(recompense.etat === 'erreur' || recompense.etat === 'coupure') && (
            <>
              <p className={styles.erreur} role="alert">
                {recompense.erreur}
                {recompense.etat === 'coupure' && ' Nouvel essai automatique…'}
              </p>
              <button type="button" className={styles.finBouton} onClick={recompense.reessayer} autoFocus>
                Réessayer
              </button>
            </>
          )}
        </div>
      )}
      {!gagne && jeton && (
        <p className={styles.perte}>
          <strong><Icone nom="trophee" /> {textePerteTrophees(trophees, tropheesAvant)}</strong>
          {!enregistree && defaite === 'envoi' && ' · enregistrement…'}
          {!enregistree && defaite === 'erreur' && ' · connexion impossible, retirés dès son retour'}
        </p>
      )}
      {gagne && !jeton && <p className={styles.cadeau}>Partie lancée hors ligne : pas de récompense pour cette victoire.</p>}
      {!enAttente && recompense.etat !== 'ouvert' && (
        <button type="button" className={styles.finBouton} onClick={onQuitter} autoFocus>
          Retour au menu
        </button>
      )}
    </FenetreFin>
  );
}
