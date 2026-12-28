import { useState } from 'react';
import { coutEtoile, effetEtoiles, EtoilesObjet, etoilesMaxDe, type CarteObjet, type Pays } from '@/entities/pays';
import { Confirmation } from '@/shared/Confirmation';
import { Piece } from '@/shared/Piece';
import { nombre, pluriel } from '@/shared/format';
import { useEnLigne } from '@/shared/useEnLigne';
import { AnimationEtoile } from './AnimationEtoile';
import { demanderAmelioration, ErreurJeu, messageErreur } from './api';
import { soldePieces } from './collection';
import { depenser, enregistrerAmelioration } from './store';
import { useJoueur } from './useJoueur';
import styles from './AmeliorationCarte.module.css';

/** Étoiles d'un objet ou d'une Ultime sur sa page : l'effet de chaque niveau, et de quoi passer au suivant. */
export function AmeliorationCarte({ carte, etoiles, doublons }: { carte: CarteObjet | Pays; etoiles: number; doublons: number }) {
  const solde = soldePieces(useJoueur());
  const enLigne = useEnLigne();
  const [aConfirmer, setAConfirmer] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  /** Étoiles que la carte vient d'atteindre : l'animation est à l'écran. */
  const [atteintes, setAtteintes] = useState<number | null>(null);

  const max = etoilesMaxDe(carte.id);
  const cout = coutEtoile(carte.id, etoiles);
  const suivante = etoiles + 1;
  const manqueDoublons = cout ? Math.max(0, cout.doublons - doublons) : 0;
  const manquePieces = cout ? Math.max(0, cout.pieces - solde) : 0;

  async function ameliorer() {
    setAConfirmer(false);
    setErreur(null);
    setEnCours(true);
    try {
      const etoilesGagnees = await depenser(async () => {
        const { amelioration } = await demanderAmelioration(carte.id);
        if (!enregistrerAmelioration(amelioration)) {
          throw new ErreurJeu('Un des doublons vient d’être recyclé : réessayez. Rien n’a été dépensé.', 'doublons');
        }
        return amelioration.etoiles;
      });
      setAtteintes(etoilesGagnees);
    } catch (e) {
      setErreur(messageErreur(e, 'Connexion impossible : améliorer demande le serveur. Rien n’a été dépensé.'));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section className={styles.amelioration} aria-labelledby="titre-amelioration">
      <h3 id="titre-amelioration">Étoiles</h3>
      <ol className={styles.niveaux}>
        {Array.from({ length: max + 1 }, (_, n) => (
          <li key={n} data-etoiles={n} data-etat={n === etoiles ? 'actuel' : n < etoiles ? 'passe' : undefined}>
            <EtoilesObjet etoiles={n} max={max} className={styles.etoiles} />
            <span>
              {effetEtoiles(carte.id, n)}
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
              {doublons} / {pluriel(cout.doublons, 'doublon')}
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
        <p className={styles.maximum}>Cette carte a toutes ses étoiles.</p>
      )}
      {erreur && (
        <p className={styles.erreur} role="alert">
          {erreur}
        </p>
      )}
      {atteintes !== null && <AnimationEtoile carte={carte} etoiles={atteintes} onFermer={() => setAtteintes(null)} />}

      {aConfirmer && cout && (
        <Confirmation
          titre={`Passer ${carte.nom} à ${pluriel(suivante, 'étoile')} ?`}
          libelleConfirmer={`Améliorer pour ${nombre(cout.pieces)} pièces`}
          onConfirmer={() => void ameliorer()}
          onAnnuler={() => setAConfirmer(false)}
        >
          <p>
            {cout.doublons > 1 ? `${cout.doublons} doublons seront sacrifiés` : 'Un doublon sera sacrifié'} et {nombre(cout.pieces)} pièces dépensées, sans retour possible. Vous gardez
            votre carte.
          </p>
        </Confirmation>
      )}
    </section>
  );
}
