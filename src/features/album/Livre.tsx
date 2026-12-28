import { memo, useCallback, useDeferredValue, useEffect, useRef, useState, type ReactNode } from 'react';
import { Embleme } from '@/shared/Logo';
import { sonLivre, sonPage } from '@/shared/sons';
import { retenirPage } from '@/entities/joueur/miseAJour';
import { obtenirDonnees } from '@/entities/joueur/store';
import styles from './Album.module.css';

type Tour = { de: number; vers: number; sens: 'suivant' | 'precedent' };

/** Vue (page seule ou double page) où se trouve une page, d'après sa clé ; la première à défaut. */
function vueDeCle<P>(vues: readonly P[][], cle: (p: P) => string | null, cherchee: string): number {
  return Math.max(0, vues.findIndex((v) => v.some((p) => cle(p) === cherchee)));
}
const cleDeVue = <P,>(vue: P[] | undefined, cle: (p: P) => string | null) => vue?.map(cle).find((c) => c !== null) ?? '';

/** Rendu gardé tant que la page ne change pas : tourner une page ne redessine aucune carte. */
const Contenu = memo(function Contenu({ page, rendre, aller }: { page: unknown; rendre: (p: never, aller: (cle: string) => void) => ReactNode; aller: (cle: string) => void }) {
  return rendre(page as never, aller);
});

/** Couche d'une page : préparée dessous, visible, ou feuille qui tourne au-dessus (avec son animation). */
type Couche = { etat: 'prete' | 'visible' | 'feuille'; classe?: string; derniere?: boolean };

/** Couche de la page `i` de la vue `v`. En double page, la feuille part d'un côté puis se pose de l'autre. */
function coucheDe(v: number, i: number, courant: number, tour: Tour | null, double: boolean): Couche {
  if (!tour) return { etat: v === courant ? 'visible' : 'prete' };
  const { de, vers, sens } = tour;
  if (v !== de && v !== vers) return { etat: 'prete' };
  const suivant = sens === 'suivant';
  if (!double) {
    if (suivant) return v === de ? { etat: 'feuille', classe: styles.sortieSeule, derniere: true } : { etat: 'visible' };
    return v === vers ? { etat: 'feuille', classe: styles.entreeSeule, derniere: true } : { etat: 'visible' };
  }
  const part = suivant ? 1 : 0;
  if (v === de) return i === part ? { etat: 'feuille', classe: suivant ? styles.sortieSuivant : styles.sortiePrecedent } : { etat: 'visible' };
  return i === part ? { etat: 'visible' } : { etat: 'feuille', classe: suivant ? styles.entreeSuivant : styles.entreePrecedent, derniere: true };
}

type Props<P> = {
  /** Ce qui est visible d'un coup : 1 page sur téléphone, 2 en double page. */
  vues: P[][];
  double: boolean;
  /** Identité stable d'une page, pour garder la position quand on passe de 1 à 2 pages (null : page blanche). */
  cle: (p: P) => string | null;
  /** Contenu d'une page (fonction stable, à garder avec useCallback) ; `aller` ouvre le livre à la page de cette clé. */
  rendre: (p: P, aller: (cle: string) => void) => ReactNode;
  /** Page où le livre est déjà ouvert à l'arrivée ; null : il est fermé, sur sa couverture. */
  depart: string | null;
  onglets: readonly { cle: string; nom: string; actif: (vue: P[] | undefined) => boolean }[];
  /** Reliure bleue de l'album puzzle, verte de celui des capitales ; absente : rouge de l'album principal. */
  couleur?: 'puzzles' | 'capitales';
  sousTitre: string;
  onTourner?: () => void;
};

/** Livre relié : couverture qui s'ouvre, pages qui tournent (boutons, clavier, doigt) et onglets. */
export function Livre<P>({ vues, double, cle, rendre, depart, onglets, couleur, sousTitre, onTourner }: Props<P>) {
  const [livre, setLivre] = useState<'ferme' | 'ouverture' | 'ouvert'>(depart === null ? 'ferme' : 'ouvert');
  const [ancre, setAncre] = useState(depart ?? '');
  const [tour, setTour] = useState<Tour | null>(null);
  const toucher = useRef<{ x: number; y: number } | null>(null);
  const minuteurCouverture = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => window.clearTimeout(minuteurCouverture.current);
  }, []);

  // Livre ouvert : une mise à jour du site ne le referme pas, elle attend la page suivante.
  useEffect(() => {
    if (livre === 'ferme') return;
    return retenirPage();
  }, [livre]);

  /** Ouvre le livre ; un minuteur termine l'ouverture si l'événement de fin d'animation n'arrive pas. */
  function ouvrirLivre() {
    if (livre !== 'ferme') {
      window.clearTimeout(minuteurCouverture.current);
      setLivre('ouvert');
      return;
    }
    setLivre('ouverture');
    if (obtenirDonnees().sons) sonLivre();
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    minuteurCouverture.current = window.setTimeout(() => setLivre('ouvert'), reduit ? 400 : 1600);
  }

  const courant = vueDeCle(vues, cle, ancre);

  function aller(vers: number) {
    // Un clic pendant une animation la termine aussitôt.
    const depart = tour ? tour.vers : courant;
    if (vers < 0 || vers >= vues.length || vers === depart) {
      if (tour) terminer(tour.vers);
      return;
    }
    onTourner?.();
    if (obtenirDonnees().sons) sonPage();
    setTour({ de: depart, vers, sens: vers > depart ? 'suivant' : 'precedent' });
  }

  function terminer(vers: number) {
    setAncre(cleDeVue(vues[vers], cle));
    setTour(null);
  }

  // Flèches du clavier.
  useEffect(() => {
    if (livre !== 'ouvert') return;
    const surTouche = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const cible = e.target as HTMLElement | null;
      if (cible && ['INPUT', 'TEXTAREA', 'SELECT'].includes(cible.tagName)) return;
      if (e.key === 'ArrowRight') aller((tour ? tour.vers : courant) + 1);
      if (e.key === 'ArrowLeft') aller((tour ? tour.vers : courant) - 1);
    };
    window.addEventListener('keydown', surTouche);
    return () => {
      window.removeEventListener('keydown', surTouche);
    };
  });

  // Sommaire et liens des pages : une fonction qui ne change jamais, pour ne pas redessiner les pages.
  const allerACle = useRef<(c: string) => void>(() => undefined);
  useEffect(() => {
    allerACle.current = (c) => aller(vueDeCle(vues, cle, c));
  });
  const allerStable = useCallback((c: string) => allerACle.current(c), []);

  // Les pages voisines sont préparées d'avance, sans presser, une fois la page tournée : elles sont déjà dessinées
  // quand on y va, et chaque page garde ses éléments d'un bout à l'autre de l'animation.
  const centre = useDeferredValue(livre === 'ouvert' ? courant : -1);
  const montees = [...new Set([courant, ...(tour ? [tour.de, tour.vers] : []), ...(centre >= 0 ? [centre - 1, centre, centre + 1] : [])])]
    .filter((v) => v >= 0 && v < vues.length)
    .sort((a, b) => a - b);

  const position = tour ? tour.vers : courant;

  return (
    <>
      <div className={styles.scene} data-double={double} data-couleur={couleur} data-tourne={tour !== null || undefined}>
        {livre === 'ouvert' && (
          <nav className={styles.onglets} aria-label="Sections de l’album">
            {onglets.map((o) => (
              <button key={o.cle} type="button" aria-current={o.actif(vues[position]) ? 'true' : undefined} onClick={() => aller(vueDeCle(vues, cle, o.cle))}>
                {o.nom}
              </button>
            ))}
          </nav>
        )}

        <div
          className={styles.livre}
          data-double={double}
          data-etat={livre}
          onTouchStart={(e) => {
            const t = e.touches[0];
            toucher.current = t ? { x: t.clientX, y: t.clientY } : null;
          }}
          onTouchEnd={(e) => {
            const debut = toucher.current;
            const t = e.changedTouches[0];
            toucher.current = null;
            if (!debut || !t || livre !== 'ouvert') return;
            const dx = t.clientX - debut.x;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(t.clientY - debut.y)) aller(position + (dx < 0 ? 1 : -1));
          }}
        >
          {livre !== 'ferme' && (
            <div className={styles.pages}>
              {montees.flatMap((v) =>
                vues[v]!.map((p, i) => {
                  const couche = coucheDe(v, i, courant, tour, double);
                  const tourne = couche.etat === 'feuille';
                  return (
                    <div
                      key={`${v}-${i}`}
                      className={[styles.cote, couche.classe].filter(Boolean).join(' ')}
                      data-cote={!double ? 'seule' : i === 0 ? 'gauche' : 'droite'}
                      data-etat={couche.etat}
                      onAnimationEnd={(e) => {
                        // Les cartes ont leurs propres animations : seule compte celle de la feuille.
                        if (tour && couche.derniere && e.target === e.currentTarget) terminer(tour.vers);
                      }}
                      onClick={tourne ? () => tour && terminer(tour.vers) : undefined}
                      inert={couche.etat !== 'visible'}
                      aria-hidden={couche.etat !== 'visible' || undefined}
                    >
                      <Contenu page={p} rendre={rendre} aller={allerStable} />
                    </div>
                  );
                }),
              )}
            </div>
          )}

          {livre !== 'ouvert' && (
            <div
              className={styles.couverture}
              data-ouverture={livre === 'ouverture'}
              onAnimationEnd={(e) => {
                if (e.target !== e.currentTarget) return;
                window.clearTimeout(minuteurCouverture.current);
                setLivre('ouvert');
              }}
            >
              <div className={styles.dos} aria-hidden="true" />
              <div className={styles.dorure}>
                <Embleme className={styles.emblemeCouverture} />
                <p className={styles.titreCouverture}>Collect The Country</p>
                <p className={styles.sousTitre}>{sousTitre}</p>
                <button
                  type="button"
                  className={styles.ouvrirLivre}
                  onClick={ouvrirLivre}
                >
                  {livre === 'ferme' ? 'Ouvrir le livre' : 'Passer'}
                </button>
              </div>
            </div>
          )}
        </div>

        {livre === 'ouvert' && (
          <div className={styles.navigation}>
            <button type="button" onClick={() => aller(position - 1)} disabled={position === 0} aria-label="Page précédente">
              ‹
            </button>
            <p aria-live="polite">
              {position + 1} / {vues.length}
            </p>
            <button
              type="button"
              onClick={() => aller(position + 1)}
              disabled={position === vues.length - 1}
              aria-label="Page suivante"
            >
              ›
            </button>
          </div>
        )}
      </div>

      {livre === 'ouvert' && (
        <p className={styles.aide}>Flèches du clavier, boutons ‹ › ou glissement du doigt pour tourner les pages.</p>
      )}
    </>
  );
}
