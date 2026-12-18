import { useEffect, useRef } from 'react';
import { CartePays, CONTINENTS, nomRarete, rareteDe, type Pays } from '@/entities/pays';
import type { InfoPossession } from '@/entities/joueur/collection';
import { pluriel } from '@/shared/format';
import styles from './Album.module.css';

type Props = { pays: Pays; info: InfoPossession | undefined; onFermer: () => void };

/** Carte agrandie : capitale, scores détaillés, date d'obtention, nombre de doublons. */
export function CarteAgrandie({ pays, info, onFermer }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  const doublons = Math.max(0, (info?.exemplaires ?? 1) - 1);

  return (
    <dialog
      ref={dialogue}
      className={styles.agrandie}
      aria-label={`Carte ${pays.nom}`}
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onFermer();
      }}
    >
      <div className={styles.agrandieContenu}>
        <div className={styles.agrandieCarte}>
          <CartePays pays={pays} />
        </div>
        <dl className={styles.details}>
          <div>
            <dt>Capitale</dt>
            <dd>{pays.capitale}</dd>
          </div>
          <div>
            <dt>Continent</dt>
            <dd>{CONTINENTS.find((c) => c.id === pays.continent)?.nom}</dd>
          </div>
          <div>
            <dt>Pouvoir (PIB)</dt>
            <dd>{pays.pouvoir} / 100</dd>
          </div>
          <div>
            <dt>Défense (armée)</dt>
            <dd>{pays.defense} / 100</dd>
          </div>
          <div>
            <dt>Rareté</dt>
            <dd>
              {nomRarete(rareteDe(pays.pouvoir, pays.defense))} ({Math.round(((pays.pouvoir + pays.defense) / 200) * 100)} %)
            </dd>
          </div>
          {info && (
            <div>
              <dt>Obtenue le</dt>
              <dd>{new Date(info.premiereDate).toLocaleDateString('fr-FR', { dateStyle: 'long' })}</dd>
            </div>
          )}
          <div>
            <dt>Doublons</dt>
            <dd>{doublons === 0 ? 'Aucun' : pluriel(doublons, 'doublon')}</dd>
          </div>
        </dl>
        {pays.estime && <p className={styles.estime}>Un des scores de ce pays est estimé à la main, faute de donnée publiée.</p>}
        <button type="button" className={styles.fermer} onClick={onFermer} autoFocus>
          Fermer
        </button>
      </div>
    </dialog>
  );
}
