import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  articleParId,
  PACK_VICTOIRE,
  paliersARecuperer,
  PIECES_PAR_SURVIVANTE,
  recordTrophees,
  textePerteTrophees,
  tropheesDefaite,
  tropheesJoueur,
  tropheesVictoire,
} from '@/entities/marche';
import { demanderVictoire, type JetonPartie } from '@/entities/joueur/api';
import { envoyerDefaite } from '@/entities/joueur/defaites';
import { enregistrer, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { FOIS_BANQUE } from '@/entities/pays';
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
  survivantes,
  battues,
  perdues,
  adversesVivantes,
  banque,
  onQuitter,
}: {
  gagne: boolean;
  raison: string | null;
  /** null : partie lancée hors ligne, sans récompense. */
  jeton: JetonPartie | null;
  /** Cartes du joueur encore en vie : PIECES_PAR_SURVIVANTE pièces et 2 trophées chacune à la victoire. */
  survivantes: number;
  /** Cartes du bot détruites : 1 trophée chacune à la victoire. */
  battues: number;
  /** Cartes du joueur détruites : −1 trophée chacune à la défaite. */
  perdues: number;
  /** Cartes du bot encore en vie : −2 trophées chacune à la défaite. */
  adversesVivantes: number;
  /** Carte Banque utilisée : pièces doublées à la victoire. */
  banque: boolean;
  onQuitter: () => void;
}) {
  const pieces = survivantes * PIECES_PAR_SURVIVANTE * (banque ? FOIS_BANQUE : 1);
  const trophees = gagne ? tropheesVictoire(battues, survivantes) : tropheesDefaite(perdues, adversesVivantes);
  const recompense = useRecompense(gagne && jeton ? jeton.id : null, async () => {
    const r = await demanderVictoire(jeton!, { survivantes, battues, banque });
    enregistrer('victoires', r.victoire, r.ouverture);
    return r;
  });
  const [defaite, setDefaite] = useState<'envoi' | 'ok' | 'erreur'>('envoi');
  // Trophées avant cette défaite : on ne peut pas en perdre plus.
  const [tropheesAvant] = useState(() => tropheesJoueur(obtenirDonnees().victoires, obtenirDonnees().defaites));
  const { victoires, defaites, route } = useJoueur();
  const aRecuperer = paliersARecuperer(recordTrophees(victoires, defaites), route).length;
  const enAttente = recompense.etat === 'demande' || recompense.etat === 'pret';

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
      pack={{
        article: ARTICLE_VICTOIRE?.type === 'pack' ? ARTICLE_VICTOIRE : undefined,
        tirage: recompense.pack,
        ouvert: recompense.etat === 'ouvert',
        onFermer: recompense.fermerPack,
      }}
    >
      {raison && <p>{raison}</p>}
      {gagne && jeton && (
        <div className={styles.cadeau}>
          {recompense.etat !== 'refusee' && (
            <p className={styles.tropheesGagnes}>
              <Icone nom="trophee" /> +{trophees} trophées
            </p>
          )}
          {recompense.etat === 'demande' && <p>Enregistrement de la victoire…</p>}
          {(recompense.etat === 'pret' || recompense.etat === 'ouvert' || recompense.etat === 'recu') && (
            <p>
              Gagné : <strong>Super pack</strong> et{' '}
              <strong>
                {nombre(pieces)} <Piece />
              </strong>
              {banque && ' (doublées par la carte Banque)'}
            </p>
          )}
          {recompense.etat === 'recu' && aRecuperer > 0 && (
            <p>
              <Link to="/">{pluriel(aRecuperer, 'récompense')} de trophées à récupérer depuis l’accueil</Link>
            </p>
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
          {recompense.etat === 'erreur' && (
            <>
              <p className={styles.erreur} role="alert">
                {recompense.erreur}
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
          {defaite === 'envoi' && ' · enregistrement…'}
          {defaite === 'erreur' && ' · connexion impossible, non enregistrée'}
        </p>
      )}
      {gagne && !jeton && <p className={styles.cadeau}>Partie lancée hors ligne : pas de récompense pour cette victoire.</p>}
      <button type="button" className={enAttente ? styles.quitter : styles.finBouton} onClick={onQuitter} autoFocus={!enAttente}>
        Retour au menu
      </button>
    </FenetreFin>
  );
}
