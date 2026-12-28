import { useEffect, useRef } from 'react';
import { articleParId, ETOILES_MAX, etoilesDe, recompenseNiveau } from '@/entities/marche';
import { avecTalentPieces, FOIS_BANQUE } from '@/entities/pays';
import { demanderNiveau } from '@/entities/joueur/api';
import { enregistrer, obtenirDonnees } from '@/entities/joueur/store';
import { nombre, pluriel } from '@/shared/format';
import { sonEtoiles } from '@/shared/sons';
import { FenetreFin } from './FenetreFin';
import type { PartieCampagne } from './Partie';
import { useRecompense } from './useRecompense';
import styles from './Partie.module.css';

/** Chute des étoiles, en secondes : la première, puis l'écart entre deux. */
const DEPART_ETOILES = 0.25;
const ECART_ETOILES = 0.3;

/** Ce qu'il fallait pour mieux faire, selon les cartes détruites. */
function conseilEtoiles(detruites: number): string {
  if (detruites === 0) return 'Aucune carte détruite : score parfait !';
  const objectif = detruites === 1 ? 'aucune carte détruite pour 3 ★' : 'une seule carte détruite au plus pour 2 ★';
  return `${pluriel(detruites, 'carte détruite', 'cartes détruites')}. Il fallait ${objectif}.`;
}

/**
 * Fin d'un niveau de campagne : étoiles, puis la victoire est enregistrée d'elle-même si elle compte
 * (première victoire ou nouveau record, payée pour les étoiles nouvelles) ; ensuite niveau suivant ou carte.
 */
export function FinNiveau({
  gagne,
  raison,
  detruites,
  campagne,
  banque,
  inde,
  onQuitter,
  onRetenir,
}: {
  gagne: boolean;
  raison: string | null;
  /** Mes cartes détruites à la fin : 0 → 3 étoiles, 1 → 2, plus → 1. */
  detruites: number;
  campagne: PartieCampagne;
  /** Carte Banque utilisée : pièces doublées à la victoire. */
  banque: boolean;
  /** Étoiles de l'Inde si elle finit en vie sur le plateau : pièces en plus (0 : sans son talent). */
  inde: number;
  onQuitter: () => void;
  /** Un pack attend d'être ouvert : on ne quitte pas encore. */
  onRetenir: (retenu: boolean) => void;
}) {
  const { jeton, dejaFini, adversaire } = campagne;
  const etoiles = etoilesDe(detruites);
  const etoilesSonnees = useRef(false);
  useEffect(() => {
    if (!gagne || etoilesSonnees.current) return;
    etoilesSonnees.current = true;
    if (obtenirDonnees().sons) sonEtoiles(etoiles, DEPART_ETOILES, ECART_ETOILES);
  }, [gagne, etoiles]);
  const recompense = recompenseNiveau(adversaire.niveau, etoiles, campagne.record);
  const article = recompense.pack ? articleParId(recompense.pack) : undefined;
  const compte = gagne && jeton !== null && etoiles > campagne.record;
  const reclamation = useRecompense(compte ? jeton.id : null, async () => {
    const r = await demanderNiveau(jeton!, etoiles, banque, inde);
    enregistrer('niveaux', r.niveau, r.ouverture);
    return r;
  });
  const libelleRecompense = [
    recompense.pieces > 0 ? `${nombre(avecTalentPieces(recompense.pieces, inde) * (banque ? FOIS_BANQUE : 1))} pièces${inde > 0 ? ' (avec le talent de l’Inde)' : ''}${banque ? ' (doublées par la carte Banque)' : ''}` : null,
    article ? article.nom : null,
  ]
    .filter(Boolean)
    .join(' et ');
  const { enAttente } = reclamation;
  // Seul un pack retient : des pièces seules n'ont rien à ouvrir.
  const retenu = enAttente && article !== undefined;
  useEffect(() => {
    onRetenir(retenu);
    return () => onRetenir(false);
  }, [retenu, onRetenir]);

  return (
    <FenetreFin
      gagne={gagne}
      icone={gagne ? (adversaire.boss ? 'couronne' : 'etoile') : 'eclat'}
      titre={gagne ? `Niveau ${adversaire.niveau} réussi !` : `Niveau ${adversaire.niveau} perdu…`}
      onQuitter={onQuitter}
      retenu={retenu}
      pack={{
        article: article?.type === 'pack' ? article : undefined,
        tirage: reclamation.pack,
        ouvert: reclamation.etat === 'ouvert',
      }}
    >
      {gagne && (
        <>
          <p className={styles.etoilesFin} aria-label={`${etoiles} étoile${etoiles > 1 ? 's' : ''} sur ${ETOILES_MAX}`}>
            {Array.from({ length: ETOILES_MAX }, (_, i) => (
              <span key={i} data-gagnee={i < etoiles || undefined} style={{ animationDelay: `${DEPART_ETOILES + i * ECART_ETOILES}s` }}>
                ★
              </span>
            ))}
          </p>
          <p className={styles.detailEtoiles}>{conseilEtoiles(detruites)}</p>
        </>
      )}
      {raison && <p>{raison}</p>}

      {compte && (
        <div className={styles.cadeau}>
          {dejaFini && reclamation.etat !== 'refusee' && <p>Nouveau record pour ce niveau !</p>}
          {reclamation.etat === 'demande' && <p>Enregistrement de la victoire…</p>}
          {(reclamation.etat === 'pret' || reclamation.etat === 'ouvert' || reclamation.etat === 'recu') && libelleRecompense && (
            <p>
              Gagné : <strong>{libelleRecompense}</strong>
            </p>
          )}
          {reclamation.etat === 'pret' && (
            <button type="button" className={styles.finBouton} onClick={reclamation.ouvrirPack} autoFocus>
              Ouvrir mon {article?.nom ?? 'pack'}
            </button>
          )}
          {reclamation.etat === 'refusee' && (
            <p className={styles.erreur} role="alert">
              {reclamation.erreur} Cette victoire ne rapporte rien.
            </p>
          )}
          {(reclamation.etat === 'erreur' || reclamation.etat === 'coupure') && (
            <>
              <p className={styles.erreur} role="alert">
                {reclamation.erreur}
                {reclamation.etat === 'coupure' && ' Nouvel essai automatique…'}
              </p>
              <button type="button" className={styles.finBouton} onClick={reclamation.reessayer} autoFocus>
                Réessayer
              </button>
            </>
          )}
        </div>
      )}
      {gagne && jeton && !compte && (
        <p className={styles.cadeau}>
          Pas mieux que votre record ({'★'.repeat(campagne.record)}) : rien de plus à gagner.
          {campagne.record < ETOILES_MAX && ' Faites mieux pour gagner les étoiles qui manquent.'}
        </p>
      )}
      {gagne && !jeton && (
        <p className={styles.cadeau}>Partie lancée hors ligne : rejouez ce niveau en ligne pour l’enregistrer.</p>
      )}

      <div className={styles.finActions}>
        {gagne && !enAttente && campagne.onSuivant && (
          <button type="button" className={styles.finBouton} onClick={campagne.onSuivant} autoFocus>
            Niveau suivant
          </button>
        )}
        {!gagne && (
          <button type="button" className={styles.finBouton} onClick={campagne.onRejouer} autoFocus>
            Réessayer
          </button>
        )}
        {!retenu && reclamation.etat !== 'ouvert' && (
          <button type="button" className={styles.quitter} onClick={onQuitter} autoFocus={gagne && !enAttente && !campagne.onSuivant}>
            Retour à la carte
          </button>
        )}
      </div>
    </FenetreFin>
  );
}
