import { useEffect, useRef } from 'react';
import { COUT_CONTINENT, COUT_ECLAIRS, COUT_OBJET, RARETES, RENFORT_CONTINENT } from '@/entities/pays';
import {
  COUT_ATTAQUE,
  COUT_DEPLACEMENT,
  COUT_REVIVRE,
  COUT_SOIN,
  DEFENSEURS_MAX,
  GAIN_MAX,
  historiqueTours,
  type Partie,
} from './moteur';
import styles from './AideCombat.module.css';

const ACTIONS: readonly [string, string][] = [
  ['Attaquer', `${COUT_ATTAQUE} ⚡`],
  ['Soigner (+50 % de défense)', `${COUT_SOIN} ⚡`],
  ['Utiliser un objet', `${COUT_OBJET} ⚡`],
  ['Utiliser une carte spéciale', 'son coût'],
  ['Changer de rangée', `${COUT_DEPLACEMENT} ⚡`],
  ['Faire revivre (une fois par carte)', `${COUT_REVIVRE} ⚡`],
  ...RARETES.map((r): [string, string] => [`Poser : ${r.nom}`, `${COUT_ECLAIRS[r.id]} ⚡`]),
  ['Poser : Continent', `${COUT_CONTINENT} ⚡`],
];

/** Aide pendant le combat : historique des tours, coûts et bonus. Le minuteur est arrêté tant qu'elle est ouverte. */
export function AideCombat({ partie, adversaire, onFermer }: { partie: Partie; adversaire: string; onFermer: () => void }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);
  const tours = historiqueTours(partie);

  return (
    <dialog
      ref={dialogue}
      className={styles.aide}
      aria-labelledby="titre-aide-combat"
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
    >
      <header className={styles.entete}>
        <h2 id="titre-aide-combat">Aide et historique</h2>
        <button type="button" onClick={onFermer} autoFocus>
          Fermer
        </button>
      </header>

      <section>
        <h3>Derniers tours</h3>
        {tours.length === 0 ? (
          <p>Le combat n’a pas encore commencé.</p>
        ) : (
          <ol className={styles.tours}>
            {tours.slice(0, 6).map((t) => (
              <li key={t.numero} data-camp={t.camp}>
                <strong>{t.camp === 'joueur' ? 'Vous' : adversaire}</strong>
                <ul>
                  {t.lignes.length === 0 ? <li>Aucune action.</li> : t.lignes.map((l, i) => <li key={i}>{l}</li>)}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h3>Coûts</h3>
        <dl className={styles.couts}>
          {ACTIONS.map(([nom, cout]) => (
            <div key={nom}>
              <dt>{nom}</dt>
              <dd>{cout}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h3>À retenir</h3>
        <ul className={styles.bonus}>
          <li>Les défenseurs ({DEFENSEURS_MAX} au plus) protègent les attaquants : il faut les détruire d’abord.</li>
          <li>Plateau vide : posez d’abord une carte de votre main, les autres actions attendent.</li>
          <li>Une attaque retire de 50 à 100 % de l’attaque à la défense de la cible.</li>
          <li>
            Carte continent sur le plateau : +{RENFORT_CONTINENT * 100} % d’attaque et de défense pour vos pays de ce
            continent, tant qu’elle est en vie.
          </li>
          <li>Ultime à étoiles (★) : son talent n’agit que si elle est en vie sur le plateau.</li>
          <li>Les éclairs non dépensés se gardent, et chaque tour en rapporte jusqu’à {GAIN_MAX}.</li>
        </ul>
      </section>
    </dialog>
  );
}
