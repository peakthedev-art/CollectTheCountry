import { useEffect, useId, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { soldePieces } from '@/entities/joueur/collection';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { nombre } from '@/shared/format';
import { Piece } from '@/shared/Piece';
import styles from './EnTete.module.css';

const LIENS = [
  { vers: '/', libelle: 'Accueil' },
  { vers: '/cartes', libelle: 'Mes cartes' },
  { vers: '/album', libelle: 'Album' },
  { vers: '/marche', libelle: 'Marché' },
  { vers: '/profil', libelle: 'Profil' },
  { vers: '/parametres', libelle: 'Paramètres' },
] as const;

export function EnTete() {
  const [ouvert, setOuvert] = useState(false);
  const { recyclages, achats } = useJoueur();
  const pieces = soldePieces(recyclages, achats);
  const idMenu = useId();

  useEffect(() => {
    if (!ouvert) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOuvert(false);
    };
    window.addEventListener('keydown', surTouche);
    return () => {
      window.removeEventListener('keydown', surTouche);
    };
  }, [ouvert]);

  return (
    <header className={styles.entete}>
      <div className={styles.interieur}>
        <Link to="/" className={styles.marque} onClick={() => setOuvert(false)}>
          <img src="/favicon.svg" alt="" width={32} height={32} />
          <span>Collect The Country</span>
        </Link>
        <Link to="/marche" className={styles.pieces} title="Vos pièces : à dépenser au Marché">
          {/* La clé relance la petite animation à chaque gain. */}
          <span key={pieces} className={styles.solde}>
            <Piece taille="1.15em" />
            {nombre(pieces)}
          </span>
          <span className="visuellement-cache"> pièces</span>
        </Link>
        <button
          type="button"
          className={styles.burger}
          aria-expanded={ouvert}
          aria-controls={idMenu}
          onClick={() => setOuvert((o) => !o)}
        >
          <span className={styles.icone} aria-hidden="true" />
          <span className="visuellement-cache">{ouvert ? 'Fermer le menu' : 'Ouvrir le menu'}</span>
        </button>
        <nav id={idMenu} aria-label="Navigation principale" className={styles.nav} data-ouvert={ouvert}>
          <ul>
            {LIENS.map((lien) => (
              <li key={lien.vers}>
                <NavLink
                  to={lien.vers}
                  end={lien.vers === '/'}
                  className={({ isActive }) => (isActive ? `${styles.lien} ${styles.actif}` : styles.lien)}
                  onClick={() => setOuvert(false)}
                >
                  {lien.libelle}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
