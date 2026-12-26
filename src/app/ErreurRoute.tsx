import { useEffect, useState } from 'react';
import { useRouteError } from 'react-router-dom';
import { VERSION } from '@/shared/version';
import { peutRecharger, rechargerANeuf } from './recharger';
import styles from './Mise.module.css';

/** Fichier de la page introuvable (messages de Chrome, Firefox et Safari, puis de Vite pour les styles). */
const fichierManquant = (erreur: unknown): boolean =>
  erreur instanceof Error &&
  /dynamically imported module|importing a module script failed|unable to preload css/i.test(erreur.message);

/**
 * Page affichée si une page ne peut pas se charger. Fichier manquant (nouvelle version mise en ligne entre-temps) :
 * le site se recharge d'abord une fois tout seul.
 */
export function ErreurRoute() {
  const erreur = useRouteError();
  const horsLigne = typeof navigator !== 'undefined' && !navigator.onLine;
  const [automatique] = useState(() => fichierManquant(erreur) && peutRecharger());
  useEffect(() => {
    if (erreur) console.error(erreur);
    if (automatique) void rechargerANeuf();
  }, [erreur, automatique]);

  if (automatique) {
    return (
      <main className={styles.contenu}>
        <p role="status">Mise à jour de la page…</p>
      </main>
    );
  }
  return (
    <main className={styles.contenu}>
      <h1>Page indisponible</h1>
      <p>
        {horsLigne
          ? 'Vous êtes hors ligne et cette page n’a pas encore été enregistrée sur cet appareil.'
          : 'Une erreur est survenue en chargeant cette page. Votre collection n’est pas touchée.'}
      </p>
      {!horsLigne && (
        <p>
          <button type="button" onClick={() => void rechargerANeuf()}>
            Réessayer
          </button>
        </p>
      )}
      <p>
        <a href="/">Revenir à l’accueil</a>
      </p>
      {!horsLigne && (
        <p>
          <small>
            Détail à transmettre : version {VERSION}, {erreur instanceof Error ? erreur.message : 'erreur inconnue'}
          </small>
        </p>
      )}
    </main>
  );
}
