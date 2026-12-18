import { useEffect, useState } from 'react';
import { articleParId, PACK_VICTOIRE, PIECES_PAR_SURVIVANTE, tropheesDefaite, tropheesVictoire } from '@/entities/marche';
import { demanderVictoire, type JetonPartie } from '@/entities/joueur/api';
import { enregistrer } from '@/entities/joueur/store';
import { Piece } from '@/shared/Piece';
import { nombre } from '@/shared/format';
import { FenetreFin } from './FenetreFin';
import { envoyerDefaite } from './resultats';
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
  onQuitter,
}: {
  gagne: boolean;
  raison: string | null;
  /** null : partie lancée hors ligne, sans récompense. */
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
  const pieces = survivantes * PIECES_PAR_SURVIVANTE;
  const trophees = gagne ? tropheesVictoire(battues, survivantes) : tropheesDefaite(perdues, adversesVivantes);
  const recompense = useRecompense();
  const [defaite, setDefaite] = useState<'envoi' | 'ok' | 'erreur'>('envoi');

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

  const recuperer = (partie: JetonPartie) =>
    recompense.recuperer(async () => {
      const r = await demanderVictoire(partie, { survivantes, battues });
      enregistrer('victoires', r.victoire, r.ouverture);
      return r;
    });
  const aRecuperer = gagne && jeton && recompense.etat !== 'recu';

  return (
    <FenetreFin
      gagne={gagne}
      emoji={gagne ? '🏆' : '💥'}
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
      {aRecuperer && (
        <div className={styles.cadeau}>
          <p className={styles.tropheesGagnes}>🏆 +{trophees} trophées</p>
          <p>
            Récompense : <strong>Super pack</strong>, <strong>{nombre(pieces)} pièces</strong>
          </p>
          <button
            type="button"
            className={styles.finBouton}
            onClick={() => void recuperer(jeton)}
            disabled={recompense.etat === 'demande'}
            autoFocus
          >
            {recompense.etat === 'demande' ? 'Ouverture…' : 'Récupérer ma récompense'}
          </button>
        </div>
      )}
      {gagne && recompense.etat === 'recu' && (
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
      {gagne && !jeton && <p className={styles.cadeau}>Partie lancée hors ligne : pas de récompense pour cette victoire.</p>}
      {recompense.erreur && (
        <p className={styles.erreur} role="alert">
          {recompense.erreur}
        </p>
      )}
      <button type="button" className={aRecuperer ? styles.quitter : styles.finBouton} onClick={onQuitter} autoFocus={!aRecuperer}>
        Retour au menu
      </button>
    </FenetreFin>
  );
}
