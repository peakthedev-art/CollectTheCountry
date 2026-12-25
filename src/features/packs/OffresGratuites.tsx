import { useState } from 'react';
import { Piece } from '@/shared/Piece';
import { nombre } from '@/shared/format';
import { useEnLigne } from '@/shared/useEnLigne';
import { OFFRES, type ArticleFond } from '@/entities/marche';
import { Fond } from '@/entities/marche/Fond';
import { demanderAchat, messageErreur } from '@/entities/joueur/api';
import { depenser, enregistrer } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { OuvertureCadeau } from './OuvertureCadeau';
import styles from './OffresGratuites.module.css';

/** Offres gratuites du Marché, une fois par joueur : chacune disparaît dès qu'elle est prise. */
export function OffresGratuites() {
  const { achats } = useJoueur();
  const enLigne = useEnLigne();
  const [enCours, setEnCours] = useState(false);
  const [ouverte, setOuverte] = useState<ArticleFond | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const restantes = OFFRES.filter((o) => !achats.some((a) => a.article === o.id));

  async function prendre(offre: ArticleFond) {
    setErreur(null);
    setEnCours(true);
    try {
      // Enregistré avant l'animation : fermer la page ensuite ne fait rien perdre.
      await depenser(async () => {
        enregistrer('achats', (await demanderAchat(offre.id)).achat);
      });
      setOuverte(offre);
    } catch (e) {
      setErreur(messageErreur(e, 'Connexion impossible : le cadeau demande le serveur.'));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
      {restantes.length > 0 && (
        <section className={styles.offres} aria-label="Offres gratuites">
          <ul>
            {restantes.map((o) => (
              <li key={o.id} className={styles.offre}>
                <div className={styles.apercu}>
                  <Fond id={o.id} apercu />
                </div>
                <div className={styles.corps}>
                  <h2>
                    {o.offre?.titre} <span className={styles.gratuit}>Gratuit</span>
                  </h2>
                  <p>
                    Le fond du site « {o.nom} »
                    {o.offre?.pieces !== undefined && (
                      <>
                        {' '}
                        et{' '}
                        <strong>
                          {nombre(o.offre.pieces)} <Piece />
                        </strong>
                      </>
                    )}
                    .
                  </p>
                  <button type="button" className={styles.prendre} disabled={enCours || !enLigne} onClick={() => void prendre(o)} aria-label={`Prendre : ${o.offre?.titre}`}>
                    Prendre
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {erreur && (
            <p className={styles.erreur} role="alert">
              {erreur}
            </p>
          )}
        </section>
      )}
      {ouverte && <OuvertureCadeau offre={ouverte} onFermer={() => setOuverte(null)} />}
    </>
  );
}
