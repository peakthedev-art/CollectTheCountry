import { useEffect, useRef, type ReactNode } from 'react';
import { CarteJeu, CONTINENTS, estContinent, nomRarete, prixCarte, rareteDe, type Carte } from '@/entities/pays';
import { Piece } from '@/shared/Piece';
import { pluriel } from '@/shared/format';
import type { InfoPossession } from './collection';
import styles from './CarteAgrandie.module.css';

type Props = {
  carte: Carte;
  info: InfoPossession | undefined;
  /** Exemplaire précis consulté (page Mes cartes). */
  exemplaire?: { rang: number; total: number; date: string };
  onFermer: () => void;
  /** Action supplémentaire (ex. : recycler ce doublon). */
  action?: ReactNode;
};

const dateLongue = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { dateStyle: 'long' });

/** Carte agrandie : capitale, scores détaillés, date d'obtention, nombre de doublons. */
export function CarteAgrandie({ carte, info, exemplaire, onFermer, action }: Props) {
  const continent = estContinent(carte) ? carte : null;
  const paysCarte = estContinent(carte) ? null : carte;
  const dialogue = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  const doublons = Math.max(0, (info?.exemplaires ?? 1) - 1);
  const pourcent = Math.round(((carte.pouvoir + carte.defense) / 200) * 100);

  return (
    <dialog
      ref={dialogue}
      className={styles.dialogue}
      aria-label={`Carte ${carte.nom}`}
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
          <CarteJeu carte={carte} />
        </div>
        <dl className={styles.details}>
          {continent ? (
            <>
              <div>
                <dt>Type</dt>
                <dd>Carte continent</dd>
              </div>
              <div>
                <dt>Pays du continent</dt>
                <dd>{continent.nombrePays}</dd>
              </div>
              <div>
                <dt>Pouvoir moyen</dt>
                <dd>{continent.pouvoir} / 100</dd>
              </div>
              <div>
                <dt>Défense moyenne</dt>
                <dd>{continent.defense} / 100</dd>
              </div>
            </>
          ) : paysCarte ? (
            <>
              <div>
                <dt>Capitale</dt>
                <dd>{paysCarte.capitale}</dd>
              </div>
              <div>
                <dt>Continent</dt>
                <dd>{CONTINENTS.find((c) => c.id === paysCarte.continent)?.nom}</dd>
              </div>
              <div>
                <dt>Pouvoir (PIB)</dt>
                <dd>{paysCarte.pouvoir} / 100</dd>
              </div>
              <div>
                <dt>Défense (armée)</dt>
                <dd>{paysCarte.defense} / 100</dd>
              </div>
              <div>
                <dt>Rareté</dt>
                <dd>
                  {nomRarete(rareteDe(paysCarte.pouvoir, paysCarte.defense))}
                  <small> · score {pourcent} / 100 (pouvoir et défense réunis)</small>
                </dd>
              </div>
            </>
          ) : null}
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
              {prixCarte(carte)} <Piece />
            </dd>
          </div>
          {paysCarte && (
            <div>
              <dt>Numéro</dt>
              <dd>{paysCarte.id}</dd>
            </div>
          )}
        </dl>
        {paysCarte?.estime && (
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
