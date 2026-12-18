import { useEffect, useRef, useState } from 'react';
import { carteParId, type RareteMutation } from '@/entities/pays';
import { articleParId, recompenseNiveau, SKIN_DEFAUT } from '@/entities/marche';
import { OuverturePack, type CarteTiree } from '@/entities/marche/OuverturePack';
import { demanderNiveau, ErreurJeu } from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { enregistrerNiveau, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { nombre } from '@/shared/format';
import type { PartieCampagne } from './Partie';
import styles from './Partie.module.css';

/** Fin d'un niveau de campagne : récompense de la première victoire, puis niveau suivant ou carte. */
export function FinNiveau({
  gagne,
  raison,
  campagne,
  onQuitter,
}: {
  gagne: boolean;
  raison: string | null;
  campagne: PartieCampagne;
  onQuitter: () => void;
}) {
  const { niveau } = campagne.adversaire;
  const recompense = recompenseNiveau(niveau);
  const pack = recompense.pack ? articleParId(recompense.pack) : undefined;
  const dialogue = useRef<HTMLDialogElement>(null);
  const { skinPack } = useJoueur();
  const aRecompenser = gagne && !campagne.dejaFini && campagne.jeton !== null;
  const [etat, setEtat] = useState<'attente' | 'demande' | 'ouvert' | 'recu'>('attente');
  const [cartes, setCartes] = useState<{ cartes: CarteTiree[] | null; mutation: RareteMutation | null } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const d = dialogue.current;
    if (etat === 'ouvert') {
      d?.close();
      return;
    }
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, [etat]);

  async function recuperer() {
    if (!campagne.jeton) return;
    setErreur(null);
    setEtat('demande');
    try {
      const d = obtenirDonnees();
      const avant = paysPossedes(d.ouvertures);
      const r = await demanderNiveau({ partie: campagne.jeton, niveaux: d.niveaux });
      enregistrerNiveau(r.niveau, r.ouverture);
      if (!r.ouverture) {
        setEtat('recu');
        return;
      }
      const tirees = r.ouverture.cartes.flatMap((id) => {
        const carte = carteParId(id);
        if (!carte) return [];
        const nouvelle = !avant.has(id);
        avant.add(id);
        return [{ pays: carte, nouvelle }];
      });
      setCartes({ cartes: tirees, mutation: r.mutation });
      setEtat('ouvert');
    } catch (e) {
      setEtat('attente');
      setErreur(
        e instanceof ErreurJeu && e.code === 'reseau'
          ? 'Connexion impossible : réessayez dans un instant.'
          : e instanceof Error
            ? e.message
            : 'Une erreur inattendue est survenue.',
      );
    }
  }

  const libelleRecompense = `${nombre(recompense.pieces)} pièces${pack ? ` et ${pack.nom}` : ''}`;
  const recue = !aRecompenser || etat === 'recu';

  return (
    <>
      <dialog
        ref={dialogue}
        className={styles.fin}
        data-gagne={gagne}
        aria-labelledby="titre-fin-niveau"
        onCancel={(e) => {
          e.preventDefault();
          onQuitter();
        }}
      >
        <p className={styles.finEmoji} aria-hidden="true">
          {gagne ? (campagne.adversaire.boss ? '👑' : '⭐') : '💥'}
        </p>
        <h2 id="titre-fin-niveau">
          {gagne ? `Niveau ${niveau} réussi !` : `Niveau ${niveau} perdu…`}
        </h2>
        {raison && <p>{raison}</p>}

        {aRecompenser && etat !== 'recu' && (
          <div className={styles.cadeau}>
            <p>
              Récompense : <strong>{libelleRecompense}</strong>
            </p>
            <button
              type="button"
              className={styles.finBouton}
              onClick={() => void recuperer()}
              disabled={etat === 'demande'}
              autoFocus
            >
              {etat === 'demande' ? 'Ouverture…' : 'Récupérer ma récompense'}
            </button>
          </div>
        )}
        {aRecompenser && etat === 'recu' && <p className={styles.cadeau}>{libelleRecompense} gagnés.</p>}
        {gagne && campagne.dejaFini && (
          <p className={styles.cadeau}>Niveau déjà réussi : sa récompense n’est donnée qu’une fois.</p>
        )}
        {gagne && !campagne.dejaFini && !campagne.jeton && (
          <p className={styles.cadeau}>Partie lancée hors ligne : rejouez ce niveau en ligne pour sa récompense.</p>
        )}
        {erreur && (
          <p className={styles.erreur} role="alert">
            {erreur}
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
          <button
            type="button"
            className={styles.quitter}
            onClick={onQuitter}
            autoFocus={gagne && recue && !campagne.onSuivant}
          >
            Retour à la carte
          </button>
        </div>
      </dialog>

      {etat === 'ouvert' && cartes && pack?.type === 'pack' && (
        <OuverturePack
          cartes={cartes.cartes}
          mutation={cartes.mutation}
          nombreCartes={pack.cartes}
          rarete={pack.rarete}
          skin={skinPack ?? SKIN_DEFAUT}
          onFermer={() => setEtat('recu')}
        />
      )}
    </>
  );
}
