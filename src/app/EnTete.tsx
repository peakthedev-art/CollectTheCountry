import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAmeliorables } from '@/entities/joueur/ameliorables';
import { quetesAReclamer, useQuetes } from '@/entities/joueur/quetes';
import { recompensesRoute } from '@/entities/joueur/route';
import { badgesAReclamer } from '@/entities/joueur/succes';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { Logo } from '@/shared/Logo';
import { BoutonPieces } from './BoutonPieces';
import styles from './EnTete.module.css';

/** Les 5 espaces du jeu : onglets sur ordinateur, dans le menu burger sur téléphone. */
const ONGLETS: { vers: string; libelle: string }[] = [
  { vers: '/', libelle: 'Packs' },
  { vers: '/cartes', libelle: 'Mes cartes' },
  { vers: '/album', libelle: 'Album' },
  { vers: '/jouer', libelle: 'Jouer' },
  { vers: '/marche', libelle: 'Marché' },
];

const classeOnglet = ({ isActive }: { isActive: boolean }) => (isActive ? `${styles.onglet} ${styles.actif}` : styles.onglet);

export function EnTete() {
  const joueur = useJoueur();
  const badges = badgesAReclamer(joueur);
  const quetes = quetesAReclamer(useQuetes());
  const paliers = recompensesRoute(joueur);
  const ameliorables = useAmeliorables().size;
  const aReclamer = badges + quetes + paliers + ameliorables;
  // Menu burger (Quêtes, Succès, Profil ; et les onglets sur téléphone) : ouvert sur une page, il se referme dès qu'on en change.
  const { pathname } = useLocation();
  const [ouvertSur, setOuvertSur] = useState<string | null>(null);
  const menuOuvert = ouvertSur === pathname;
  useEffect(() => {
    if (!menuOuvert) return;
    const fermer = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOuvertSur(null);
    };
    window.addEventListener('keydown', fermer);
    return () => {
      window.removeEventListener('keydown', fermer);
    };
  }, [menuOuvert]);

  const pastille = (nombre: number, attente: string) =>
    nombre > 0 ? (
      <span className={styles.pastille}>
        {nombre}
        <span className="visuellement-cache"> {attente}</span>
      </span>
    ) : null;

  const onglets = (
    <ul>
      {ONGLETS.map((o) => (
        <li key={o.vers}>
          <NavLink to={o.vers} end={o.vers === '/'} className={classeOnglet}>
            {o.libelle} {o.vers === '/' && pastille(paliers, 'à récupérer sur la route des trophées')}
            {o.vers === '/cartes' && pastille(ameliorables, 'à améliorer')}
          </NavLink>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <header className={styles.entete}>
        <div className={styles.interieur}>
          <Link to="/" className={styles.marque} aria-label="Collect The Country, accueil">
            <Logo className={styles.embleme} />
            <span className={styles.nomMarque} aria-hidden="true">
              <span>Collect the</span>
              <strong>Country</strong>
            </span>
          </Link>

          <nav aria-label="Navigation principale" className={styles.ongletsHaut}>
            {onglets}
          </nav>

          <div className={styles.outils}>
            <BoutonPieces />
            <button
              type="button"
              className={styles.burger}
              aria-expanded={menuOuvert}
              aria-controls="menu"
              aria-label={menuOuvert ? 'Fermer le menu' : aReclamer > 0 ? 'Ouvrir le menu, des notifications vous attendent' : 'Ouvrir le menu'}
              onClick={() => setOuvertSur(menuOuvert ? null : pathname)}
            >
              <span className={styles.traits} data-ouvert={menuOuvert || undefined} aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              {/* Trophées ou cartes à améliorer seulement : sur ordinateur, leurs onglets les montrent déjà. */}
              {aReclamer > 0 && !menuOuvert && (
                <span className={styles.point} data-onglet={badges + quetes === 0 || undefined} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Déroulé sous l'en-tête : toute la largeur sur téléphone, petit panneau à droite sur ordinateur. */}
        {menuOuvert && (
          <nav id="menu" aria-label="Menu" className={styles.menu}>
            <div className={styles.menuOnglets}>{onglets}</div>
            <ul className={styles.menuOutils}>
              <li>
                <NavLink to="/quetes" className={classeOnglet}>
                  Quêtes {pastille(quetes, 'à récupérer')}
                </NavLink>
              </li>
              <li>
                <NavLink to="/succes" className={classeOnglet}>
                  Succès {pastille(badges, 'à débloquer')}
                </NavLink>
              </li>
              <li>
                <NavLink to="/profil" className={classeOnglet}>
                  Profil
                </NavLink>
              </li>
            </ul>
          </nav>
        )}
      </header>
      {menuOuvert && <div className={styles.voile} onClick={() => setOuvertSur(null)} aria-hidden="true" />}
    </>
  );
}
