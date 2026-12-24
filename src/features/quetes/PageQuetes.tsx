import { useState } from 'react';
import page from '@/shared/Page.module.css';
import { Coche } from '@/shared/Marques';
import { Icone } from '@/shared/Icone';
import { Piece } from '@/shared/Piece';
import { duree, nombre } from '@/shared/format';
import { sonPieces } from '@/shared/sons';
import { useEnLigne } from '@/shared/useEnLigne';
import type { RareteMutation } from '@/entities/pays';
import {
  articleParId,
  avantMinuit,
  cartesTirees,
  DIFFICULTES,
  nomGainQuete,
  OuverturePack,
  QUETES_PAR_JOUR,
  SKIN_DEFAUT,
  type ArticlePack,
  type CarteTiree,
  type Quete,
} from '@/entities/marche';
import { demanderQuete, messageErreur } from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { useQuetes, type EtatQuete } from '@/entities/joueur/quetes';
import { enregistrer, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { useMaintenant } from '@/entities/joueur/useMaintenant';
import styles from './PageQuetes.module.css';

type Ouverture = { article: ArticlePack; cartes: CarteTiree[]; mutation: RareteMutation | null };

/** Quêtes du jour : trois défis (facile, moyen, difficile), renouvelés à minuit ; le serveur vérifie et signe chaque gain. */
export function PageQuetes() {
  const { skinPack } = useJoueur();
  const quetes = useQuetes();
  const enLigne = useEnLigne();
  const [enCours, setEnCours] = useState<string | null>(null);
  const [message, setMessage] = useState<{ quete: string; type: 'erreur' | 'gain'; texte: string } | null>(null);
  const [ouverture, setOuverture] = useState<Ouverture | null>(null);

  async function recuperer(quete: Quete) {
    if (enCours) return;
    setMessage(null);
    setEnCours(quete.id);
    const avant = paysPossedes(obtenirDonnees().ouvertures);
    try {
      const r = await demanderQuete(quete.id);
      enregistrer('quetes', r.quete, r.ouverture);
      const article = quete.gain.pack ? articleParId(quete.gain.pack) : undefined;
      if (r.ouverture && article?.type === 'pack') {
        setOuverture({ article, cartes: cartesTirees(r.ouverture, avant), mutation: r.mutation });
      } else if (obtenirDonnees().sons) sonPieces();
      setMessage({ quete: quete.id, type: 'gain', texte: `Quête réussie : ${nomGainQuete(quete)} !` });
    } catch (e) {
      setMessage({ quete: quete.id, type: 'erreur', texte: messageErreur(e, 'Connexion impossible : récupérer une récompense demande le serveur.') });
    } finally {
      setEnCours(null);
    }
  }

  return (
    <>
      <h1 className={page.titre}>Quêtes du jour</h1>
      <p className={page.intro}>
        {QUETES_PAR_JOUR} nouvelles quêtes chaque jour à minuit, heure de Paris. Seul compte ce que vous faites dans la
        journée, et une récompense non récupérée avant minuit est perdue.
      </p>
      <Rebours />

      <ul className={styles.quetes}>
        {quetes.map((q) => (
          <LigneQuete
            key={q.quete.id}
            {...q}
            enCours={enCours === q.quete.id}
            bloque={enCours !== null || !enLigne}
            message={message?.quete === q.quete.id ? message : null}
            onRecuperer={() => void recuperer(q.quete)}
          />
        ))}
      </ul>
      <p className={styles.note}>
        Les combats comptés sont ceux contre le bot ; la campagne et l’entraînement n’en font pas partie.
        {!enLigne && ' Hors ligne : récupérer une récompense demande une connexion.'}
      </p>

      {ouverture && (
        <OuverturePack
          cartes={ouverture.cartes}
          mutation={ouverture.mutation}
          nombreCartes={ouverture.article.cartes}
          rarete={ouverture.article.rarete}
          continent={ouverture.article.continent === true}
          skin={skinPack ?? SKIN_DEFAUT}
          onFermer={() => setOuverture(null)}
        />
      )}
    </>
  );
}

/** À part : lui seul se redessine chaque seconde. */
function Rebours() {
  return (
    <p className={styles.rebours}>
      Prochaines quêtes dans <strong>{duree(avantMinuit(useMaintenant()))}</strong>
    </p>
  );
}

function LigneQuete({
  quete,
  valeur,
  etat,
  enCours,
  bloque,
  message,
  onRecuperer,
}: EtatQuete & {
  enCours: boolean;
  bloque: boolean;
  message: { type: 'erreur' | 'gain'; texte: string } | null;
  onRecuperer: () => void;
}) {
  const fait = Math.min(valeur, quete.seuil);
  return (
    <li className={styles.quete} data-etat={etat} data-difficulte={quete.difficulte}>
      <span className={styles.icone} aria-hidden="true">
        <Icone nom={quete.icone} taille="1em" />
      </span>
      <div className={styles.corps}>
        <span className={styles.difficulte}>{DIFFICULTES.find((d) => d.id === quete.difficulte)!.nom}</span>
        <h2>{quete.objectif}</h2>
        <div className={styles.avancee}>
          <div
            className={styles.barre}
            role="progressbar"
            aria-label={quete.objectif}
            aria-valuemin={0}
            aria-valuemax={quete.seuil}
            aria-valuenow={fait}
          >
            <span style={{ transform: `scaleX(${fait / quete.seuil})` }} />
          </div>
          <span className={styles.compte}>
            {nombre(fait)} / {nombre(quete.seuil)}
          </span>
        </div>
      </div>
      <div className={styles.gain}>
        <small>Récompense</small>
        <strong>
          {quete.gain.pack ? (
            nomGainQuete(quete)
          ) : (
            <>
              {nombre(quete.gain.pieces)} <Piece />
            </>
          )}
        </strong>
        {etat === 'prete' && (
          <button type="button" className={styles.recuperer} disabled={bloque} onClick={onRecuperer}>
            {enCours ? 'Récupération…' : 'Récupérer'}
          </button>
        )}
        {etat === 'recuperee' && (
          <span className={styles.recuperee}>
            <Coche /> Récupérée
          </span>
        )}
      </div>
      {message && (
        <p className={message.type === 'erreur' ? styles.erreur : styles.reussite} role={message.type === 'erreur' ? 'alert' : 'status'}>
          {message.texte}
        </p>
      )}
    </li>
  );
}
