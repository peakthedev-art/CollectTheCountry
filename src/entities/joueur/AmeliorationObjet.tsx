import { useState } from 'react';
import { AMELIORATIONS, effetDe, ETOILES_OBJET_MAX, EtoilesObjet, type CarteObjet } from '@/entities/pays';
import { Confirmation } from '@/shared/Confirmation';
import { Piece } from '@/shared/Piece';
import { nombre, pluriel } from '@/shared/format';
import { sonRenfort } from '@/shared/sons';
import { useEnLigne } from '@/shared/useEnLigne';
import { demanderAmelioration, ErreurJeu, messageErreur } from './api';
import { soldePieces } from './collection';
import { depenser, enregistrerAmelioration, obtenirDonnees } from './store';
import { useJoueur } from './useJoueur';
import styles from './AmeliorationObjet.module.css';

/** Étoiles d'un objet sur sa page : l'effet de chaque niveau, et de quoi passer au suivant. */
export function AmeliorationObjet({ objet, etoiles, doublons }: { objet: CarteObjet; etoiles: number; doublons: number }) {
  const solde = soldePieces(useJoueur());
  const enLigne = useEnLigne();
  const [aConfirmer, setAConfirmer] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<{ type: 'erreur' | 'succes'; texte: string } | null>(null);

  const cout = AMELIORATIONS[etoiles];
  const suivante = etoiles + 1;
  const manqueDoublons = cout ? Math.max(0, cout.doublons - doublons) : 0;
  const manquePieces = cout ? Math.max(0, cout.pieces - solde) : 0;

  async function ameliorer() {
    setAConfirmer(false);
    setMessage(null);
    setEnCours(true);
    try {
      const etoilesGagnees = await depenser(async () => {
        const { amelioration } = await demanderAmelioration(objet.id);
        if (!enregistrerAmelioration(amelioration)) {
          throw new ErreurJeu('Un des doublons vient d’être recyclé : réessayez. Rien n’a été dépensé.', 'doublons');
        }
        return amelioration.etoiles;
      });
      if (obtenirDonnees().sons) sonRenfort();
      setMessage({ type: 'succes', texte: `${objet.nom} passe à ${pluriel(etoilesGagnees, 'étoile')} !` });
    } catch (e) {
      setMessage({ type: 'erreur', texte: messageErreur(e, 'Connexion impossible : améliorer demande le serveur. Rien n’a été dépensé.') });
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section className={styles.amelioration} aria-labelledby="titre-amelioration">
      <h3 id="titre-amelioration">Étoiles</h3>
      <ol className={styles.niveaux}>
        {Array.from({ length: ETOILES_OBJET_MAX + 1 }, (_, n) => (
          <li key={n} data-etoiles={n} data-etat={n === etoiles ? 'actuel' : n < etoiles ? 'passe' : undefined}>
            <EtoilesObjet etoiles={n} className={styles.etoiles} />
            <span>
              {effetDe(objet.id, n)}
              {n === etoiles && <strong> Niveau actuel</strong>}
            </span>
          </li>
        ))}
      </ol>

      {cout ? (
        <div className={styles.suivante}>
          <p>
            Passer à {pluriel(suivante, 'étoile')} :
            <span data-manque={manquePieces > 0 || undefined}>
              {nombre(cout.pieces)} <Piece />
              {manquePieces > 0 && <small> il en manque {nombre(manquePieces)}</small>}
            </span>
            <span data-manque={manqueDoublons > 0 || undefined}>
              {doublons} / {cout.doublons} doublons
              {manqueDoublons > 0 && <small> il en manque {manqueDoublons}</small>}
            </span>
          </p>
          <button
            type="button"
            className={styles.ameliorer}
            disabled={manqueDoublons > 0 || manquePieces > 0 || enCours || !enLigne}
            onClick={() => setAConfirmer(true)}
          >
            {enCours ? 'Amélioration…' : 'Améliorer'}
          </button>
        </div>
      ) : (
        <p className={styles.maximum}>Cet objet a toutes ses étoiles.</p>
      )}
      {message && (
        <p className={message.type === 'erreur' ? styles.erreur : styles.succes} role={message.type === 'erreur' ? 'alert' : 'status'}>
          {message.texte}
        </p>
      )}

      {aConfirmer && cout && (
        <Confirmation
          titre={`Passer ${objet.nom} à ${pluriel(suivante, 'étoile')} ?`}
          libelleConfirmer={`Améliorer pour ${nombre(cout.pieces)} pièces`}
          onConfirmer={() => void ameliorer()}
          onAnnuler={() => setAConfirmer(false)}
        >
          <p>
            {cout.doublons} doublons seront sacrifiés et {nombre(cout.pieces)} pièces dépensées, sans retour possible. Vous gardez
            votre carte.
          </p>
        </Confirmation>
      )}
    </section>
  );
}
