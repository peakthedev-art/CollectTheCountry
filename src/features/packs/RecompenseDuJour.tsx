import { useEffect, useMemo, useState } from 'react';
import page from '@/shared/Page.module.css';
import { Piece } from '@/shared/Piece';
import { duree, nombre } from '@/shared/format';
import { useEnLigne } from '@/shared/useEnLigne';
import type { RareteMutation } from '@/entities/pays';
import {
  articleParId,
  avantMinuit,
  cartesTirees,
  jourDe,
  lotParId,
  LOTS_RECOMPENSE,
  nomLot,
  OuverturePack,
  SKIN_DEFAUT,
  type ArticlePack,
  type CarteTiree,
} from '@/entities/marche';
import { demanderRecompense, messageErreur } from '@/entities/joueur/api';
import { useAccesDev } from '@/entities/joueur/dev';
import { maintenantServeur } from '@/entities/joueur/horloge';
import { paysPossedes } from '@/entities/joueur/collection';
import { enregistrer, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import styles from './RecompenseDuJour.module.css';

const DUREE_COFFRE = 900;

type Ouverture = { article: ArticlePack; cartes: CarteTiree[] | null; mutation: RareteMutation | null };

function useMaintenant(): number {
  const [maintenant, setMaintenant] = useState(maintenantServeur);
  useEffect(() => {
    const minuteur = window.setInterval(() => setMaintenant(maintenantServeur()), 1000);
    return () => {
      window.clearInterval(minuteur);
    };
  }, []);
  return maintenant;
}

/**
 * Récompense gratuite du jour au Marché (minuit, heure de Paris) : un coffre tiré par le serveur.
 * Pièces : le coffre s'ouvre et les pièces jaillissent. Pack : il s'ouvre comme au Marché.
 */
export function RecompenseDuJour() {
  const { recompenses, skinPack } = useJoueur();
  const accesDev = useAccesDev();
  const maintenant = useMaintenant();
  const enLigne = useEnLigne();
  const jour = jourDe(maintenant);
  const duJour = recompenses.findLast((r) => r.jour === jour) ?? null;
  const [etat, setEtat] = useState<'repos' | 'secousse' | 'ouvert'>('repos');
  const [ouverture, setOuverture] = useState<Ouverture | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const lotDuJour = duJour ? lotParId(duJour.lot) : undefined;

  const total = useMemo(() => LOTS_RECOMPENSE.reduce((s, l) => s + l.chance, 0), []);

  async function ouvrir(forcer = false) {
    if (etat === 'secousse') return;
    setErreur(null);
    setEtat('secousse');
    const avant = paysPossedes(obtenirDonnees().ouvertures);
    const debut = Date.now();
    try {
      const r = await demanderRecompense(forcer);
      // Le coffre tremble au moins un instant, même si le serveur répond vite.
      await new Promise((ok) => window.setTimeout(ok, Math.max(0, DUREE_COFFRE - (Date.now() - debut))));
      enregistrer('recompenses', r.recompense, r.ouverture);
      const lot = lotParId(r.recompense.lot);
      if (lot?.type === 'pack' && r.ouverture) {
        const article = articleParId(lot.article);
        if (article?.type === 'pack') {
          setOuverture({ article, cartes: cartesTirees(r.ouverture.cartes, avant), mutation: r.mutation });
        }
      }
      setEtat('ouvert');
    } catch (e) {
      setEtat('repos');
      setErreur(messageErreur(e, 'Connexion impossible : la récompense demande le serveur.'));
    }
  }

  return (
    <section className={`${page.encart} ${styles.encart}`} aria-labelledby="titre-recompense">
      <div className={styles.scene}>
        <Coffre etat={duJour && etat !== 'secousse' ? 'ouvert' : etat} />
        {duJour && etat === 'ouvert' && duJour.pieces > 0 && (
          <span className={styles.gain} aria-hidden="true">
            +{nombre(duJour.pieces)} <Piece />
          </span>
        )}
      </div>

      <div className={styles.texte}>
        <h2 id="titre-recompense">
          Récompense du jour <span className={styles.gratuit}>Gratuit</span>
        </h2>
        {!duJour ? (
          <>
            <p className={styles.doux}>
              Un coffre offert chaque jour au Marché : des pièces ou un pack, parfois très rare.
            </p>
            <button
              type="button"
              className={styles.ouvrir}
              onClick={() => void ouvrir()}
              disabled={etat === 'secousse' || !enLigne}
            >
              {etat === 'secousse' ? 'Ouverture…' : 'Récupérer gratuitement'}
            </button>
          </>
        ) : (
          <>
            <p className={styles.resultat} role="status">
              Aujourd’hui : <strong>{lotDuJour ? nomLot(lotDuJour) : 'récompense'}</strong>
            </p>
            <p className={styles.doux}>Prochain coffre dans {duree(avantMinuit(maintenant))}.</p>
          </>
        )}
        {accesDev && duJour && (
          <button type="button" onClick={() => void ouvrir(true)} disabled={etat === 'secousse'}>
            Dev : rouvrir un coffre
          </button>
        )}
        {erreur && (
          <p className={styles.erreur} role="alert">
            {erreur}
          </p>
        )}
        <details className={styles.lots}>
          <summary>Ce que le coffre peut contenir</summary>
          <ul>
            {LOTS_RECOMPENSE.map((l) => (
              <li key={l.id}>
                <span>{nomLot(l)}</span>
                <span>{((l.chance / total) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</span>
              </li>
            ))}
          </ul>
        </details>
      </div>

      {ouverture && (
        <OuverturePack
          cartes={ouverture.cartes}
          mutation={ouverture.mutation}
          nombreCartes={ouverture.article.cartes}
          rarete={ouverture.article.rarete}
          continent={ouverture.article.continent === true}
          skin={skinPack ?? SKIN_DEFAUT}
          onFermer={() => setOuverture(null)}
        />
      )}
    </section>
  );
}

/** Coffre en SVG : le couvercle pivote à l'ouverture, une lueur s'en échappe. */
function Coffre({ etat }: { etat: 'repos' | 'secousse' | 'ouvert' }) {
  return (
    <div className={styles.coffre} data-etat={etat} aria-hidden="true">
      <span className={styles.lueur} />
      <svg viewBox="0 0 120 100" className={styles.svg}>
        <g className={styles.couvercle}>
          <path d="M14 44 Q14 14 60 14 Q106 14 106 44 Z" fill="#8a4b1f" />
          <path d="M14 44 Q14 14 60 14 Q106 14 106 44" fill="none" stroke="#f2b72f" strokeWidth="5" />
          <rect x="54" y="14" width="12" height="30" fill="#f2b72f" />
        </g>
        <rect x="14" y="44" width="92" height="46" rx="4" fill="#a65b26" />
        <rect x="14" y="44" width="92" height="46" rx="4" fill="none" stroke="#f2b72f" strokeWidth="5" />
        <rect x="54" y="44" width="12" height="46" fill="#f2b72f" />
        <rect x="51" y="50" width="18" height="16" rx="3" fill="#5a2e10" stroke="#f2b72f" strokeWidth="2.5" />
      </svg>
    </div>
  );
}
