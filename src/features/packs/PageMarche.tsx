import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { Confirmation } from '@/shared/Confirmation';
import { Piece } from '@/shared/Piece';
import { nombre } from '@/shared/format';
import { useEnLigne } from '@/shared/useEnLigne';
import { paysParId, type RareteMutation } from '@/entities/pays';
import { Pack, PACKS_MARCHE, SKIN_DEFAUT, SKINS, type Article, type ArticlePack } from '@/entities/marche';
import { DEBUG_ACTIF, demanderAchat, ErreurJeu } from '@/entities/joueur/api';
import { paysPossedes, skinsPossedes, soldePieces } from '@/entities/joueur/collection';
import { enregistrerAchat, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { OuverturePack, type CarteTiree } from './OuverturePack';
import { probasDebug } from './probasDebug';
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

/** Marché : packs (normaux, super, mega, déjà mutés) et décorations de pack, payés en pièces. */
export function PageMarche() {
  const { recyclages, achats, skinPack } = useJoueur();
  const solde = soldePieces(recyclages, achats);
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
        ...(DEBUG_ACTIF && article.type === 'pack' ? { probas: probasDebug() } : {}),
      });
      // Enregistré avant tout affichage : une coupure ensuite ne fait rien perdre.
      enregistrerAchat(r.achat, r.ouverture);
      if (article.type === 'pack' && r.ouverture) {
        const cartes = r.ouverture.cartes.map((id) => {
          const pays = paysParId(id);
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

  function bouton(article: Article, deja = false) {
    if (deja) return <p className={styles.possede}>Possédée</p>;
    const manque = article.prix - solde;
    return (
      <>
        <button
          type="button"
          className={styles.acheter}
          disabled={manque > 0 || enCours || !enLigne}
          onClick={() => setAConfirmer(article)}
        >
          Acheter · {nombre(article.prix)} <Piece />
        </button>
        {manque > 0 && <p className={styles.manque}>Il manque {nombre(manque)} pièces</p>}
      </>
    );
  }

  return (
    <>
      <h1 className={page.titre}>Marché</h1>
      <p className={page.intro}>
        Dépensez les pièces gagnées en recyclant vos doublons. Un pack normal, super ou mega peut muter ; un pack déjà
        muté donne toutes ses cartes de sa rareté.
      </p>

      <p className={styles.solde} aria-live="polite">
        Solde : <strong>{nombre(solde)}</strong> <Piece taille="1.2em" />
      </p>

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

      <section className={page.encart} aria-labelledby="titre-packs">
        <h2 id="titre-packs">Packs</h2>
        <ul className={styles.grille}>
          {PACKS_MARCHE.map((p) => (
            <li key={p.id} className={styles.article}>
              <div className={styles.visuel}>
                <Pack skin={skin} mutation={p.rarete} cartes={p.cartes} />
              </div>
              <h3>{p.nom}</h3>
              <p className={styles.description}>{p.description}</p>
              {bouton(p)}
            </li>
          ))}
        </ul>
      </section>

      <section className={page.encart} aria-labelledby="titre-skins">
        <h2 id="titre-skins">Décorations de pack</h2>
        <p className={styles.description}>
          Changent l’apparence de vos packs. Choisissez celle à utiliser dans les{' '}
          <Link to="/parametres">paramètres</Link>.
        </p>
        <ul className={styles.grille}>
          {SKINS.filter((s) => s.prix > 0).map((s) => (
            <li key={s.id} className={styles.article}>
              <div className={styles.visuel}>
                <Pack skin={s.id} />
              </div>
              <h3>{s.nom}</h3>
              <p className={styles.description}>{s.description}</p>
              {bouton(s, possedes.has(s.id))}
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
          skin={skin}
          onFermer={() => setOuverture(null)}
        />
      )}
    </>
  );
}
