import { useEffect, useRef, useState } from 'react';
import { carteParId, type RareteMutation } from '@/entities/pays';
import { articleParId, ETOILES_MAX, etoilesDe, recompenseNiveau, SKIN_DEFAUT } from '@/entities/marche';
import { OuverturePack, type CarteTiree } from '@/entities/marche/OuverturePack';
import { demanderNiveau, ErreurJeu } from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { enregistrerNiveau, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { nombre } from '@/shared/format';
import type { PartieCampagne } from './Partie';
import styles from './Partie.module.css';

/**
 * Fin d'un niveau de campagne : étoiles, récompense de la première victoire (ou nouveau record
 * d'étoiles enregistré de lui-même), puis niveau suivant ou carte.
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
  const etoiles = etoilesDe(detruites);
  const nouveauRecord = gagne && campagne.dejaFini && campagne.jeton !== null && etoiles > campagne.record;
  const [record, setRecord] = useState<'envoi' | 'ok' | 'erreur'>('envoi');
  const { niveau } = campagne.adversaire;
  const recompense = recompenseNiveau(niveau);
  const pack = recompense.pack ? articleParId(recompense.pack) : undefined;
  const dialogue = useRef<HTMLDialogElement>(null);
  const { skinPack } = useJoueur();
  const aRecompenser = gagne && !campagne.dejaFini && campagne.jeton !== null;
  const [etat, setEtat] = useState<'attente' | 'demande' | 'ouvert' | 'recu'>('attente');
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

  // Victoire rejouée avec plus d'étoiles : le record s'enregistre sans clic (ni pièces, ni pack).
  useEffect(() => {
    if (!nouveauRecord || !campagne.jeton) return;
    let actif = true;
    const jeton = campagne.jeton;
    demanderNiveau({ partie: jeton, niveaux: obtenirDonnees().niveaux, etoiles })
      .then((r) => {
        enregistrerNiveau(r.niveau, null);
        if (actif) setRecord('ok');
      })
      .catch(() => {
        if (actif) setRecord('erreur');
      });
    return () => {
      actif = false;
    };
  }, [nouveauRecord, campagne.jeton, etoiles]);

  async function recuperer() {
    if (!campagne.jeton) return;
    setErreur(null);
    setEtat('demande');
    try {
      const d = obtenirDonnees();
      const avant = paysPossedes(d.ouvertures);
      const r = await demanderNiveau({ partie: campagne.jeton, niveaux: d.niveaux, etoiles });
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
        {gagne && (
          <p className={styles.etoilesFin} aria-label={`${etoiles} étoile${etoiles > 1 ? 's' : ''} sur ${ETOILES_MAX}`}>
            {Array.from({ length: ETOILES_MAX }, (_, i) => (
              <span key={i} data-gagnee={i < etoiles || undefined} style={{ animationDelay: `${0.25 + i * 0.3}s` }}>
                ★
              </span>
            ))}
          </p>
        )}
        {gagne && (
          <p className={styles.detailEtoiles}>
            {detruites === 0
              ? 'Aucune carte détruite : score parfait !'
              : `${detruites} carte${detruites > 1 ? 's' : ''} détruite${detruites > 1 ? 's' : ''} : ${
                  detruites === 1 ? '0 détruite pour 3 étoiles' : '1 détruite au plus pour 2 étoiles'
                }.`}
          </p>
        )}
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
        {nouveauRecord && (
          <p className={styles.cadeau}>
            Nouveau record pour ce niveau !
            {record === 'envoi' && ' Enregistrement…'}
            {record === 'erreur' && ' Connexion impossible : record non enregistré.'}
          </p>
        )}
        {gagne && campagne.dejaFini && !nouveauRecord && (
          <p className={styles.cadeau}>
            Niveau déjà réussi ({'★'.repeat(campagne.record)}) : sa récompense n’est donnée qu’une fois.
          </p>
        )}
        {gagne && !campagne.jeton && (
          <p className={styles.cadeau}>Partie lancée hors ligne : rejouez ce niveau en ligne pour l’enregistrer.</p>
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
