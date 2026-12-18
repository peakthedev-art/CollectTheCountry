import { useEffect, useState } from 'react';
import { articleParId, ETOILES_MAX, etoilesDe, recompenseNiveau } from '@/entities/marche';
import { demanderNiveau } from '@/entities/joueur/api';
import { enregistrer } from '@/entities/joueur/store';
import { nombre } from '@/shared/format';
import { FenetreFin } from './FenetreFin';
import type { PartieCampagne } from './Partie';
import { useRecompense } from './useRecompense';
import styles from './Partie.module.css';

/**
 * Fin d'un niveau de campagne : étoiles, récompense de la première victoire (ou nouveau record,
 * payé pour les étoiles nouvelles et enregistré de lui-même), puis niveau suivant ou carte.
 */
export function FinNiveau({
  gagne,
  raison,
  detruites,
  campagne,
  onQuitter,
}: {
  gagne: boolean;
  raison: string | null;
  /** Mes cartes détruites à la fin : 0 → 3 étoiles, 1 → 2, plus → 1. */
  detruites: number;
  campagne: PartieCampagne;
  onQuitter: () => void;
}) {
  const { jeton, dejaFini, adversaire } = campagne;
  const etoiles = etoilesDe(detruites);
  const recompense = recompenseNiveau(adversaire.niveau, etoiles, campagne.record);
  const article = recompense.pack ? articleParId(recompense.pack) : undefined;
  const aRecompenser = gagne && !dejaFini && jeton !== null;
  const nouveauRecord = gagne && dejaFini && jeton !== null && etoiles > campagne.record;
  const reclamation = useRecompense();
  const [record, setRecord] = useState<'envoi' | 'ok' | 'erreur'>('envoi');

  // Victoire rejouée avec plus d'étoiles : le record et ses pièces s'enregistrent sans clic.
  useEffect(() => {
    if (!nouveauRecord || !jeton) return;
    let actif = true;
    demanderNiveau(jeton, etoiles)
      .then((r) => {
        enregistrer('niveaux', r.niveau);
        if (actif) setRecord('ok');
      })
      .catch(() => {
        if (actif) setRecord('erreur');
      });
    return () => {
      actif = false;
    };
  }, [nouveauRecord, jeton, etoiles]);

  const recuperer = () =>
    jeton &&
    reclamation.recuperer(async () => {
      const r = await demanderNiveau(jeton, etoiles);
      enregistrer('niveaux', r.niveau, r.ouverture);
      return r;
    });
  const libelleRecompense = `${nombre(recompense.pieces)} pièces${article ? ` et ${article.nom}` : ''}`;
  const recue = !aRecompenser || reclamation.etat === 'recu';

  return (
    <FenetreFin
      gagne={gagne}
      emoji={gagne ? (adversaire.boss ? '👑' : '⭐') : '💥'}
      titre={gagne ? `Niveau ${adversaire.niveau} réussi !` : `Niveau ${adversaire.niveau} perdu…`}
      onQuitter={onQuitter}
      pack={{
        article: article?.type === 'pack' ? article : undefined,
        tirage: reclamation.pack,
        ouvert: reclamation.etat === 'ouvert',
        onFermer: reclamation.fermerPack,
      }}
    >
      {gagne && (
        <>
          <p className={styles.etoilesFin} aria-label={`${etoiles} étoile${etoiles > 1 ? 's' : ''} sur ${ETOILES_MAX}`}>
            {Array.from({ length: ETOILES_MAX }, (_, i) => (
              <span key={i} data-gagnee={i < etoiles || undefined} style={{ animationDelay: `${0.25 + i * 0.3}s` }}>
                ★
              </span>
            ))}
          </p>
          <p className={styles.detailEtoiles}>
            {detruites === 0
              ? 'Aucune carte détruite : score parfait !'
              : `${detruites} carte${detruites > 1 ? 's' : ''} détruite${detruites > 1 ? 's' : ''} : ${
                  detruites === 1 ? '0 détruite pour 3 étoiles' : '1 détruite au plus pour 2 étoiles'
                }.`}
          </p>
        </>
      )}
      {raison && <p>{raison}</p>}

      {aRecompenser && reclamation.etat !== 'recu' && (
        <div className={styles.cadeau}>
          <p>
            Récompense : <strong>{libelleRecompense}</strong>
          </p>
          <button
            type="button"
            className={styles.finBouton}
            onClick={() => void recuperer()}
            disabled={reclamation.etat === 'demande'}
            autoFocus
          >
            {reclamation.etat === 'demande' ? 'Ouverture…' : 'Récupérer ma récompense'}
          </button>
        </div>
      )}
      {aRecompenser && reclamation.etat === 'recu' && <p className={styles.cadeau}>{libelleRecompense} gagnés.</p>}
      {nouveauRecord && (
        <p className={styles.cadeau}>
          Nouveau record pour ce niveau !{record === 'ok' && ` +${nombre(recompense.pieces)} pièces.`}
          {record === 'envoi' && ' Enregistrement…'}
          {record === 'erreur' && ' Connexion impossible : record non enregistré.'}
        </p>
      )}
      {gagne && dejaFini && !nouveauRecord && (
        <p className={styles.cadeau}>
          Pas mieux que votre record ({'★'.repeat(campagne.record)}) : rien de plus à gagner.
          {campagne.record < ETOILES_MAX && ' Faites mieux pour gagner les étoiles qui manquent.'}
        </p>
      )}
      {gagne && !jeton && (
        <p className={styles.cadeau}>Partie lancée hors ligne : rejouez ce niveau en ligne pour l’enregistrer.</p>
      )}
      {reclamation.erreur && (
        <p className={styles.erreur} role="alert">
          {reclamation.erreur}
        </p>
      )}

      <div className={styles.finActions}>
        {gagne && recue && campagne.onSuivant && (
          <button type="button" className={styles.finBouton} onClick={campagne.onSuivant} autoFocus>
            Niveau suivant
          </button>
        )}
        {!gagne && (
          <button type="button" className={styles.finBouton} onClick={campagne.onRejouer} autoFocus>
            Réessayer
          </button>
        )}
        <button type="button" className={styles.quitter} onClick={onQuitter} autoFocus={gagne && recue && !campagne.onSuivant}>
          Retour à la carte
        </button>
      </div>
    </FenetreFin>
  );
}
