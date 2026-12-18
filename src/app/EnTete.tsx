import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { soldePieces } from '@/entities/joueur/collection';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { nombre } from '@/shared/format';
import { Piece } from '@/shared/Piece';
import { IconeAlbum, IconeCartes, IconeMarche, IconePack, IconeParametres, IconeProfil } from './Icones';
import styles from './EnTete.module.css';

/** Les 4 espaces du jeu : onglets au centre sur ordinateur, barre du bas sur téléphone. */
const ONGLETS: { vers: string; libelle: string; icone: ReactNode }[] = [
  { vers: '/', libelle: 'Packs', icone: <IconePack /> },
  { vers: '/cartes', libelle: 'Mes cartes', icone: <IconeCartes /> },
  { vers: '/album', libelle: 'Album', icone: <IconeAlbum /> },
  { vers: '/marche', libelle: 'Marché', icone: <IconeMarche /> },
];

const classeOnglet = ({ isActive }: { isActive: boolean }) => (isActive ? `${styles.onglet} ${styles.actif}` : styles.onglet);
const classeBouton = ({ isActive }: { isActive: boolean }) =>
  isActive ? `${styles.bouton} ${styles.boutonActif}` : styles.bouton;

export function EnTete() {
  const { recyclages, achats, profil } = useJoueur();
  const pieces = soldePieces(recyclages, achats);
  const initiale = profil.prenom.trim().charAt(0).toUpperCase();

  const onglets = (
    <ul>
      {ONGLETS.map((o) => (
        <li key={o.vers}>
          <NavLink to={o.vers} end={o.vers === '/'} className={classeOnglet}>
            <span className={styles.iconeOnglet}>{o.icone}</span>
            <span>{o.libelle}</span>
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
            <NavLink to="/profil" className={classeBouton} title="Profil">
              {initiale ? <span className={styles.initiale}>{initiale}</span> : <IconeProfil />}
              <span className="visuellement-cache">Profil</span>
            </NavLink>
            <NavLink to="/parametres" className={classeBouton} title="Paramètres">
              <IconeParametres />
              <span className="visuellement-cache">Paramètres</span>
            </NavLink>
          </div>
        </div>
      </header>

      {/* Téléphone et tablette : barre d'onglets fixée en bas, à portée de pouce. */}
      <nav aria-label="Navigation principale" className={styles.ongletsBas}>
        {onglets}
      </nav>
    </>
  );
}
