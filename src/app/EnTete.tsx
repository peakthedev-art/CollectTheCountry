import { Link, NavLink } from 'react-router-dom';
import { soldePieces } from '@/entities/joueur/collection';
import { badgesAReclamer } from '@/entities/joueur/succes';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { nombre } from '@/shared/format';
import { Piece } from '@/shared/Piece';
import styles from './EnTete.module.css';

/** Les 5 espaces du jeu : onglets au centre sur ordinateur, barre du bas sur téléphone. */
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
            <NavLink to="/succes" className={classeBouton}>
              <span aria-hidden="true">🏆</span>
              <span className={styles.libelleSucces}>Succès</span>
              {aReclamer > 0 && (
                <span className={styles.pastille}>
                  {aReclamer}
                  <span className="visuellement-cache"> badge{aReclamer > 1 ? 's' : ''} à débloquer</span>
                </span>
              )}
            </NavLink>
            <NavLink to="/profil" className={classeBouton}>
              Profil
            </NavLink>
            <NavLink to="/parametres" className={classeBouton}>
              Paramètres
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
