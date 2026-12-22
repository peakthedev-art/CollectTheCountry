/**
 * Partie classée jouée en ce moment, dans cet onglet ou un autre. L'onglet qui joue tient un verrou du
 * navigateur (Web Locks), rendu tout seul s'il est fermé, rechargé ou s'il plante.
 */
const VERROU = 'collect-the-country-partie';

const verrous = (): LockManager | undefined => (typeof navigator === 'undefined' ? undefined : navigator.locks);

/** Prend le verrou jusqu'à l'appel de la fonction renvoyée. */
export function tenirPartieActive(): () => void {
  let liberer: () => void = () => undefined;
  const fin = new Promise<void>((ok) => {
    liberer = ok;
  });
  void verrous()
    ?.request(VERROU, () => fin)
    .catch(() => undefined);
  return liberer;
}

/** Une partie classée est-elle en cours dans un onglet ? (Sans Web Locks, très vieux navigateur : non.) */
export async function partieActive(): Promise<boolean> {
  const locks = verrous();
  if (!locks) return false;
  const pris = () => locks.request(VERROU, { ifAvailable: true }, (verrou) => verrou === null);
  try {
    if (!(await pris())) return false;
    // Page tout juste rechargée : son ancien verrou peut mettre un instant à être rendu.
    await new Promise((ok) => window.setTimeout(ok, 500));
    return await pris();
  } catch {
    return false;
  }
}
