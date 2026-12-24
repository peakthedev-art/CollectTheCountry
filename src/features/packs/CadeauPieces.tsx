import { useState } from 'react';
import page from '@/shared/Page.module.css';
import { Icone } from '@/shared/Icone';
import { Piece } from '@/shared/Piece';
import { nombre } from '@/shared/format';
import { sonPieces } from '@/shared/sons';
import { useEnLigne } from '@/shared/useEnLigne';
import { CADEAU_PIECES } from '@/entities/marche';
import { demanderAchat, messageErreur } from '@/entities/joueur/api';
import { depenser, enregistrer, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import styles from './RecompenseDuJour.module.css';

/** Offre gratuite de pièces, une fois par joueur : une fois prise, elle n'est plus là à la visite suivante. */
export function CadeauPieces() {
  const pris = useJoueur().achats.some((a) => a.article === CADEAU_PIECES.id);
  const enLigne = useEnLigne();
  const [dejaPris] = useState(pris);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function prendre() {
    setErreur(null);
    setEnCours(true);
    try {
      await depenser(async () => {
        enregistrer('achats', (await demanderAchat(CADEAU_PIECES.id)).achat);
      });
      if (obtenirDonnees().sons) sonPieces();
    } catch (e) {
      setErreur(messageErreur(e, 'Connexion impossible : le cadeau demande le serveur.'));
    } finally {
      setEnCours(false);
    }
  }

  if (dejaPris) return null;
  return (
    <section className={`${page.encart} ${styles.encart}`} aria-labelledby="titre-cadeau">
      <div className={styles.scene}>
        <Icone nom="banque" taille="clamp(90px, 22vw, 130px)" />
      </div>
      <div className={styles.texte}>
        <h2 id="titre-cadeau">
          {nombre(CADEAU_PIECES.pieces)} <Piece /> offertes <span className={styles.gratuit}>Gratuit</span>
        </h2>
        {pris ? (
          <p className={styles.resultat} role="status">
            <strong>+{nombre(CADEAU_PIECES.pieces)} pièces</strong> ajoutées à votre solde !
          </p>
        ) : (
          <>
            <p className={styles.doux}>Un cadeau à prendre une seule fois, à dépenser comme vous voulez.</p>
            <button type="button" className={styles.ouvrir} onClick={() => void prendre()} disabled={enCours || !enLigne}>
              {enCours ? 'Récupération…' : 'Récupérer gratuitement'}
            </button>
          </>
        )}
        {erreur && (
          <p className={styles.erreur} role="alert">
            {erreur}
          </p>
        )}
      </div>
    </section>
  );
}
