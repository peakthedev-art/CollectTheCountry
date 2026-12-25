import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Piece } from '@/shared/Piece';
import { nombre } from '@/shared/format';
import { sonCarte, sonPieces } from '@/shared/sons';
import type { ArticleFond } from '@/entities/marche';
import { Fond } from '@/entities/marche/Fond';
import { choisirFondSite, obtenirDonnees } from '@/entities/joueur/store';
import styles from './OuvertureCadeau.module.css';

/** Le couvercle saute à cet instant, en ms (même durée que l'animation `secousse`). */
const EXPLOSION = 1100;
/** Durée du décompte des pièces, en ms. */
const DECOMPTE = 1600;
/** Pièces ou confettis projetés hors du paquet : trajectoires fixes, réparties en éventail. */
const JETS = Array.from({ length: 26 }, (_, i) => ({
  x: (i - 12.5) * 26 + ((i * 37) % 21) - 10,
  y: -170 - ((i * 71) % 190),
  tour: ((i * 97) % 720) - 360,
  retard: ((i * 13) % 9) * 35,
}));
const CONFETTIS = ['#e8564a', '#f2c14e', '#5fb0d6', '#7ccb7a'];

const mouvementReduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Offre prise au Marché : le paquet tremble, s'ouvre, lance ses pièces (comptées une à une) et montre le fond offert. */
export function OuvertureCadeau({ offre, onFermer }: { offre: ArticleFond; onFermer: () => void }) {
  const pieces = offre.offre?.pieces ?? 0;
  const dialogue = useRef<HTMLDialogElement>(null);
  const [ouvert, setOuvert] = useState(mouvementReduit);
  const [compte, setCompte] = useState(() => (mouvementReduit() ? pieces : 0));

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  useEffect(() => {
    if (ouvert) {
      if (!obtenirDonnees().sons) return;
      if (pieces > 0) sonPieces();
      else sonCarte('legendaire');
      return;
    }
    const minuteur = window.setTimeout(() => setOuvert(true), EXPLOSION);
    return () => {
      window.clearTimeout(minuteur);
    };
  }, [ouvert, pieces]);

  // Le total monte vite, puis ralentit jusqu'au compte juste.
  useEffect(() => {
    if (!ouvert || pieces === 0 || mouvementReduit()) return;
    const debut = performance.now();
    let image = requestAnimationFrame(function avancer(t) {
      const part = Math.min(1, Math.max(0, t - debut) / DECOMPTE);
      setCompte(Math.round(pieces * (1 - (1 - part) ** 3)));
      if (part < 1) image = requestAnimationFrame(avancer);
    });
    return () => {
      cancelAnimationFrame(image);
    };
  }, [ouvert, pieces]);

  return (
    <dialog
      ref={dialogue}
      className={styles.scene}
      data-offre={offre.id}
      data-ouvert={ouvert || undefined}
      style={{ '--explosion': `${EXPLOSION}ms` } as CSSProperties}
      aria-labelledby="titre-cadeau"
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
    >
      <h2 id="titre-cadeau" className={styles.titre}>
        {offre.offre?.titre}
      </h2>

      <div className={styles.paquet} aria-hidden="true">
        {ouvert && (
          <>
            <span className={styles.halo} />
            {JETS.map((j, i) => (
              <span
                key={i}
                className={styles.jet}
                style={{ '--x': `${j.x}px`, '--y': `${j.y}px`, '--tour': `${j.tour}deg`, '--retard': `${j.retard}ms` } as CSSProperties}
              >
                {pieces > 0 ? <Piece taille="34px" /> : <span className={styles.confetti} style={{ background: CONFETTIS[i % CONFETTIS.length] }} />}
              </span>
            ))}
          </>
        )}
        <svg viewBox="-110 -130 220 230" className={styles.boite}>
          <g>
            <path d="M-80-20H80V92H-80z" className={styles.papier} />
            <path d="M40-20h40V92H40z" fill="#000" opacity="0.14" />
            <path d="M-15-20h30V92h-30z" className={styles.ruban} />
          </g>
          <g className={styles.couvercle}>
            <path d="M-92-56H92v38H-92z" className={styles.papier} />
            <path d="M-92-26H92v8H-92z" fill="#000" opacity="0.2" />
            <path d="M-15-56h30v38h-30z" className={styles.ruban} />
            <path d="M0-56C-22-116-84-112-72-76c8 22 44 22 72 20 28 2 64 2 72-20 12-36-50-40-72 20zM-10-64c-18-2-42-2-46-14-4-18 32-18 46 14zM10-64c14-32 50-32 46-14-4 12-28 12-46 14z" className={styles.ruban} fillRule="evenodd" />
          </g>
        </svg>
      </div>

      {ouvert && (
        <div className={styles.contenu}>
          {pieces > 0 && (
            <p className={styles.pieces}>
              <span aria-hidden="true">
                +{nombre(compte)} <Piece taille="0.9em" />
              </span>
              <span className="visuellement-cache">{nombre(pieces)} pièces ajoutées à votre solde</span>
            </p>
          )}
          <div className={styles.apercu}>
            <Fond id={offre.id} apercu />
          </div>
          <p className={styles.nom}>Fond « {offre.nom} »</p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.principal}
              onClick={() => {
                choisirFondSite(offre.id);
                onFermer();
              }}
              autoFocus
            >
              Utiliser ce fond
            </button>
            <button type="button" className={styles.secondaire} onClick={onFermer}>
              Plus tard
            </button>
          </div>
          <p className={styles.note}>Vous le retrouverez dans les paramètres.</p>
        </div>
      )}
    </dialog>
  );
}
