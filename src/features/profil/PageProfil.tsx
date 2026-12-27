import { useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { Confirmation } from '@/shared/Confirmation';
import { FICHIER_MODIFIE, lireFichier, type ContenuFichier } from '@/shared/signature/fichier';
import { nombre, pluriel, PRENOM_MAX } from '@/shared/format';
import { telecharger } from '@/shared/telecharger';
import { useAncre } from '@/shared/useAncre';
import { carteParId, compterAlbum, estCarteSpeciale, CARTES_CONTINENT, CARTES_OBJET, PAYS, RARETES, rareteDe, TOTAL_CARTES } from '@/entities/pays';
import {
  copiesIllisibles,
  effacerDonnees,
  modifierProfil,
  obtenirDonnees,
  remplacerDonnees,
  supprimerCopiesIllisibles,
} from '@/entities/joueur/store';
import { cartesObtenues, soldePieces } from '@/entities/joueur/collection';
import { Icone } from '@/shared/Icone';
import { Piece } from '@/shared/Piece';
import { demanderExport, demanderVerification, ErreurJeu } from '@/entities/joueur/api';
import { preparerNouveauJoueur } from '@/entities/joueur/nouveauJoueur';
import { recompensesRoute } from '@/entities/joueur/route';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { ETOILES_MAX, NIVEAUX_CAMPAGNE, progressionCampagne, totalEtoiles, tropheesJoueur } from '@/entities/marche';
import { Apparence } from './Apparence';
import styles from './PageProfil.module.css';

const TAILLE_MAX_FICHIER = 5 * 1024 * 1024;

type Message = { type: 'info' | 'erreur'; texte: string } | null;

function messageExport(e: unknown): string {
  if (!(e instanceof ErreurJeu)) return 'L’export a échoué.';
  switch (e.code) {
    case 'reseau':
      return 'Connexion impossible : l’export demande le serveur, qui signe le fichier.';
    default:
      return `Export refusé : ${e.message}`;
  }
}

export function PageProfil() {
  const joueur = useJoueur();
  useAncre();
  const recompenses = recompensesRoute(joueur);
  const { profil, ouvertures, recyclages, ameliorations, victoires, defaites, niveaux } = joueur;
  const idPrenom = useId();
  const champFichier = useRef<HTMLInputElement>(null);
  const boutonImporter = useRef<HTMLButtonElement>(null);
  const copies = copiesIllisibles();
  const [message, setMessage] = useState<Message>(null);
  const [occupe, setOccupe] = useState(false);
  const [aImporter, setAImporter] = useState<ContenuFichier | null>(null);
  const [aEffacer, setAEffacer] = useState(false);
  const [aSupprimer, setASupprimer] = useState(false);

  const stats = useMemo(() => {
    const cartes = cartesObtenues(ouvertures, recyclages, ameliorations);
    const possedes = new Set(cartes.map((c) => c.paysId));
    const compter = (id: string, nom: string, cartes: readonly { id: string }[]) => ({
      id,
      nom,
      total: cartes.length,
      obtenus: cartes.filter((c) => possedes.has(c.id)).length,
    });
    const parRarete = [
      ...RARETES.map((r) => compter(r.id, r.nom, PAYS.filter((p) => rareteDe(p.pouvoir, p.defense) === r.id))),
      compter('continent', 'Continent', CARTES_CONTINENT),
      compter('objet', 'Objet', CARTES_OBJET),
    ];
    return {
      cartes: cartes.length,
      differentes: compterAlbum(possedes),
      packs: ouvertures.filter((o) => !o.cartes.some(estCarteSpeciale)).length,
      pieces: soldePieces(joueur),
      victoires: victoires.length,
      defaites: defaites.length,
      niveaux: progressionCampagne(niveaux).finis.size,
      etoiles: totalEtoiles(niveaux),
      trophees: tropheesJoueur(victoires, defaites),
      recyclees: recyclages.length,
      parRarete,
    };
  }, [joueur, ouvertures, recyclages, ameliorations, victoires, defaites, niveaux]);

  async function exporter() {
    setOccupe(true);
    setMessage(null);
    try {
      if (!obtenirDonnees().packs) await preparerNouveauJoueur();
      if (!obtenirDonnees().packs) throw new Error('Réserve absente');
      const { fichier } = await demanderExport();
      const jour = new Date().toISOString().slice(0, 10);
      telecharger(fichier, `collect-the-country-${jour}.json`);
      setMessage({ type: 'info', texte: 'Fichier exporté et signé.' });
    } catch (e) {
      setMessage({ type: 'erreur', texte: messageExport(e) });
    } finally {
      setOccupe(false);
    }
  }

  /** Rend le focus au bouton « Importer » (après le rendu : il est désactivé pendant l'échange). */
  function rendreFocus() {
    window.setTimeout(() => boutonImporter.current?.focus());
  }

  async function lireImport(fichier: File) {
    setMessage(null);
    if (fichier.size > TAILLE_MAX_FICHIER) {
      setMessage({ type: 'erreur', texte: 'Fichier trop volumineux.' });
      rendreFocus();
      return;
    }
    setOccupe(true);
    let aConfirmer = false;
    try {
      const lecture = await lireFichier(await fichier.text());
      if (!lecture.ok) {
        setMessage({ type: 'erreur', texte: lecture.raison });
        return;
      }
      const { valide } = await demanderVerification(lecture.empreinte, lecture.signature);
      const cartesConnues =
        lecture.contenu.ouvertures.every((o) => o.cartes.every((c) => carteParId(c))) &&
        (lecture.contenu.recyclages ?? []).every((r) => carteParId(r.pays));
      if (!valide || !cartesConnues) {
        setMessage({ type: 'erreur', texte: FICHIER_MODIFIE });
        return;
      }
      setAImporter(lecture.contenu);
      aConfirmer = true;
    } catch (e) {
      setMessage({
        type: 'erreur',
        texte:
          e instanceof ErreurJeu && e.code === 'reseau'
            ? 'Connexion impossible : la vérification du fichier demande le serveur.'
            : 'L’import a échoué.',
      });
    } finally {
      setOccupe(false);
      if (champFichier.current) champFichier.current.value = '';
      if (!aConfirmer) rendreFocus();
    }
  }

  function confirmerImport() {
    if (!aImporter) return;
    // Tout ou rien : les données actuelles sont remplacées d'un bloc.
    remplacerDonnees(aImporter);
    const cartes = aImporter.ouvertures.reduce((n, o) => n + o.cartes.length, 0) - aImporter.recyclages.length - aImporter.ameliorations.reduce((n, a) => n + a.cartes.length, 0);
    setAImporter(null);
    setMessage({ type: 'info', texte: `Données importées : ${pluriel(cartes, 'carte')}.${aImporter.preferences ? ' Decks, objets et décorations restaurés.' : ''}` });
    rendreFocus();
  }

  return (
    <>
      <h1 className={page.titre}>Profil</h1>
      <nav className={styles.sommaire} aria-label="Dans cette page">
        <Link to="#statistiques">Statistiques</Link>
        <Link to="#apparence">Apparence et sons</Link>
        <Link to="#donnees">Données</Link>
      </nav>

      {recompenses > 0 && (
        <Link to="/#route" className={styles.recompenses}>
          <Icone nom="trophee" taille="1.8rem" />
          <span>
            <strong>{pluriel(recompenses, 'récompense')} à récupérer</strong>
            <small>Sur la route des trophées</small>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      <section className={page.encart} aria-labelledby="titre-identite">
        <h2 id="titre-identite">Vous</h2>
        <label htmlFor={idPrenom} className={styles.libelle}>
          Prénom
        </label>
        <input
          id={idPrenom}
          className={styles.champ}
          type="text"
          autoComplete="given-name"
          maxLength={PRENOM_MAX}
          value={profil.prenom}
          onChange={(e) => modifierProfil({ prenom: e.target.value })}
          aria-describedby={`${idPrenom}-aide`}
        />
        <p id={`${idPrenom}-aide`} className={styles.note}>
          {profil.prenom.length} / {PRENOM_MAX} caractères
          {profil.prenom.length >= PRENOM_MAX && ' : c’est le maximum.'}
        </p>
      </section>

      <section id="statistiques" className={`${page.encart} ${page.ancre}`} aria-labelledby="titre-stats">
        <h2 id="titre-stats">Statistiques</h2>
        <dl className={styles.stats}>
          <div>
            <dt>Cartes de l’album</dt>
            <dd>
              {nombre(stats.differentes)} / {nombre(TOTAL_CARTES)}
            </dd>
          </div>
          <div>
            <dt>Cartes, doublons compris</dt>
            <dd>{nombre(stats.cartes)}</dd>
          </div>
          <div>
            <dt>Pièces</dt>
            <dd>
              {nombre(stats.pieces)} <Piece />
            </dd>
          </div>
          <div>
            <dt>Doublons recyclés</dt>
            <dd>{nombre(stats.recyclees)}</dd>
          </div>
          <div>
            <dt>Trophées</dt>
            <dd><Icone nom="trophee" /> {nombre(stats.trophees)}</dd>
          </div>
          <div>
            <dt>Victoires contre le bot</dt>
            <dd>{nombre(stats.victoires)}</dd>
          </div>
          <div>
            <dt>Défaites contre le bot</dt>
            <dd>{nombre(stats.defaites)}</dd>
          </div>
          <div>
            <dt>Campagne</dt>
            <dd>
              {nombre(stats.niveaux)} / {NIVEAUX_CAMPAGNE} niveaux
            </dd>
          </div>
          <div>
            <dt>Étoiles de campagne</dt>
            <dd>
              <Icone nom="etoile" /> {nombre(stats.etoiles)} / {NIVEAUX_CAMPAGNE * ETOILES_MAX}
            </dd>
          </div>
          <div>
            <dt>Packs ouverts</dt>
            <dd>{nombre(stats.packs)}</dd>
          </div>
        </dl>
        <h3 className={styles.sousTitre}>Par type de carte</h3>
        <ul className={styles.raretes}>
          {stats.parRarete.map((r) => (
            <li key={r.id} data-rarete={r.id}>
              <span>{r.nom}</span>
              <span>
                {r.obtenus} / {r.total}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <Apparence />

      <section id="donnees" className={`${page.encart} ${page.ancre}`} aria-labelledby="titre-donnees">
        <h2 id="titre-donnees">Données</h2>
        <p className={styles.note}>
          Vos cartes restent dans ce navigateur. Pour les garder ou changer d’appareil, exportez un fichier signé
          puis importez-le ailleurs : cartes, historique, decks et réglages. L’import remplace toutes les données actuelles. Un fichier modifié est refusé.
        </p>
        <div className={styles.boutons}>
          <button type="button" className={styles.principal} onClick={() => void exporter()} disabled={occupe}>
            Exporter
          </button>
          <button
            ref={boutonImporter}
            type="button"
            className={styles.secondaire}
            onClick={() => champFichier.current?.click()}
            disabled={occupe}
          >
            Importer
          </button>
          <input
            ref={champFichier}
            type="file"
            accept="application/json,.json"
            className="visuellement-cache"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void lireImport(f);
            }}
          />
          <button type="button" className={styles.danger} onClick={() => setAEffacer(true)} disabled={occupe}>
            Effacer les données
          </button>
        </div>
        {occupe && (
          <p className={styles.note} role="status">
            Échange avec le serveur…
          </p>
        )}
        {message && (
          <p className={message.type === 'erreur' ? styles.erreur : styles.info} role={message.type === 'erreur' ? 'alert' : 'status'}>
            {message.texte}
          </p>
        )}
      </section>

      {copies.length > 0 && (
        <section className={page.encart} aria-labelledby="titre-illisible">
          <h2 id="titre-illisible">Sauvegarde illisible gardée</h2>
          <p className={styles.note}>
            Une ancienne sauvegarde de ce navigateur n’a pas pu être lue en entier. Sa copie est intacte.
          </p>
          <div className={styles.boutons}>
            <button
              type="button"
              className={styles.secondaire}
              onClick={() => telecharger(copies.at(-1)!.texte, 'collect-the-country-sauvegarde-illisible.txt', 'text/plain')}
            >
              Télécharger la copie
            </button>
            <button type="button" className={styles.danger} onClick={() => setASupprimer(true)}>
              Supprimer la copie
            </button>
          </div>
        </section>
      )}

      {aImporter && (
        <Confirmation
          titre="Importer ce fichier ?"
          libelleConfirmer="Remplacer mes données"
          onConfirmer={confirmerImport}
          onAnnuler={() => {
            setAImporter(null);
            rendreFocus();
          }}
        >
          <p>
            Fichier exporté le{' '}
            {new Date(aImporter.exporteLe).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })},{' '}
            {pluriel(aImporter.ouvertures.length, 'pack ouvert', 'packs ouverts')}.
          </p>
          <p>Toutes les données actuelles de ce navigateur seront remplacées.</p>
          {!aImporter.preferences && (
            <p>
              Ancien export : il ne contient ni les decks, ni les objets choisis, ni les décorations. Ceux de ce navigateur
              seront gardés quand les cartes et les achats du fichier le permettent.
            </p>
          )}
        </Confirmation>
      )}

      {aSupprimer && (
        <Confirmation
          titre="Supprimer la copie ?"
          libelleConfirmer="Supprimer"
          danger
          onConfirmer={() => {
            supprimerCopiesIllisibles();
            setASupprimer(false);
          }}
          onAnnuler={() => setASupprimer(false)}
        >
          <p>L’ancienne sauvegarde illisible sera effacée définitivement. Vos données actuelles ne changent pas.</p>
        </Confirmation>
      )}

      {aEffacer && (
        <Confirmation
          titre="Effacer toutes les données ?"
          libelleConfirmer="Tout effacer"
          danger
          onConfirmer={() => {
            effacerDonnees();
            setAEffacer(false);
            setMessage({ type: 'info', texte: 'Données effacées. Une nouvelle partie commence avec 5 packs.' });
          }}
          onAnnuler={() => setAEffacer(false)}
        >
          <p>Vos cartes, votre historique, vos decks et votre prénom seront supprimés de ce navigateur.</p>
          <p>Sans fichier exporté, ils ne pourront pas être récupérés.</p>
        </Confirmation>
      )}
    </>
  );
}
