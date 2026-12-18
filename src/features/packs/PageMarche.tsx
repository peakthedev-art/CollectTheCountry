import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { Confirmation } from '@/shared/Confirmation';
import { Piece } from '@/shared/Piece';
import { nombre } from '@/shared/format';
import { useEnLigne } from '@/shared/useEnLigne';
import { carteParId, CARTES_CONTINENT, PROBABILITES_INITIALES, type RareteMutation } from '@/entities/pays';
import {
  Pack,
  PACK_CONTINENT,
  PACKS_CLASSIQUES,
  PACKS_RARETES,
  SKIN_DEFAUT,
  SKINS,
  type Article,
  type ArticlePack,
} from '@/entities/marche';
import { DEBUG_ACTIF, demanderAchat, ErreurJeu } from '@/entities/joueur/api';
import { paysPossedes, skinsPossedes, soldePieces } from '@/entities/joueur/collection';
import { enregistrerAchat, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { OuverturePack, type CarteTiree } from '@/entities/marche/OuverturePack';
import { probasDebug } from './probasDebug';
import { RecompenseDuJour } from './RecompenseDuJour';
import styles from './PageMarche.module.css';

type Ouverture = {
  numero: number;
  article: ArticlePack;
  cartes: CarteTiree[] | null;
  mutation: RareteMutation | null;
};

function messageErreur(e: unknown): string {
  if (!(e instanceof ErreurJeu)) return 'Une erreur inattendue est survenue.';
  if (e.code === 'reseau') return 'Connexion impossible : acheter demande le serveur. Aucune pièce n’a été dépensée.';
  return e.message;
}

/**
 * Marché, en trois rayons : packs classiques (peuvent muter), packs de rareté à l'unité ou par 5,
 * décorations de pack. Tout se paie en pièces.
 */
export function PageMarche() {
  const { recyclages, achats, recompenses, victoires, skinPack } = useJoueur();
  const solde = soldePieces(recyclages, achats, recompenses, victoires);
  const possedes = useMemo(() => skinsPossedes(achats, SKIN_DEFAUT), [achats]);
  const skin = skinPack ?? SKIN_DEFAUT;
  const enLigne = useEnLigne();
  const [aConfirmer, setAConfirmer] = useState<Article | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [ouverture, setOuverture] = useState<Ouverture | null>(null);
  const [message, setMessage] = useState<{ type: 'erreur' | 'succes'; texte: string } | null>(null);

  async function acheter(article: Article) {
    setAConfirmer(null);
    setMessage(null);
    setEnCours(true);
    const numero = (ouverture?.numero ?? 0) + 1;
    if (article.type === 'pack') setOuverture({ numero, article, cartes: null, mutation: null });
    const d = obtenirDonnees();
    const avant = paysPossedes(d.ouvertures);
    try {
      const r = await demanderAchat({
        article: article.id,
        recyclages: d.recyclages,
        achats: d.achats,
        recompenses: d.recompenses,
        victoires: d.victoires,
        ...(DEBUG_ACTIF && article.type === 'pack' ? { probas: probasDebug() } : {}),
      });
      // Enregistré avant tout affichage : une coupure ensuite ne fait rien perdre.
      enregistrerAchat(r.achat, r.ouverture);
      if (article.type === 'pack' && r.ouverture) {
        const cartes = r.ouverture.cartes.map((id) => {
          const pays = carteParId(id);
          if (!pays) throw new Error(`Carte inconnue : ${id}`);
          const nouvelle = !avant.has(id);
          avant.add(id);
          return { pays, nouvelle };
        });
        setOuverture({ numero, article, cartes, mutation: r.mutation });
      } else {
        setMessage({ type: 'succes', texte: `Décoration « ${article.nom} » achetée.` });
      }
    } catch (e) {
      setOuverture(null);
      setMessage({ type: 'erreur', texte: messageErreur(e) });
    } finally {
      setEnCours(false);
    }
  }

  /** Bouton d'achat avec le prix ; `libelle` précise l'option (×1, ×5). */
  function bouton(article: Article, libelle?: string) {
    const manque = article.prix - solde;
    return (
      <button
        type="button"
        className={styles.acheter}
        disabled={manque > 0 || enCours || !enLigne}
        onClick={() => setAConfirmer(article)}
        title={manque > 0 ? `Il manque ${nombre(manque)} pièces` : undefined}
      >
        {libelle && <span className={styles.option}>{libelle}</span>}
        <span className={styles.prix}>
          <Piece /> {nombre(article.prix)}
        </span>
      </button>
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
        <p className={message.type === 'erreur' ? styles.alerte : styles.succes} role={message.type === 'erreur' ? 'alert' : 'status'}>
          {message.texte}
          {message.type === 'succes' && (
            <>
              {' '}
              <Link to="/parametres">L’utiliser dans les paramètres</Link>
            </>
          )}
        </p>
      )}

      <RecompenseDuJour />

      <section className={styles.rayon} aria-labelledby="titre-classiques">
        <header className={styles.enteteRayon}>
          <h2 id="titre-classiques">Packs classiques</h2>
          <p>
            Chacun a {PROBABILITES_INITIALES.mutation} % de chances de muter : toutes ses cartes deviennent Rare, Epic,
            Légendaire ou Mythique.
          </p>
        </header>
        <ul className={styles.vitrine}>
          {PACKS_CLASSIQUES.map((p) => (
            <li key={p.id} className={styles.article}>
              <div className={styles.scene}>
                <div className={styles.visuel}>
                  <Pack skin={skin} cartes={p.cartes} />
                </div>
              </div>
              <div className={styles.corps}>
                <h3>{p.nom}</h3>
                <p className={styles.etiquettes}>
                  <span>{p.description}</span>
                  <span className={styles.mutable}>Peut muter</span>
                </p>
                {bouton(p)}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.rayon} aria-labelledby="titre-raretes">
        <header className={styles.enteteRayon}>
          <h2 id="titre-raretes">Packs de rareté</h2>
          <p>
            Déjà mutés : toutes les cartes sont de la rareté, sans nouvelle mutation. En pack de 3 cartes ou en
            super pack de 5 cartes.
          </p>
        </header>
        <ul className={styles.vitrine}>
          {PACKS_RARETES.map((r) => (
            <li key={r.rarete} className={styles.article} data-rarete={r.rarete}>
              <div className={styles.scene}>
                <div className={styles.visuel}>
                  <Pack skin={skin} mutation={r.rarete} cartes={3} />
                </div>
              </div>
              <div className={styles.corps}>
                <h3>{r.nom}</h3>
                <p className={styles.etiquettes}>
                  <span>Ne mute pas</span>
                </p>
                <div className={styles.options}>
                  {bouton(r.unite, 'Pack · 3 cartes')}
                  {bouton(r.super, 'Super · 5 cartes')}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.rayon} aria-labelledby="titre-continents">
        <header className={styles.enteteRayon}>
          <h2 id="titre-continents">Pack continent</h2>
          <p>
            Une carte continent, rangée sur la page de son continent dans l’album. Les {CARTES_CONTINENT.length}{' '}
            continents ont la même chance ; pouvoir et défense sont la moyenne de leurs pays.
          </p>
        </header>
        <div className={styles.continent}>
          <div className={styles.sceneContinent}>
            <div className={styles.visuelContinent}>
              <Pack continent cartes={PACK_CONTINENT.cartes} />
            </div>
          </div>
          <div className={styles.corpsContinent}>
            <h3>{PACK_CONTINENT.nom}</h3>
            <ul className={styles.listeContinents}>
              {CARTES_CONTINENT.map((c) => (
                <li key={c.id}>
                  <span>{c.nom}</span>
                  <span className={styles.scores}>
                    ATQ {c.pouvoir} · DEF {c.defense}
                  </span>
                </li>
              ))}
            </ul>
            {bouton(PACK_CONTINENT)}
          </div>
        </div>
      </section>

      <section className={styles.rayon} aria-labelledby="titre-skins">
        <header className={styles.enteteRayon}>
          <h2 id="titre-skins">Décorations de pack</h2>
          <p>
            Changent l’apparence de vos packs ; à choisir dans les <Link to="/parametres">paramètres</Link>. Un pack muté
            garde la couleur de sa rareté.
          </p>
        </header>
        <ul className={`${styles.vitrine} ${styles.vitrineSkins}`}>
          {SKINS.filter((s) => s.prix > 0).map((s) => (
            <li key={s.id} className={styles.article}>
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
                {possedes.has(s.id) ? <p className={styles.possede}>Possédée</p> : bouton(s)}
              </div>
            </li>
          ))}
        </ul>
      </section>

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
          skin={skin}
          onFermer={() => setOuverture(null)}
        />
      )}
    </>
  );
}
