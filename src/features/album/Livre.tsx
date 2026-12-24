import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Embleme } from '@/shared/Logo';
import { sonLivre, sonPage } from '@/shared/sons';
import { obtenirDonnees } from '@/entities/joueur/store';
import styles from './Album.module.css';

type Tour = { de: number; vers: number; sens: 'suivant' | 'precedent'; phase: 'sortie' | 'entree' };

/** Vue (page seule ou double page) où se trouve une page, d'après sa clé ; la première à défaut. */
function vueDeCle<P>(vues: readonly P[][], cle: (p: P) => string | null, cherchee: string): number {
  return Math.max(0, vues.findIndex((v) => v.some((p) => cle(p) === cherchee)));
}
const cleDeVue = <P,>(vue: P[] | undefined, cle: (p: P) => string | null) => vue?.map(cle).find((c) => c !== null) ?? '';

type Props<P> = {
  /** Ce qui est visible d'un coup : 1 page sur téléphone, 2 en double page. */
  vues: P[][];
  double: boolean;
  /** Identité stable d'une page, pour garder la position quand on passe de 1 à 2 pages (null : page blanche). */
  cle: (p: P) => string | null;
  /** Contenu d'une page ; `aller` ouvre le livre à la page de cette clé. */
  rendre: (p: P, aller: (cle: string) => void) => ReactNode;
  /** Page où le livre est déjà ouvert à l'arrivée ; null : il est fermé, sur sa couverture. */
  depart: string | null;
  onglets: readonly { cle: string; nom: string; actif: (vue: P[] | undefined) => boolean }[];
  /** Reliure bleue de l'album puzzle ; absente : rouge de l'album principal. */
  couleur?: 'puzzles';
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
    setTour({ de: depart, vers, sens: vers > depart ? 'suivant' : 'precedent', phase: double ? 'sortie' : vers > depart ? 'sortie' : 'entree' });
  }

  function terminer(vers: number) {
    setAncre(cleDeVue(vues[vers], cle));
    setTour(null);
  }

  function finAnimation() {
    if (!tour) return;
    if (double && tour.phase === 'sortie') setTour({ ...tour, phase: 'entree' });
    else terminer(tour.vers);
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

  const rendu = (p: P | undefined) => (p === undefined ? null : rendre(p, (c) => aller(vueDeCle(vues, cle, c))));

  // Pages de fond et feuille qui tourne.
  let gauche: P | undefined;
  let droite: P | undefined;
  let feuille: { cote: 'gauche' | 'droite' | 'seule'; page: P | undefined; classe: string } | null = null;
  if (!tour) {
    [gauche, droite] = vues[courant] ?? [];
  } else if (double) {
    const de = vues[tour.de] ?? [];
    const vers = vues[tour.vers] ?? [];
    if (tour.sens === 'suivant') {
      gauche = de[0];
      droite = vers[1];
      feuille =
        tour.phase === 'sortie'
          ? { cote: 'droite', page: de[1], classe: styles.sortieSuivant! }
          : { cote: 'gauche', page: vers[0], classe: styles.entreeSuivant! };
    } else {
      gauche = vers[0];
      droite = de[1];
      feuille =
        tour.phase === 'sortie'
          ? { cote: 'gauche', page: de[0], classe: styles.sortiePrecedent! }
          : { cote: 'droite', page: vers[1], classe: styles.entreePrecedent! };
    }
  } else if (tour.sens === 'suivant') {
    gauche = vues[tour.vers]?.[0];
    feuille = { cote: 'seule', page: vues[tour.de]?.[0], classe: styles.sortieSeule! };
  } else {
    gauche = vues[tour.de]?.[0];
    feuille = { cote: 'seule', page: vues[tour.vers]?.[0], classe: styles.entreeSeule! };
  }

  const position = tour ? tour.vers : courant;

  return (
    <>
      <div className={styles.scene} data-double={double} data-couleur={couleur}>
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
              <div className={styles.cote} data-cote="gauche">
                {rendu(gauche)}
              </div>
              {double && (
                <div className={styles.cote} data-cote="droite">
                  {rendu(droite)}
                </div>
              )}
              {feuille && (
                <div
                  className={`${styles.feuille} ${feuille.classe}`}
                  data-cote={feuille.cote}
                  onAnimationEnd={finAnimation}
                  onClick={() => tour && terminer(tour.vers)}
                  inert
                  aria-hidden="true"
                >
                  {rendu(feuille.page)}
                </div>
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
