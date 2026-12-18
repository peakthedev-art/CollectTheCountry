import { useEffect, useRef, type ReactNode } from 'react';
import { CartePays, CONTINENTS, nomRarete, prixDe, rareteDe, type Pays } from '@/entities/pays';
import { Piece } from '@/shared/Piece';
import { pluriel } from '@/shared/format';
import type { InfoPossession } from './collection';
import styles from './CarteAgrandie.module.css';

type Props = {
  pays: Pays;
  info: InfoPossession | undefined;
  /** Exemplaire précis consulté (page Mes cartes). */
  exemplaire?: { rang: number; total: number; date: string };
  onFermer: () => void;
  /** Action supplémentaire (ex. : recycler ce doublon). */
  action?: ReactNode;
};

const dateLongue = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { dateStyle: 'long' });

/** Carte agrandie : capitale, scores détaillés, date d'obtention, nombre de doublons. */
export function CarteAgrandie({ pays, info, exemplaire, onFermer, action }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  const doublons = Math.max(0, (info?.exemplaires ?? 1) - 1);
  const pourcent = Math.round(((pays.pouvoir + pays.defense) / 200) * 100);

  return (
    <dialog
      ref={dialogue}
      className={styles.dialogue}
      aria-label={`Carte ${pays.nom}`}
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onFermer();
      }}
    >
      <div className={styles.contenu}>
        <div className={styles.carte}>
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
              {nomRarete(rareteDe(pays.pouvoir, pays.defense))} ({pourcent} %)
            </dd>
          </div>
          {info && (
            <div>
              <dt>Obtenue le</dt>
              <dd>{dateLongue(info.premiereDate)}</dd>
            </div>
          )}
          {exemplaire && exemplaire.rang > 1 && (
            <div>
              <dt>Cet exemplaire</dt>
              <dd>
                Doublon {exemplaire.rang}/{exemplaire.total}, le {dateLongue(exemplaire.date)}
              </dd>
            </div>
          )}
          <div>
            <dt>Doublons</dt>
            <dd>{doublons === 0 ? 'Aucun' : pluriel(doublons, 'doublon')}</dd>
          </div>
          <div>
            <dt>Prix de revente</dt>
            <dd>
              {prixDe(pays.pouvoir, pays.defense)} <Piece />
            </dd>
          </div>
          <div>
            <dt>Numéro</dt>
            <dd>{pays.id}</dd>
          </div>
        </dl>
        {pays.estime && (
          <p className={styles.estime}>Un des scores de ce pays est estimé à la main, faute de donnée publiée.</p>
        )}
        <div className={styles.actions}>
          {action}
          <button type="button" className={styles.fermer} onClick={onFermer} autoFocus>
            Fermer
          </button>
        </div>
      </div>
    </dialog>
  );
}
