import traces from '@/data/continents.json';
import { CAPITALES, PAYS, type Continent } from '@/entities/pays';
import styles from './Album.module.css';

const TRACES = traces as Record<string, Record<string, string>>;

/** Carte du continent, pays par pays : ceux dont le joueur a la carte (ou celle de la capitale) sont coloriés. */
export function CarteDuContinent({ continent, possedes, capitales = false }: { continent: Continent; possedes: Set<string>; capitales?: boolean }) {
  const parCode = TRACES[continent] ?? {};
  const pays = (capitales ? CAPITALES : PAYS).filter((p) => p.continent === continent && parCode[p.code]);
  return (
    <svg className={styles.carteContinent} viewBox="0 0 300 220" aria-hidden="true">
      {pays.map((p) => (
        <path key={p.code} d={parCode[p.code]} className={styles.paysCarte} data-possede={possedes.has(p.id) || undefined}>
          <title>{p.nom}</title>
        </path>
      ))}
    </svg>
  );
}
