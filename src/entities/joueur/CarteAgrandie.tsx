import { useEffect, useRef, type ReactNode } from 'react';
import {
  CarteJeu,
  CONTINENTS,
  COUT_CONTINENT,
  COUT_OBJET,
  aUnTalent,
  effetDe,
  effetTalent,
  estCapitale,
  estContinent,
  estObjet,
  estPays,
  nomRarete,
  placesDe,
  pourcentageScores,
  prixCarte,
  rareteDe,
  RENFORT_CONTINENT,
  scoresCombat,
  SCORE_MAX,
  SCORE_MAX_ULTIME,
  type Carte,
} from '@/entities/pays';
import { Piece } from '@/shared/Piece';
import { nombre, pluriel } from '@/shared/format';
import { AmeliorationCarte } from './AmeliorationCarte';
import type { InfoPossession } from './collection';
import { etoilesDe, etoilesObjets } from './etoiles';
import { useJoueur } from './useJoueur';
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

/** Carte agrandie : capitale, scores détaillés, date d'obtention, nombre de doublons ; pour un objet ou une Ultime, ses étoiles. */
export function CarteAgrandie({ carte, info, exemplaire, onFermer, action }: Props) {
  const continent = estContinent(carte) ? carte : null;
  const objet = estObjet(carte) ? carte : null;
  const paysCarte = estPays(carte) ? carte : null;
  /** Carte qui peut gagner des étoiles. */
  const ameliorable = objet ?? (paysCarte && aUnTalent(paysCarte.id) ? paysCarte : null);
  const speciale = 'type' in carte && carte.type === 'speciale' ? carte : null;
  const piece = 'type' in carte && carte.type === 'piece' ? carte : null;
  const etoiles = etoilesDe(etoilesObjets(useJoueur().ameliorations), carte.id);
  const dialogue = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  const doublons = Math.max(0, (info?.exemplaires ?? 1) - 1);
  const pourcent = paysCarte ? pourcentageScores(paysCarte.pouvoir, paysCarte.defense) : 0;
  /** Échelle des scores : 250 pour les Ultimes, 200 pour les autres. */
  const maximum = paysCarte && rareteDe(paysCarte.pouvoir, paysCarte.defense) === 'ultime' ? SCORE_MAX_ULTIME : SCORE_MAX;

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
          <CarteJeu carte={carte} etoiles={etoiles} />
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
                <dt>En combat</dt>
                <dd>
                  +{RENFORT_CONTINENT * 100} % d’attaque et de défense à vos pays et capitales de ce continent, tant qu’elle est sur le
                  plateau. Elle n’attaque pas.
                </dd>
              </div>
              <div>
                <dt>Coût de pose</dt>
                <dd>{COUT_CONTINENT} ⚡</dd>
              </div>
              <div>
                <dt>Défense</dt>
                <dd>
                  {continent.defense} / {SCORE_MAX}
                </dd>
              </div>
            </>
          ) : objet ? (
            <>
              <div>
                <dt>Type</dt>
                <dd>Carte objet</dd>
              </div>
              <div>
                <dt>Effet</dt>
                <dd>{effetDe(objet.id, etoiles)}</dd>
              </div>
              <div>
                <dt>Coût en combat</dt>
                <dd>{COUT_OBJET} ⚡, une fois par partie</dd>
              </div>
            </>
          ) : speciale ? (
            <>
              <div>
                <dt>Type</dt>
                <dd>Carte spéciale, unique</dd>
              </div>
              <div>
                <dt>Effet</dt>
                <dd>{speciale.description}</dd>
              </div>
              <div>
                <dt>En combat</dt>
                <dd>
                  {speciale.cout} ⚡, une fois par partie. Elle prend la place de {placesDe(speciale.id)} objets.
                </dd>
              </div>
            </>
          ) : piece ? (
            <div>
              <dt>Type</dt>
              <dd>Pièce de puzzle, à retrouver dans l’album puzzle</dd>
            </div>
          ) : paysCarte ? (
            <>
              <div>
                <dt>Type</dt>
                <dd>{estCapitale(paysCarte) ? 'Carte capitale' : 'Carte pays'}</dd>
              </div>
              <div>
                <dt>{estCapitale(paysCarte) ? 'Capitale de' : 'Capitale'}</dt>
                <dd>{paysCarte.capitale}</dd>
              </div>
              <div>
                <dt>Continent</dt>
                <dd>{CONTINENTS.find((c) => c.id === paysCarte.continent)?.nom}</dd>
              </div>
              <div>
                <dt>{estCapitale(paysCarte) ? 'Pouvoir (touristes)' : 'Pouvoir (PIB)'}</dt>
                <dd>
                  {scoresCombat(paysCarte).pouvoir} / {maximum}
                </dd>
              </div>
              <div>
                <dt>{estCapitale(paysCarte) ? 'Défense (PIB de la ville)' : 'Défense (armée)'}</dt>
                <dd>
                  {scoresCombat(paysCarte).defense} / {maximum}
                </dd>
              </div>
              {ameliorable && (
                <div>
                  <dt>Talent</dt>
                  <dd>{effetTalent(paysCarte.id, etoiles)}</dd>
                </div>
              )}
              <div>
                <dt>Rareté</dt>
                <dd>
                  {nomRarete(rareteDe(paysCarte.pouvoir, paysCarte.defense))}
                  {maximum === SCORE_MAX && <small> · score {pourcent} / 100 (pouvoir et défense réunis)</small>}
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
          {!speciale && (
            <>
              <div>
                <dt>Doublons</dt>
                <dd>{doublons === 0 ? 'Aucun' : pluriel(doublons, 'doublon')}</dd>
              </div>
              <div>
                <dt>Prix de revente</dt>
                <dd>
                  {nombre(prixCarte(carte))} <Piece />
                </dd>
              </div>
            </>
          )}
          {!continent && (
            <div>
              <dt>Numéro</dt>
              <dd>{carte.id}</dd>
            </div>
          )}
        </dl>
        {paysCarte?.estime && (
          <p className={styles.estime}>Un score au moins de cette carte est estimé à la main, faute de donnée publiée.</p>
        )}
        {paysCarte && ameliorable && (
          <p className={styles.estime}>Son talent n’agit que si la carte est en vie sur le plateau, jamais en main ni dans la défausse.</p>
        )}
        {ameliorable && info && <AmeliorationCarte carte={ameliorable} etoiles={etoiles} doublons={doublons} />}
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
