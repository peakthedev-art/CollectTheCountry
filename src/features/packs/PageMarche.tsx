import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { Confirmation } from '@/shared/Confirmation';
import { Icone } from '@/shared/Icone';
import { Coche } from '@/shared/Marques';
import type { NomIcone } from '@/shared/nomsIcones';
import { Piece } from '@/shared/Piece';
import { nombre } from '@/shared/format';
import { sonCarte, sonPieces } from '@/shared/sons';
import { useEnLigne } from '@/shared/useEnLigne';
import {
  ApercuSkinCarte,
  CARTES_CONTINENT,
  PAYS_APERCU,
  piecesDe,
  PROBABILITES,
  puzzleParId,
  puzzleTermine,
  RENFORT_CONTINENT,
  RevelationSpeciale,
  specialeParId,
  type CarteSpeciale,
  type RareteMutation,
} from '@/entities/pays';
import {
  cartesTirees,
  jourDe,
  OuverturePack,
  Pack,
  PACK_CONTINENT,
  PACKS_OBJETS,
  PACK_NOUVEL_AN,
  PACKS_CLASSIQUES,
  PACKS_RARETES,
  SKIN_DEFAUT,
  SKINS,
  SKIN_CARTE_DEFAUT,
  SKINS_CARTES,
  FOND_DEFAUT,
  FONDS,
  type Article,
  type ArticlePack,
  type CarteTiree,
} from '@/entities/marche';
import { Fond } from '@/entities/marche/Fond';
import { demanderAchat, messageErreur } from '@/entities/joueur/api';
import { paysPossedes, skinsPossedes, soldePieces } from '@/entities/joueur/collection';
import { choisirFondSite, choisirSkinCarte, choisirSkinPack, depenser, enregistrer, noterDecouverte, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { useMaintenant } from '@/entities/joueur/useMaintenant';
import { RecompenseDuJour } from './RecompenseDuJour';
import styles from './PageMarche.module.css';

/** Packs évènement en vente, du plus récent au plus ancien. */
const EVENEMENTS = [
  { pack: PACK_NOUVEL_AN, titre: 'Évènement du Nouvel An', style: styles.nouvelAn },
].map((e) => ({ ...e, pieces: piecesDe(puzzleParId(e.pack.puzzle!)!) }));

/** Rayons du Marché, un seul affiché à la fois : `?rayon=` dans l'adresse (absent : les packs). */
type Rayon = 'packs' | 'offres' | 'skins' | 'fonds';
const RAYONS: readonly { id: Rayon; nom: string; icone: NomIcone }[] = [
  { id: 'packs', nom: 'Packs', icone: 'cartes' },
  { id: 'offres', nom: 'Offres', icone: 'cadeau' },
  { id: 'skins', nom: 'Skins', icone: 'couronne' },
  { id: 'fonds', nom: 'Fonds', icone: 'monde' },
];

/** Tailles d'un pack, d'après son nombre de cartes. */
const TAILLES: Record<number, string> = { 3: 'Pack', 5: 'Super', 10: 'Mega' };

/** Point rouge tant que le coffre du jour n'est pas ouvert. À part : lui seul suit l'horloge. */
function PointCoffre() {
  const { recompenses } = useJoueur();
  const jour = jourDe(useMaintenant());
  if (recompenses.some((r) => r.jour === jour)) return null;
  return (
    <span className={styles.point}>
      <span className="visuellement-cache">, coffre du jour à ouvrir</span>
    </span>
  );
}

type Ouverture = {
  numero: number;
  article: ArticlePack;
  cartes: CarteTiree[] | null;
  mutation: RareteMutation | null;
  /** Carte spéciale gagnée avec la dernière pièce d'un puzzle, montrée une fois le pack fermé. */
  gagnee?: CarteSpeciale;
};

/**
 * Marché, en 4 rayons : packs (une vitrine par genre, avec ses tailles), offres du moment (coffre du jour, évènements),
 * skins (cartes et packs) et fonds du site. Tout se paie en pièces.
 */
export function PageMarche() {
  const joueur = useJoueur();
  const [params] = useSearchParams();
  const rayon = RAYONS.find((r) => r.id === params.get('rayon'))?.id ?? 'packs';
  const { achats, skinPack, skinCarte, fondSite } = joueur;
  const solde = soldePieces(joueur);
  const possedes = useMemo(() => skinsPossedes(achats, SKIN_DEFAUT), [achats]);
  const fondsPossedes = useMemo(() => skinsPossedes(achats, FOND_DEFAUT), [achats]);
  const skin = skinPack ?? SKIN_DEFAUT;
  const enLigne = useEnLigne();
  const [aConfirmer, setAConfirmer] = useState<Article | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [ouverture, setOuverture] = useState<Ouverture | null>(null);
  const [revelee, setRevelee] = useState<CarteSpeciale | null>(null);
  const miennes = useMemo(() => paysPossedes(joueur.ouvertures), [joueur.ouvertures]);
  // Puzzle terminé : son offre disparaît, une fois refermé le pack qui l'a complété.
  const evenements = EVENEMENTS.map((e) => ({
    ...e,
    trouvees: e.pieces.filter((p) => miennes.has(p.id)).length,
    total: e.pieces.length,
  })).filter((e) => e.trouvees < e.total || ouverture?.article.id === e.pack.id);
  const [message, setMessage] = useState<{ type: 'erreur' | 'succes'; texte: string } | null>(null);

  async function acheter(article: Article) {
    setAConfirmer(null);
    setMessage(null);
    setEnCours(true);
    const numero = (ouverture?.numero ?? 0) + 1;
    if (article.type === 'pack') setOuverture({ numero, article, cartes: null, mutation: null });
    const avant = paysPossedes(obtenirDonnees().ouvertures);
    const puzzle = article.type === 'pack' && article.puzzle ? puzzleParId(article.puzzle) : undefined;
    const dejaTermine = puzzle !== undefined && puzzleTermine(puzzle, avant);
    try {
      const r = await depenser(async () => {
        const recu = await demanderAchat(article.id);
        // Enregistré avant tout affichage : une coupure ensuite ne fait rien perdre.
        enregistrer('achats', recu.achat, recu.ouverture);
        return recu;
      });
      if (obtenirDonnees().sons) sonPieces();
      if (article.type === 'pack' && r.ouverture) {
        const termine = puzzle && !dejaTermine && puzzleTermine(puzzle, paysPossedes(obtenirDonnees().ouvertures));
        setOuverture({
          numero,
          article,
          cartes: cartesTirees(r.ouverture, avant),
          mutation: r.mutation,
          gagnee: termine ? specialeParId(puzzle.carte) : undefined,
        });
      } else {
        setMessage({
          type: 'succes',
          texte:
            article.type === 'fond'
              ? `Fond « ${article.nom} » acheté.`
              : article.type === 'skin-carte'
                ? `Skin de cartes « ${article.nom} » acheté.`
                : `Décoration « ${article.nom} » achetée.`,
        });
      }
    } catch (e) {
      setOuverture(null);
      setMessage({ type: 'erreur', texte: messageErreur(e, 'Connexion impossible : acheter demande le serveur. Aucune pièce n’a été dépensée.') });
    } finally {
      setEnCours(false);
    }
  }

  /** Bouton d'achat avec le prix ; `libelle` précise la taille. */
  function bouton(article: Article, libelle?: string) {
    const manque = article.prix - solde;
    return (
      <button
        type="button"
        className={styles.acheter}
        disabled={manque > 0 || enCours || !enLigne}
        onClick={() => setAConfirmer(article)}
        aria-label={`Acheter ${article.nom}${libelle ? ` (${libelle})` : ''}, ${nombre(article.prix)} pièces${
          manque > 0 ? `, il manque ${nombre(manque)} pièces` : ''
        }`}
        title={manque > 0 ? `Il manque ${nombre(manque)} pièces` : undefined}
      >
        {libelle && <span className={styles.option}>{libelle}</span>}
        <span className={styles.prix}>
          <Piece /> {nombre(article.prix)}
        </span>
        {manque > 0 && <span className={styles.manque}>Il manque {nombre(manque)}</span>}
      </button>
    );
  }

  /** Un genre de pack : son visuel, ce qu'il contient et un bouton par taille. */
  function famille(nom: string, visuel: ReactNode, texte: ReactNode, tailles: readonly ArticlePack[], rarete?: RareteMutation) {
    return (
      <li key={nom} className={styles.article} data-rarete={rarete}>
        <div className={styles.scene}>
          <div className={styles.visuel}>{visuel}</div>
        </div>
        <div className={styles.corps}>
          <h3>{nom}</h3>
          {texte && <div className={styles.texte}>{texte}</div>}
          <div className={styles.options}>
            {tailles.map((p) => (
              <div key={p.id} className={styles.taille}>
                {bouton(p, p.continent ? p.description : `${TAILLES[p.cartes]} · ${p.cartes} ${p.genre === 'objets' ? 'objets' : 'cartes'}`)}
              </div>
            ))}
          </div>
        </div>
      </li>
    );
  }

  function utiliserSkin(id: string) {
    choisirSkinPack(id);
    noterDecouverte('decor');
  }

  /** Article déjà acheté : pastille « Acheté », et de quoi l'utiliser sans passer par le profil. */
  function etatPossede(actif: boolean, onUtiliser: () => void) {
    return (
      <div className={styles.possede}>
        <span className={styles.achete}>
          <Coche /> Acheté
        </span>
        {actif ? (
          <span className={styles.actif}>Sélectionné</span>
        ) : (
          <button type="button" className={styles.utiliser} onClick={onUtiliser}>
            Utiliser
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className={styles.entete}>
        <div>
          <h1 className={page.titre}>Marché</h1>
          <p className={page.intro}>Dépensez les pièces gagnées en recyclant vos doublons.</p>
        </div>
        <p className={styles.solde} aria-live="polite">
          <span className={styles.soldeLibelle}>Votre solde</span>
          <span className={styles.soldeValeur}>
            <Piece taille="1em" /> {nombre(solde)}
          </span>
        </p>
      </div>

      {!enLigne && (
        <p className={styles.alerte} role="status">
          Hors ligne : acheter demande une connexion.
        </p>
      )}
      {message && (
        // Fixé en bas de la fenêtre : visible où que soit le joueur dans la page.
        <div className={`${styles.message} ${message.type === 'erreur' ? styles.alerte : styles.succes}`} role={message.type === 'erreur' ? 'alert' : 'status'}>
          <p>
            {message.texte}
            {message.type === 'succes' && (
              <>
                {' '}
                <Link to="/profil#apparence">L’utiliser depuis le profil</Link>
              </>
            )}
          </p>
          <button type="button" onClick={() => setMessage(null)}>
            Fermer
          </button>
        </div>
      )}

      <nav className={styles.rayons} aria-label="Rayons du Marché">
        {RAYONS.map((r) => (
          <Link key={r.id} to={r.id === 'packs' ? '/marche' : `/marche?rayon=${r.id}`} replace aria-current={rayon === r.id ? 'page' : undefined}>
            <Icone nom={r.icone} taille="1.4em" />
            {r.nom}
            {r.id === 'offres' && <PointCoffre />}
          </Link>
        ))}
      </nav>

      {rayon === 'packs' && (
        <>
          <section className={styles.rayon} aria-labelledby="titre-packs">
            <header className={styles.enteteRayon}>
              <h2 id="titre-packs">Les packs</h2>
              <p>
                Choisissez un genre de pack, puis sa taille. <Link to="/probabilites">Toutes les probabilités</Link>
              </p>
            </header>
            <ul className={`${styles.vitrine} ${styles.vitrinePacks}`}>
              {famille(
                'Classique',
                <Pack skin={skin} cartes={3} />,
                <p>
                  Pays, capitales et {PROBABILITES.objet} % d’objets. {PROBABILITES.mutation} % de chances de muter : toutes ses cartes, sauf les
                  objets, prennent alors une même rareté.
                </p>,
                PACKS_CLASSIQUES,
              )}
              {famille(
                'Objets',
                <Pack genre="objets" cartes={3} />,
                <p>Rien que des objets à jouer en combat, tous avec la même chance.</p>,
                PACKS_OBJETS,
              )}
              {famille(
                'Continent',
                <Pack continent cartes={PACK_CONTINENT.cartes} />,
                <>
                  <p>
                    Une carte continent : +{RENFORT_CONTINENT * 100} % d’attaque et de défense à vos pays et capitales de ce continent posés
                    sur le plateau.
                  </p>
                  <details className={styles.details}>
                    <summary>Les {CARTES_CONTINENT.length} cartes et leur défense</summary>
                    <ul className={styles.chances}>
                      {CARTES_CONTINENT.map((c) => (
                        <li key={c.id}>
                          {c.nom} <strong>{c.defense}</strong>
                        </li>
                      ))}
                    </ul>
                  </details>
                </>,
                [PACK_CONTINENT],
              )}
            </ul>
          </section>

          <section className={styles.rayon} aria-labelledby="titre-raretes">
            <header className={styles.enteteRayon}>
              <h2 id="titre-raretes">Rareté garantie</h2>
              <p>Toutes les cartes sont des pays ou des capitales de la rareté choisie. Ni objet, ni mutation.</p>
            </header>
            <ul className={`${styles.vitrine} ${styles.vitrinePacks}`}>
              {PACKS_RARETES.map((r) => famille(r.nom, <Pack skin={skin} mutation={r.rarete} cartes={3} />, null, [r.unite, r.super], r.rarete))}
            </ul>
          </section>
        </>
      )}

      {rayon === 'offres' && (
        <>
          <RecompenseDuJour />
          {evenements.map(({ pack, titre, style, trouvees, total }) => (
            <section key={pack.id} className={styles.rayon} aria-labelledby={`titre-${pack.id}`}>
              <header className={styles.enteteRayon}>
                <h2 id={`titre-${pack.id}`}>{titre}</h2>
                <p>
                  Un puzzle de {total} pièces à réunir dans l’<Link to={`/album?livre=puzzles&puzzle=${pack.puzzle}`}>album puzzle</Link>. Terminé, il donne
                  une carte spéciale à jouer en combat.
                </p>
              </header>
              <div className={`${styles.continent} ${style}`}>
                <div className={styles.sceneContinent}>
                  <div className={styles.visuelContinent}>
                    <Pack puzzle={pack.puzzle} cartes={pack.cartes} />
                  </div>
                </div>
                <div className={styles.corpsContinent}>
                  <h3>{pack.nom}</h3>
                  <p className={styles.texteEvenement}>
                    {pack.cartes} pièces différentes dans chaque pack, toutes avec la même chance. Une pièce que vous avez déjà se
                    recycle contre des pièces de monnaie.
                  </p>
                  <p className={styles.avancee}>
                    <strong>
                      {trouvees} / {total}
                    </strong>{' '}
                    pièces trouvées
                    <span className={styles.jauge} aria-hidden="true">
                      <span style={{ transform: `scaleX(${trouvees / total})` }} />
                    </span>
                  </p>
                  {bouton(pack)}
                </div>
              </div>
            </section>
          ))}
        </>
      )}

      {rayon === 'skins' && (
        <>
          <section className={styles.rayon} aria-labelledby="titre-skins-cartes">
            <header className={styles.enteteRayon}>
              <h2 id="titre-skins-cartes">Skins de cartes</h2>
              <p>
                Habillent toutes vos cartes de pays et de capitales, dans la collection, l’album, les packs et vos combats ; à choisir dans votre{' '}
                <Link to="/profil#apparence">profil</Link>. La couleur de la rareté reste visible.
              </p>
            </header>
            <ul className={styles.vitrine}>
              {SKINS_CARTES.filter((s) => s.prix > 0).map((s) => {
                const actif = skinCarte === s.id;
                const achete = possedes.has(s.id);
                return (
                  <li key={s.id} className={styles.article} data-etat={!achete ? undefined : actif ? 'actif' : 'possede'}>
                    <div className={styles.scene}>
                      <div className={`${styles.visuel} ${styles.visuelCarte}`}>
                        <ApercuSkinCarte skin={s.id} pays={PAYS_APERCU} />
                      </div>
                    </div>
                    <div className={styles.corps}>
                      <h3>{s.nom}</h3>
                      <p className={styles.etiquettes}>
                        <span>{s.description}</span>
                      </p>
                      {achete ? etatPossede(actif, () => choisirSkinCarte(s.id)) : bouton(s)}
                      {achete && actif && (
                        <button type="button" className={styles.utiliser} onClick={() => choisirSkinCarte(SKIN_CARTE_DEFAUT)}>
                          Revenir au classique
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className={styles.rayon} aria-labelledby="titre-skins">
            <header className={styles.enteteRayon}>
              <h2 id="titre-skins">Décorations de pack</h2>
              <p>
                Changent l’apparence de vos packs ; à choisir dans votre <Link to="/profil#apparence">profil</Link>. Un pack muté
                garde la couleur de sa rareté.
              </p>
            </header>
            <ul className={`${styles.vitrine} ${styles.vitrineSkins}`}>
              {SKINS.filter((s) => s.prix > 0).map((s) => (
                <li key={s.id} className={styles.article} data-etat={!possedes.has(s.id) ? undefined : skin === s.id ? 'actif' : 'possede'}>
                  <div className={styles.scene}>
                    <div className={styles.visuel}>
                      <Pack skin={s.id} />
                    </div>
                  </div>
                  <div className={styles.corps}>
                    <h3>{s.nom}</h3>
                    <p className={styles.etiquettes}>
                      <span>{s.description}</span>
                    </p>
                    {possedes.has(s.id) ? etatPossede(skin === s.id, () => utiliserSkin(s.id)) : bouton(s)}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {rayon === 'fonds' && (
        <section className={styles.rayon} aria-labelledby="titre-fonds">
          <header className={styles.enteteRayon}>
            <h2 id="titre-fonds">Fonds du site</h2>
            <p>
              Remplacent le fond uni de toutes les pages, en version jour ou nuit selon votre thème ; à choisir dans votre{' '}
              <Link to="/profil#apparence">profil</Link>.
            </p>
          </header>
          <ul className={styles.vitrine}>
            {FONDS.filter((f) => f.prix > 0).map((f) => (
              <li key={f.id} className={styles.article} data-etat={!fondsPossedes.has(f.id) ? undefined : fondSite === f.id ? 'actif' : 'possede'}>
                <div className={styles.apercuFond}>
                  <Fond id={f.id} apercu />
                </div>
                <div className={styles.corps}>
                  <h3>{f.nom}</h3>
                  <p className={styles.descriptionFond}>{f.description}</p>
                  {fondsPossedes.has(f.id) ? etatPossede(fondSite === f.id, () => choisirFondSite(f.id)) : bouton(f)}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {aConfirmer && (
        <Confirmation
          titre={`Acheter « ${aConfirmer.nom} » ?`}
          libelleConfirmer={`Acheter pour ${nombre(aConfirmer.prix)} pièces`}
          onConfirmer={() => void acheter(aConfirmer)}
          onAnnuler={() => setAConfirmer(null)}
        >
          <p>
            {nombre(aConfirmer.prix)} pièces seront dépensées ; il vous en restera {nombre(solde - aConfirmer.prix)}.
            {aConfirmer.type === 'pack' && ' Le pack s’ouvre aussitôt.'}
          </p>
        </Confirmation>
      )}

      {ouverture && (
        <OuverturePack
          key={ouverture.numero}
          cartes={ouverture.cartes}
          mutation={ouverture.mutation}
          nombreCartes={ouverture.article.cartes}
          rarete={ouverture.article.rarete}
          continent={ouverture.article.continent === true}
          puzzle={ouverture.article.puzzle}
          genre={ouverture.article.genre}
          skin={skin}
          onFermer={() => {
            setOuverture(null);
            if (!ouverture.gagnee) return;
            setRevelee(ouverture.gagnee);
            if (obtenirDonnees().sons) sonCarte('ultime');
          }}
        />
      )}

      {revelee && (
        <RevelationSpeciale
          carte={revelee}
          texte="Puzzle terminé ! Emportez cette carte en combat à la place de 2 objets. Elle a sa page dans l’album."
          onFermer={() => setRevelee(null)}
        />
      )}
    </>
  );
}
