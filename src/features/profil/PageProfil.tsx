import { useId, useMemo, useRef, useState } from 'react';
import page from '@/shared/Page.module.css';
import { Confirmation } from '@/shared/Confirmation';
import { lireFichier, type ContenuFichier } from '@/shared/signature/fichier';
import { nombre, pluriel } from '@/shared/format';
import { carteParId, PAYS, RARETES, rareteDe } from '@/entities/pays';
import {
  effacerDonnees,
  modifierProfil,
  obtenirDonnees,
  remplacerDonnees,
} from '@/entities/joueur/store';
import { cartesObtenues, soldePieces } from '@/entities/joueur/collection';
import { Piece } from '@/shared/Piece';
import { demanderExport, demanderVerification, ErreurJeu } from '@/entities/joueur/api';
import { preparerNouveauJoueur } from '@/entities/joueur/nouveauJoueur';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { NIVEAUX_CAMPAGNE, progressionCampagne, tropheesJoueur } from '@/entities/marche';
import styles from './PageProfil.module.css';

const TAILLE_MAX_FICHIER = 5 * 1024 * 1024;

type Message = { type: 'info' | 'erreur'; texte: string } | null;

function messageExport(e: unknown): string {
  if (!(e instanceof ErreurJeu)) return 'L’export a échoué.';
  switch (e.code) {
    case 'reseau':
      return 'Connexion impossible : l’export demande le serveur, qui signe le fichier.';
    case 'rythme':
      return 'Export refusé : l’historique de vos packs dépasse le rythme du jeu (1 pack toutes les 10 minutes, 5 en réserve).';
    case 'signature':
      return 'Export refusé : vos données ont été modifiées.';
    case 'recyclage':
    case 'achat':
    case 'recompense':
    case 'victoire':
    case 'niveau':
    case 'defaite':
    case 'historique':
      return `Export refusé : ${e.message}`;
    default:
      return `Export refusé : ${e.message}`;
  }
}

function telecharger(texte: string, nom: string) {
  const url = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nom;
  document.body.append(lien);
  lien.click();
  lien.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function PageProfil() {
  const { profil, ouvertures, recyclages, achats, recompenses, victoires, defaites, niveaux } = useJoueur();
  const idPrenom = useId();
  const champFichier = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<Message>(null);
  const [occupe, setOccupe] = useState(false);
  const [aImporter, setAImporter] = useState<ContenuFichier | null>(null);
  const [aEffacer, setAEffacer] = useState(false);

  const stats = useMemo(() => {
    const cartes = cartesObtenues(ouvertures, recyclages);
    const possedes = new Set(cartes.map((c) => c.paysId));
    const parRarete = RARETES.map((r) => {
      const pays = PAYS.filter((p) => rareteDe(p.pouvoir, p.defense) === r.id);
      return { ...r, total: pays.length, obtenus: pays.filter((p) => possedes.has(p.id)).length };
    });
    return {
      cartes: cartes.length,
      pays: PAYS.filter((p) => possedes.has(p.id)).length,
      doublons: cartes.filter((c) => c.doublon).length,
      packs: ouvertures.length,
      premiere: cartes[0]?.date ?? null,
      pieces: soldePieces(recyclages, achats, recompenses, victoires, niveaux),
      recompenses: recompenses.length,
      victoires: victoires.length,
      defaites: defaites.length,
      niveaux: progressionCampagne(niveaux).finis.size,
      trophees: tropheesJoueur(victoires, defaites),
      achats: achats.length,
      recyclees: recyclages.length,
      parRarete,
    };
  }, [ouvertures, recyclages, achats, recompenses, victoires, defaites, niveaux]);

  async function exporter() {
    setOccupe(true);
    setMessage(null);
    try {
      if (!obtenirDonnees().packs) await preparerNouveauJoueur();
      const d = obtenirDonnees();
      if (!d.packs) throw new Error('Réserve absente');
      const { fichier } = await demanderExport({
        profil: d.profil,
        packs: d.packs,
        ouvertures: d.ouvertures,
        recyclages: d.recyclages,
        achats: d.achats,
        recompenses: d.recompenses,
        victoires: d.victoires,
        defaites: d.defaites,
        niveaux: d.niveaux,
      });
      const jour = new Date().toISOString().slice(0, 10);
      telecharger(fichier, `collect-the-country-${jour}.json`);
      setMessage({ type: 'info', texte: 'Fichier exporté et signé.' });
    } catch (e) {
      setMessage({ type: 'erreur', texte: messageExport(e) });
    } finally {
      setOccupe(false);
    }
  }

  async function lireImport(fichier: File) {
    setMessage(null);
    if (fichier.size > TAILLE_MAX_FICHIER) {
      setMessage({ type: 'erreur', texte: 'Fichier trop volumineux.' });
      return;
    }
    setOccupe(true);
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
        setMessage({ type: 'erreur', texte: 'Fichier corrompu.' });
        return;
      }
      setAImporter(lecture.contenu);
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
    }
  }

  function confirmerImport() {
    if (!aImporter) return;
    // Tout ou rien : les données actuelles sont remplacées d'un bloc.
    remplacerDonnees({
      profil: aImporter.profil,
      packs: aImporter.packs,
      ouvertures: aImporter.ouvertures,
      recyclages: aImporter.recyclages ?? [],
      achats: aImporter.achats ?? [],
      recompenses: aImporter.recompenses ?? [],
      victoires: aImporter.victoires ?? [],
      defaites: aImporter.defaites ?? [],
      niveaux: aImporter.niveaux ?? [],
    });
    const cartes =
      aImporter.ouvertures.reduce((n, o) => n + o.cartes.length, 0) - (aImporter.recyclages?.length ?? 0);
    setAImporter(null);
    setMessage({ type: 'info', texte: `Données importées : ${pluriel(cartes, 'carte')}.` });
  }

  return (
    <>
      <h1 className={page.titre}>Profil</h1>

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
          maxLength={40}
          value={profil.prenom}
          onChange={(e) => modifierProfil({ prenom: e.target.value })}
        />
      </section>


      <section className={page.encart} aria-labelledby="titre-stats">
        <h2 id="titre-stats">Statistiques</h2>
        <dl className={styles.stats}>
          <div>
            <dt>Pays obtenus</dt>
            <dd>
              {nombre(stats.pays)} / {nombre(PAYS.length)}
            </dd>
          </div>
          <div>
            <dt>Cartes</dt>
            <dd>{nombre(stats.cartes)}</dd>
          </div>
          <div>
            <dt>Doublons</dt>
            <dd>{nombre(stats.doublons)}</dd>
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
            <dt>Récompenses du jour</dt>
            <dd>{nombre(stats.recompenses)}</dd>
          </div>
          <div>
            <dt>Trophées</dt>
            <dd>🏆 {nombre(stats.trophees)}</dd>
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
            <dt>Achats au Marché</dt>
            <dd>{nombre(stats.achats)}</dd>
          </div>
          <div>
            <dt>Packs ouverts</dt>
            <dd>{nombre(stats.packs)}</dd>
          </div>
          {stats.premiere && (
            <div>
              <dt>Premier pack</dt>
              <dd>{new Date(stats.premiere).toLocaleDateString('fr-FR', { dateStyle: 'long' })}</dd>
            </div>
          )}
        </dl>
        <h3 className={styles.sousTitre}>Par rareté</h3>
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

      <section className={page.encart} aria-labelledby="titre-donnees">
        <h2 id="titre-donnees">Données</h2>
        <p className={styles.note}>
          Vos cartes restent dans ce navigateur. Pour les garder ou changer d’appareil, exportez un fichier signé
          puis importez-le ailleurs : l’import remplace toutes les données actuelles. Un fichier modifié est refusé.
        </p>
        <div className={styles.boutons}>
          <button type="button" className={styles.principal} onClick={() => void exporter()} disabled={occupe}>
            Exporter
          </button>
          <button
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

      {aImporter && (
        <Confirmation
          titre="Importer ce fichier ?"
          libelleConfirmer="Remplacer mes données"
          onConfirmer={confirmerImport}
          onAnnuler={() => setAImporter(null)}
        >
          <p>
            Fichier exporté le{' '}
            {new Date(aImporter.exporteLe).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })},{' '}
            {pluriel(aImporter.ouvertures.length, 'pack ouvert', 'packs ouverts')}.
          </p>
          <p>Toutes les données actuelles de ce navigateur seront remplacées.</p>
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
          <p>Vos cartes, votre historique et votre prénom seront supprimés de ce navigateur.</p>
          <p>Sans fichier exporté, ils ne pourront pas être récupérés.</p>
        </Confirmation>
      )}
    </>
  );
}
