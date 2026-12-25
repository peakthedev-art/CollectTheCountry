import { useEffect, useState } from 'react';
import { textePerteTrophees } from '@/entities/marche/trophees';
import { defaiteARenvoyer, solderPartieAbandonnee } from '@/entities/joueur/defaites';
import { copiesIllisibles, sauvegardeIllisible } from '@/entities/joueur/store';
import { useVersionDepassee } from '@/entities/joueur/miseAJour';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { telecharger } from '@/shared/telecharger';
import styles from './Mise.module.css';

/** Délai entre deux renvois d'une défaite que la connexion a empêché d'enregistrer. */
const RENVOI = 10_000;

/** Avis : nouvelle version en ligne, sauvegarde illisible mise de côté, partie laissée en cours comptée comme perdue. */
export function Avis() {
  useJoueur();
  const depassee = useVersionDepassee();
  const [perte, setPerte] = useState<string | null>(null);
  const [illisibleVue, setIllisibleVue] = useState(false);

  // Une partie contre le bot laissée en cours (page rechargée ou fermée) compte comme une défaite ;
  // une défaite que la connexion a empêché d'enregistrer est renvoyée jusqu'à ce qu'elle passe.
  useEffect(() => {
    const solder = () =>
      void solderPartieAbandonnee().then((r) => {
        if (r) setPerte(textePerteTrophees(r.trophees, r.avant));
      });
    const renvoyer = () => {
      if (defaiteARenvoyer()) solder();
    };
    solder();
    const minuteur = window.setInterval(renvoyer, RENVOI);
    window.addEventListener('online', renvoyer);
    return () => {
      window.clearInterval(minuteur);
      window.removeEventListener('online', renvoyer);
    };
  }, []);

  const illisible = illisibleVue ? null : sauvegardeIllisible();
  if (!illisible && !perte && !depassee) return null;
  return (
    <div className={styles.avis}>
      {depassee && (
        <div className={styles.alerte} role="status">
          <p>
            <strong>Une nouvelle version du jeu est en ligne.</strong> Rechargez la page pour continuer avec les bons comptes.
          </p>
          <button type="button" onClick={() => window.location.reload()}>
            Recharger
          </button>
        </div>
      )}
      {illisible && (
        <div className={styles.alerte} role="alert">
          <p>
            <strong>Votre sauvegarde n’a pas pu être lue en entier.</strong>{' '}
            {illisible === 'gardee'
              ? 'Elle est gardée à part dans ce navigateur : rien n’est effacé. Si vous avez un fichier exporté, importez-le depuis votre profil.'
              : 'Elle n’a pas pu être mise de côté : pour ne pas l’écraser, rien de nouveau ne sera enregistré dans cet onglet.'}
          </p>
          {illisible === 'gardee' && (
            <button
              type="button"
              onClick={() => {
                const copie = copiesIllisibles().at(-1);
                if (copie) telecharger(copie.texte, 'collect-the-country-sauvegarde-illisible.txt', 'text/plain');
              }}
            >
              Télécharger la copie
            </button>
          )}
          <button type="button" onClick={() => setIllisibleVue(true)}>
            Fermer
          </button>
        </div>
      )}
      {perte && (
        <div className={styles.alerte} role="status">
          <p>
            <strong>Défaite enregistrée.</strong> Votre dernier combat a été perdu ou quitté avant la fin : {perte}.
          </p>
          <button type="button" onClick={() => setPerte(null)}>
            Fermer
          </button>
        </div>
      )}
    </div>
  );
}
