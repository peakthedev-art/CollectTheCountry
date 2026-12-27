import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { RareteMutation } from '@/entities/pays';
import {
  articleParId,
  cartesTirees,
  FIN_ROUTE,
  LIGUES,
  ligueDe,
  nomGainRoute,
  OuverturePack,
  Pack,
  PALIERS_ROUTE,
  paliersARecuperer,
  recordTrophees,
  SKIN_DEFAUT,
  TEXTE_TROPHEES_MAX,
  TROPHEES_MAX,
  tropheesJoueur,
  type ArticlePack,
  type CarteTiree,
  type PalierRoute,
} from '@/entities/marche';
import { demanderPalier, messageErreur } from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { enregistrer, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { Icone } from '@/shared/Icone';
import page from '@/shared/Page.module.css';
import { Piece } from '@/shared/Piece';
import { nombre, pluriel } from '@/shared/format';
import { useAncre } from '@/shared/useAncre';
import { useEnLigne } from '@/shared/useEnLigne';
import styles from './RouteTrophees.module.css';

type Ouverture = { article: ArticlePack; cartes: CarteTiree[]; mutation: RareteMutation | null };

const packDe = (p: PalierRoute): ArticlePack | null => {
  const a = p.pack ? articleParId(p.pack) : undefined;
  return a?.type === 'pack' ? a : null;
};

/** Paliers rangés par étape : ceux qu'on atteint en affrontant ses adversaires. */
const ETAPES = LIGUES.map((ligue, i) => ({
  ligue,
  paliers: PALIERS_ROUTE.filter((p) => p.seuil > ligue.depuis && p.seuil <= (LIGUES[i + 1]?.depuis ?? FIN_ROUTE)),
}));

/**
 * Route des trophées, sur l'accueil : une ligne horizontale à faire défiler, du départ à 3 000.
 * `onPack` : ouverture affichée (null une fois refermée), pour ne pas la compter trop tôt dans la collection.
 */
export function RouteTrophees({ onPack }: { onPack: (ouverture: string | null) => void }) {
  const joueur = useJoueur();
  const enLigne = useEnLigne();
  useAncre();
  const [enCours, setEnCours] = useState<number | null>(null);
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null);
  const [ouverture, setOuverture] = useState<Ouverture | null>(null);

  const { victoires, defaites, route } = joueur;
  const trophees = useMemo(() => tropheesJoueur(victoires, defaites), [victoires, defaites]);
  const record = useMemo(() => recordTrophees(victoires, defaites), [victoires, defaites]);
  const aRecuperer = paliersARecuperer(record, route);
  const obtenus = new Set(route.map((r) => r.seuil));
  const prochain = PALIERS_ROUTE.find((p) => p.seuil > record);
  const precedent = PALIERS_ROUTE.findLast((p) => p.seuil <= record)?.seuil ?? 0;
  const ligue = ligueDe(trophees);

  const piste = useRef<HTMLDivElement>(null);
  /** Amène un palier au milieu de la piste (sans faire bouger la page). */
  function montrer(seuil: number, comportement: ScrollBehavior) {
    const p = piste.current;
    const palier = p?.querySelector(`[data-seuil="${seuil}"]`);
    if (!p || !palier) return;
    const a = palier.getBoundingClientRect();
    const b = p.getBoundingClientRect();
    p.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: comportement });
  }
  const defiler = (sens: 1 | -1) => piste.current?.scrollBy({ left: sens * piste.current.clientWidth * 0.8, behavior: 'smooth' });
  // À l'arrivée : la première récompense à prendre, sinon le prochain palier.
  const [depart] = useState(aRecuperer[0]?.seuil ?? prochain?.seuil ?? FIN_ROUTE);
  useEffect(() => {
    montrer(depart, 'instant');
  }, [depart]);

  async function recuperer(p: PalierRoute) {
    if (enCours !== null) return;
    setMessage(null);
    setEnCours(p.seuil);
    const avant = paysPossedes(obtenirDonnees().ouvertures);
    try {
      const r = await demanderPalier(p.seuil);
      const article = packDe(p);
      if (r.ouverture && article) {
        onPack(r.ouverture.id);
        setOuverture({ article, cartes: cartesTirees(r.ouverture, avant), mutation: r.mutation });
      }
      enregistrer('route', r.palier, r.ouverture);
      // La récompense suivante vient au centre, prête à être prise.
      const reste = aRecuperer.filter((x) => x.seuil !== p.seuil);
      const suivante = reste.find((x) => x.seuil > p.seuil) ?? reste[0];
      if (suivante) montrer(suivante.seuil, 'smooth');
      setMessage({ texte: `Récupéré : ${nomGainRoute(p)}.`, erreur: false });
    } catch (e) {
      setMessage({
        texte: messageErreur(e, 'Connexion impossible : récupérer une récompense demande le serveur.'),
        erreur: true,
      });
    } finally {
      setEnCours(null);
    }
  }

  return (
    <section id="route" className={`${page.encart} ${page.ancre}`} aria-labelledby="titre-route">
      <div className={styles.entete}>
        <h2 id="titre-route">Route des trophées</h2>
        <p className={styles.total}>
          <Icone nom="trophee" /> <strong>{nombre(trophees)}</strong>
          {record > trophees && <small>record {nombre(record)}</small>}
        </p>
      </div>
      <div className={styles.bilan}>
        <div className={styles.suite}>
          {prochain ? (
            <>
              <p>
                Prochain palier : <strong>{nomGainRoute(prochain)}</strong> à {nombre(prochain.seuil)} trophées
              </p>
              <div
                className={styles.jauge}
                role="progressbar"
                aria-label="Progression vers le prochain palier"
                aria-valuemin={precedent}
                aria-valuemax={prochain.seuil}
                aria-valuenow={record}
              >
                <span style={{ '--part': (record - precedent) / (prochain.seuil - precedent) } as CSSProperties} />
              </div>
            </>
          ) : (
            <p>
              <strong>Route terminée : {nombre(FIN_ROUTE)} trophées atteints !</strong>
            </p>
          )}
          {trophees >= TROPHEES_MAX && <p>{TEXTE_TROPHEES_MAX}</p>}
        </div>
        {aRecuperer.length > 0 ? (
          <button type="button" className={styles.bouton} onClick={() => montrer(aRecuperer[0]!.seuil, 'smooth')}>
            {pluriel(aRecuperer.length, 'récompense')} à récupérer
          </button>
        ) : (
          <Link className={styles.jouer} to="/jouer">
            Gagner des trophées
          </Link>
        )}
      </div>

      <div className={styles.cadre}>
        <button type="button" className={styles.fleche} onClick={() => defiler(-1)} aria-label="Voir les paliers précédents">
          ←
        </button>
        <div ref={piste} className={styles.piste} role="region" aria-label="Paliers de la route, à faire défiler" tabIndex={0}>
          {ETAPES.map(({ ligue: etape, paliers }) => (
            <section key={etape.depuis} className={styles.etape} data-active={etape === ligue || undefined}>
              <header>
                <h3>
                  {etape.nom} <small>dès {nombre(etape.depuis)}</small>
                </h3>
                <p>{etape.adversaires}</p>
              </header>
              <ol>
                {paliers.map((p) => {
                  const etat = obtenus.has(p.seuil) ? 'obtenu' : p.seuil <= record ? 'pret' : p === prochain ? 'prochain' : 'loin';
                  const article = packDe(p);
                  return (
                    <li key={p.seuil} data-seuil={p.seuil} className={styles.palier} data-etat={etat} data-grand={p.seuil % 1000 === 0 || undefined}>
                      <div className={styles.gain}>
                        {etat === 'pret' && <span className={styles.etiquette}>À récupérer</span>}
                        <span className={styles.visuel} aria-hidden="true">
                          {article ? (
                            <Pack
                              cartes={article.cartes}
                              mutation={article.rarete}
                              continent={article.continent === true}
                              skin={joueur.skinPack ?? SKIN_DEFAUT}
                            />
                          ) : (
                            <Piece taille="3.6rem" />
                          )}
                        </span>
                        <strong>{nomGainRoute(p)}</strong>
                        {article && <small>{article.description}</small>}
                        <span className={styles.pied}>
                          {etat === 'obtenu' && 'Récupéré ✓'}
                          {etat === 'prochain' && `encore ${nombre(p.seuil - record)}`}
                          {etat === 'pret' && (
                            <button
                              type="button"
                              className={styles.bouton}
                              disabled={enCours !== null || !enLigne}
                              onClick={() => void recuperer(p)}
                              aria-label={`Récupérer ${nomGainRoute(p)}, palier ${nombre(p.seuil)}`}
                            >
                              {enCours === p.seuil ? 'Envoi…' : 'Récupérer'}
                            </button>
                          )}
                        </span>
                      </div>
                      <span className={styles.borne}>
                        {nombre(p.seuil)}
                        <span className="visuellement-cache"> trophées</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
        <button type="button" className={styles.fleche} onClick={() => defiler(1)} aria-label="Voir les paliers suivants">
          →
        </button>
      </div>
      {message && (
        <p className={message.erreur ? styles.erreur : styles.succes} role={message.erreur ? 'alert' : 'status'}>
          {message.texte}
        </p>
      )}

      {ouverture && (
        <OuverturePack
          cartes={ouverture.cartes}
          mutation={ouverture.mutation}
          nombreCartes={ouverture.article.cartes}
          rarete={ouverture.article.rarete}
          continent={ouverture.article.continent === true}
          skin={joueur.skinPack ?? SKIN_DEFAUT}
          onFermer={() => {
            setOuverture(null);
            onPack(null);
          }}
        />
      )}
    </section>
  );
}
