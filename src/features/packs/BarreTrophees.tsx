import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { nomGainRoute, PALIERS_ROUTE, paliersARecuperer, recordTrophees, tropheesJoueur } from '@/entities/marche';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { Icone } from '@/shared/Icone';
import { nombre, pluriel } from '@/shared/format';
import styles from './BarreTrophees.module.css';

/** Petite barre collée en bas de l'accueil : les trophées, le prochain palier, et l'entrée de la route. */
export function BarreTrophees() {
  const { victoires, defaites, route } = useJoueur();
  const trophees = tropheesJoueur(victoires, defaites);
  const record = recordTrophees(victoires, defaites);
  const attente = paliersARecuperer(record, route).length;
  const prochain = PALIERS_ROUTE.find((p) => p.seuil > record);
  const precedent = PALIERS_ROUTE.findLast((p) => p.seuil <= record)?.seuil ?? 0;
  const part = prochain ? (record - precedent) / (prochain.seuil - precedent) : 1;
  return (
    <Link to="/trophees" className={styles.barre}>
      <span className={styles.total}>
        <Icone nom="trophee" /> <strong>{nombre(trophees)}</strong>
        <span className="visuellement-cache"> trophées. Ouvrir la route des trophées.</span>
      </span>
      <span className={styles.suite}>
        <span className={styles.texte}>
          {attente > 0
            ? `${pluriel(attente, 'récompense')} à récupérer`
            : prochain
              ? `${nomGainRoute(prochain)} à ${nombre(prochain.seuil)}`
              : 'Route terminée'}
        </span>
        <span className={styles.jauge} aria-hidden="true">
          <span style={{ '--part': part } as CSSProperties} />
        </span>
      </span>
      <span aria-hidden="true">→</span>
      {attente > 0 && <span className={styles.point} aria-hidden="true" />}
    </Link>
  );
}
