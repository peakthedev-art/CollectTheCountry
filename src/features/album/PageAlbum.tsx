import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { Embleme } from '@/shared/Logo';
import { sonLivre, sonPage } from '@/shared/sons';
import { carteParId, CONTINENTS, type Carte, type Continent } from '@/entities/pays';
import { marquerAlbumVu, obtenirDonnees } from '@/entities/joueur/store';
import { cartesObtenues, paysPossedes, possessions } from '@/entities/joueur/collection';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { useMediaQuery } from '@/shared/useMediaQuery';
import { CarteAgrandie } from '@/entities/joueur/CarteAgrandie';
import { AlbumPuzzle } from './AlbumPuzzle';
import { ChoixAlbum } from './ChoixAlbum';
import { PageLivre } from './PageLivre';
import { construireVues, sectionDeVue, vueDeCarte, vueDeContinent, vueDesObjets, vueDesSpeciales, type PageAlbum, type Vue } from './pages';
import styles from './Album.module.css';

type Sens = 'suivant' | 'precedent';
type Tour = { de: number; vers: number; sens: Sens; phase: 'sortie' | 'entree' };

/** Identité stable d'une vue, pour garder la position quand on passe de 1 à 2 pages. */
function cleDePage(p: PageAlbum): string | null {
  if (p.type === 'sommaire') return 'sommaire';
  if (p.type === 'intro') return `intro:${p.continent}`;
  if (p.type === 'introObjets' || p.type === 'objets' || p.type === 'introSpeciales' || p.type === 'speciales') return p.type;
  if (p.type === 'cases') return `cases:${p.continent}:${p.rang}`;
  return null;
}
const cleDeVue = (v: Vue | undefined) => v?.map(cleDePage).find((c) => c !== null) ?? 'sommaire';

/** Cartes obtenues depuis la dernière visite de l'album (premier exemplaire seulement). */
function calculerNouveaux(): { nouveaux: Set<string>; derniere: string | null } {
  const { ouvertures, albumVu } = obtenirDonnees();
  const cartes = cartesObtenues(ouvertures);
  const nouveaux = new Set(
    cartes.filter((c) => !c.doublon && (albumVu === null || c.date > albumVu)).map((c) => c.paysId),
  );
  return { nouveaux, derniere: cartes.at(-1)?.date ?? albumVu };
}

/**
 * Chaque arrivée sur l'album (onglet, « Voir dans l'album ») est une nouvelle visite :
 * les cartes déjà vues perdent leur badge « Nouveau ».
 */
export function PageAlbum() {
  const { key } = useLocation();
  const [params] = useSearchParams();
  return params.get('livre') === 'puzzles' ? <AlbumPuzzle /> : <Album key={key} />;
}

function Album() {
  const { ouvertures, recyclages, ameliorations } = useJoueur();
  const double = useMediaQuery('(min-width: 900px)');
  const vues = useMemo(() => construireVues(double), [double]);
  const [params] = useSearchParams();
  const carteDemandee = params.get('carte');
  const carteValide = carteDemandee && carteParId(carteDemandee) ? carteDemandee : null;

  const [livre, setLivre] = useState<'ferme' | 'ouverture' | 'ouvert'>(carteValide ? 'ouvert' : 'ferme');
  const [ancre, setAncre] = useState(() =>
    carteValide ? cleDeVue(construireVues(double)[vueDeCarte(construireVues(double), carteValide)]) : 'sommaire',
  );
  const [tour, setTour] = useState<Tour | null>(null);
  const [pose, setPose] = useState<string | null>(carteValide);
  const [agrandie, setAgrandie] = useState<Carte | null>(null);
  const [{ nouveaux, derniere }, setNouveaux] = useState(calculerNouveaux);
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

  // Le reflet « Nouveau » dure jusqu'à la prochaine visite.
  useEffect(() => {
    marquerAlbumVu(derniere);
  }, [derniere]);

  const possedes = useMemo(() => paysPossedes(ouvertures), [ouvertures]);
  const infos = useMemo(() => possessions(ouvertures, recyclages, ameliorations), [ouvertures, recyclages, ameliorations]);

  const courant = Math.max(0, vues.findIndex((v) => v.some((p) => cleDePage(p) === ancre)));

  function aller(vers: number) {
    // Un clic pendant une animation la termine aussitôt.
    const depart = tour ? tour.vers : courant;
    if (vers < 0 || vers >= vues.length || vers === depart) {
      if (tour) terminer(tour.vers);
      return;
    }
    setPose(null);
    if (obtenirDonnees().sons) sonPage();
    setTour({ de: depart, vers, sens: vers > depart ? 'suivant' : 'precedent', phase: double ? 'sortie' : vers > depart ? 'sortie' : 'entree' });
  }

  function terminer(vers: number) {
    setAncre(cleDeVue(vues[vers]));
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

  const rendu = (p: PageAlbum | undefined) =>
    p ? (
      <PageLivre
        page={p}
        possedes={possedes}
        nouveaux={nouveaux}
        pose={pose}
        onAgrandir={(carte: Carte) => {
          setAgrandie(carte);
          // Une carte regardée de près n'est plus « Nouveau ».
          if (nouveaux.has(carte.id)) {
            setNouveaux((n) => ({ ...n, nouveaux: new Set([...n.nouveaux].filter((id) => id !== carte.id)) }));
          }
        }}
        onAllerContinent={(c: Continent) => aller(vueDeContinent(vues, c))}
        onAllerObjets={() => aller(vueDesObjets(vues))}
        onAllerSpeciales={() => aller(vueDesSpeciales(vues))}
      />
    ) : null;

  // Pages de fond et feuille qui tourne.
  let gauche: PageAlbum | undefined;
  let droite: PageAlbum | undefined;
  let feuille: { cote: 'gauche' | 'droite' | 'seule'; page: PageAlbum | undefined; classe: string } | null = null;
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

  const sectionActive = sectionDeVue(vues[tour ? tour.vers : courant]);
  const position = tour ? tour.vers : courant;

  const onglets: ReactNode = (
    <nav className={styles.onglets} aria-label="Sections de l’album">
      <button type="button" aria-current={sectionActive === 'sommaire' ? 'true' : undefined} onClick={() => aller(0)}>
        Sommaire
      </button>
      {CONTINENTS.map((c) => (
        <button
          key={c.id}
          type="button"
          data-continent={c.id}
          aria-current={sectionActive === c.id ? 'true' : undefined}
          onClick={() => aller(vueDeContinent(vues, c.id))}
        >
          {c.nom}
        </button>
      ))}
      <button
        type="button"
        aria-current={sectionActive === 'objets' ? 'true' : undefined}
        onClick={() => aller(vueDesObjets(vues))}
      >
        Objets
      </button>
      <button
        type="button"
        aria-current={sectionActive === 'speciales' ? 'true' : undefined}
        onClick={() => aller(vueDesSpeciales(vues))}
      >
        Spéciales
      </button>
    </nav>
  );

  return (
    <>
      <h1 className={page.titre}>Album</h1>
      <ChoixAlbum actif="cartes" />

      <div className={styles.scene} data-double={double}>
        {livre === 'ouvert' && onglets}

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
                <p className={styles.sousTitre}>Atlas de collection</p>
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

      {agrandie && <CarteAgrandie carte={agrandie} info={infos.get(agrandie.id)} onFermer={() => setAgrandie(null)} />}
    </>
  );
}
