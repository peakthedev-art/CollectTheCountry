const CLE = 'ctc-rechargement';
/** Pas deux rechargements automatiques en moins d'une minute : la page ne doit pas tourner en boucle. */
const DELAI = 60_000;

export function peutRecharger(): boolean {
  try {
    return navigator.onLine && Date.now() - Number(sessionStorage.getItem(CLE) ?? 0) > DELAI;
  } catch {
    return false;
  }
}

/** Oublie les fichiers du site gardés par le service worker, puis recharge. La sauvegarde du joueur n'est pas touchée. */
export async function rechargerANeuf(): Promise<void> {
  try {
    sessionStorage.setItem(CLE, String(Date.now()));
    for (const cle of await caches.keys()) await caches.delete(cle);
    await (await navigator.serviceWorker.getRegistration())?.update();
  } catch {
    // Stockage ou service worker refusé : recharger suffit.
  }
  window.location.reload();
}
