import { useCallback, useSyncExternalStore } from 'react';

export function useMediaQuery(requete: string): boolean {
  const abonner = useCallback(
    (rappel: () => void) => {
      const mq = window.matchMedia(requete);
      mq.addEventListener('change', rappel);
      return () => {
        mq.removeEventListener('change', rappel);
      };
    },
    [requete],
  );
  return useSyncExternalStore(
    abonner,
    () => window.matchMedia(requete).matches,
    () => false,
  );
}
