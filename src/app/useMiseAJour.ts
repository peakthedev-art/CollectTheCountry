import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { abonnerVersion, pageRetenue, verifierVersion, versionAttendue } from '@/entities/joueur/miseAJour';
import { sauvegardeIllisible } from '@/entities/joueur/store';
import { peutRecharger, rechargerANeuf } from './recharger';

/** Une question au serveur toutes les 5 minutes, et à chaque retour sur l'onglet. */
const VERIFICATION = 5 * 60_000;
/** Sans clic, touche ni défilement depuis ce temps, recharger ne dérange personne. */
const INACTIVITE = 15_000;
/** Le site vient de s'ouvrir : le joueur n'a encore rien commencé. */
const DEMARRAGE = 5_000;

const GESTES = ['pointerdown', 'keydown', 'wheel', 'touchmove', 'scroll'] as const;

/** Rien en cours qui serait perdu : combat, pack, fenêtre, échange avec le serveur, texte en train d'être écrit. */
function pageLibre(): boolean {
  return (
    !pageRetenue() &&
    !document.querySelector('dialog[open]') &&
    !document.activeElement?.matches('input:not([type="checkbox"], [type="radio"]), textarea, select') &&
    // Sauvegarde qui n'a pas pu être mise de côté : elle ne vit plus que dans cet onglet.
    sauvegardeIllisible() !== 'bloquee'
  );
}

/**
 * Une nouvelle version est en ligne : la page se recharge toute seule, dès que cela ne se voit pas
 * (site tout juste ouvert, onglet caché, changement de page) ou que le joueur ne fait plus rien.
 */
export function useMiseAJour(): void {
  const { pathname } = useLocation();
  const essayer = useRef<(tranquille: boolean) => void>(() => undefined);

  useEffect(() => {
    let dernierGeste = performance.now();
    let aFait = false;
    let enRoute = false;
    const recharger = (tranquille: boolean) => {
      if (enRoute || versionAttendue() === null || !tranquille || !pageLibre() || !peutRecharger()) return;
      enRoute = true;
      void rechargerANeuf();
    };
    essayer.current = recharger;
    const geste = () => {
      dernierGeste = performance.now();
      aFait = true;
    };
    const auCalme = () =>
      document.hidden || (!aFait && performance.now() < DEMARRAGE) || performance.now() - dernierGeste > INACTIVITE;
    const verifier = () => void verifierVersion().then(() => recharger(auCalme()));
    const surVisibilite = () => {
      if (document.hidden) recharger(true);
      else verifier();
    };
    verifier();
    const periodique = window.setInterval(() => {
      if (!document.hidden) verifier();
    }, VERIFICATION);
    const attente = window.setInterval(() => recharger(auCalme()), 1000);
    const oublier = abonnerVersion(() => recharger(auCalme()));
    document.addEventListener('visibilitychange', surVisibilite);
    window.addEventListener('pageshow', surVisibilite);
    window.addEventListener('online', verifier);
    for (const g of GESTES) window.addEventListener(g, geste, { passive: true, capture: true });
    return () => {
      window.clearInterval(periodique);
      window.clearInterval(attente);
      oublier();
      document.removeEventListener('visibilitychange', surVisibilite);
      window.removeEventListener('pageshow', surVisibilite);
      window.removeEventListener('online', verifier);
      for (const g of GESTES) window.removeEventListener(g, geste, { capture: true });
    };
  }, []);

  // Changement de page : le site se recharge directement sur la nouvelle.
  const precedente = useRef(pathname);
  useEffect(() => {
    if (precedente.current === pathname) return;
    precedente.current = pathname;
    essayer.current(true);
  }, [pathname]);
}
