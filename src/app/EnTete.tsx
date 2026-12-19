import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { soldePieces } from '@/entities/joueur/collection';
import { badgesAReclamer } from '@/entities/joueur/succes';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { nombre } from '@/shared/format';
import { Piece } from '@/shared/Piece';
import styles from './EnTete.module.css';

/** Les 5 espaces du jeu : onglets au centre sur ordinateur, menu burger sur téléphone. */
const ONGLETS: { vers: string; libelle: string }[] = [
  { vers: '/', libelle: 'Packs' },
  { vers: '/cartes', libelle: 'Mes cartes' },
  { vers: '/album', libelle: 'Album' },
  { vers: '/jouer', libelle: 'Jouer' },
  { vers: '/marche', libelle: 'Marché' },
];

const classeOnglet = ({ isActive }: { isActive: boolean }) => (isActive ? `${styles.onglet} ${styles.actif}` : styles.onglet);
const classeBouton = ({ isActive }: { isActive: boolean }) =>
  isActive ? `${styles.bouton} ${styles.boutonActif}` : styles.bouton;

export function EnTete() {
  const joueur = useJoueur();
  const pieces = soldePieces(joueur);
  const aReclamer = badgesAReclamer(joueur);
  // Menu burger (téléphone) : ouvert sur une page, il se referme dès qu'on en change.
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

  const pastille =
    aReclamer > 0 ? (
      <span className={styles.pastille}>
        {aReclamer}
        <span className="visuellement-cache"> badge{aReclamer > 1 ? 's' : ''} à débloquer</span>
      </span>
    ) : null;

  const onglets = (
    <ul>
      {ONGLETS.map((o) => (
        <li key={o.vers}>
          <NavLink to={o.vers} end={o.vers === '/'} className={classeOnglet}>
            {o.libelle}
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
            <span className={styles.embleme} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="12" cy="12" r="8.5" />
                <path d="M3.5 12h17M12 3.5c-3 2.4-3 14.6 0 17M12 3.5c3 2.4 3 14.6 0 17" />
              </svg>
            </span>
            <span className={styles.nomMarque} aria-hidden="true">
              <span>Collect the</span>
              <strong>Country</strong>
            </span>
          </Link>

          <nav aria-label="Navigation principale" className={styles.ongletsHaut}>
            {onglets}
          </nav>

          <div className={styles.outils}>
            <Link to="/marche" className={styles.pieces} title="Vos pièces : à dépenser au Marché">
              {/* La clé relance la petite animation à chaque changement. */}
              <span key={pieces} className={styles.solde}>
                <Piece taille="1.25em" />
                {nombre(pieces)}
              </span>
              <span className="visuellement-cache"> pièces</span>
            </Link>
            <div className={styles.outilsOrdinateur}>
              <NavLink to="/succes" className={classeBouton}>
                <span aria-hidden="true">🏆</span>
                <span className={styles.libelleOutil}>Succès</span>
                {pastille}
              </NavLink>
              <NavLink to="/profil" className={classeBouton}>
                <span aria-hidden="true">👤</span>
                <span className={styles.libelleOutil}>Profil</span>
              </NavLink>
              <NavLink to="/parametres" className={classeBouton}>
                <span aria-hidden="true">⚙️</span>
                <span className={styles.libelleOutil}>Paramètres</span>
              </NavLink>
            </div>
            <button
              type="button"
              className={styles.burger}
              aria-expanded={menuOuvert}
              aria-controls="menu-telephone"
              aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'}
              onClick={() => setOuvertSur(menuOuvert ? null : pathname)}
            >
              <span className={styles.traits} data-ouvert={menuOuvert || undefined} aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              {aReclamer > 0 && !menuOuvert && <span className={styles.point} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Téléphone et tablette : menu déroulant sous l'en-tête. */}
        {menuOuvert && (
          <nav id="menu-telephone" aria-label="Navigation principale" className={styles.menu}>
            {onglets}
            <ul className={styles.menuOutils}>
              <li>
                <NavLink to="/succes" className={classeOnglet}>
                  <span aria-hidden="true">🏆</span> Succès {pastille}
                </NavLink>
              </li>
              <li>
                <NavLink to="/profil" className={classeOnglet}>
                  <span aria-hidden="true">👤</span> Profil
                </NavLink>
              </li>
              <li>
                <NavLink to="/parametres" className={classeOnglet}>
                  <span aria-hidden="true">⚙️</span> Paramètres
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
