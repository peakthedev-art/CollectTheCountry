import { useRouteError } from 'react-router-dom';
import styles from './Mise.module.css';

/** Page affichée si une page ne peut pas se charger (souvent : hors ligne avant la mise en cache). */
export function ErreurRoute() {
  const erreur = useRouteError();
  const horsLigne = typeof navigator !== 'undefined' && !navigator.onLine;
  if (erreur) console.error(erreur);
  return (
    <main className={styles.contenu}>
      <h1>Page indisponible</h1>
      <p>
        {horsLigne
          ? 'Vous êtes hors ligne et cette page n’a pas encore été enregistrée sur cet appareil.'
          : 'Une erreur est survenue en chargeant cette page.'}
      </p>
      <p>
        <a href="/">Revenir à l’accueil</a>
      </p>
    </main>
  );
}
