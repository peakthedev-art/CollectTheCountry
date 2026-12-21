import { useState, type FormEvent } from 'react';
import { nomRarete, PROBABILITES, RARETES, RARETES_MUTATION, type Probabilites } from '@/entities/pays';
import { LOTS_RECOMPENSE, nomLot } from '@/entities/marche';
import { demanderAccesDev, demanderPacksDev, messageErreur } from '@/entities/joueur/api';
import { changerReglagesDev, retenirCodeDev, retablirReglagesDev, useReglagesDev } from '@/entities/joueur/dev';
import { definirPacks } from '@/entities/joueur/store';
import styles from './PanneauDev.module.css';

const COFFRE = Object.fromEntries(LOTS_RECOMPENSE.map((l) => [l.id, l.chance / 10]));
const POIDS_MAX = 10_000;

const pct = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`;
const somme = (o: Record<string, number>) => Object.values(o).reduce((s, v) => s + v, 0);
const part = (o: Record<string, number>, cle: string) => (somme(o) > 0 ? (o[cle]! / somme(o)) * 100 : 0);

/** Lit un nombre saisi (virgule acceptée) ; null s'il est invalide. */
function lireNombre(texte: string, max: number): number | null {
  const n = Number(texte.replace(',', '.').trim());
  return texte.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}

/**
 * Panneau de développement, sur toutes les pages : remet 5 packs et change les probabilités jusqu'au
 * rechargement. Libre avec `npm run dev` ; en ligne, il demande d'abord le code secret.
 */
export default function PanneauDev({ acces }: { acces: boolean }) {
  return acces ? <Outils /> : <Code />;
}

/** Saisie du code d'accès, vérifié par le serveur. */
function Code() {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  async function valider(e: FormEvent) {
    e.preventDefault();
    setEnCours(true);
    try {
      await demanderAccesDev(code);
      retenirCodeDev(code);
    } catch (erreur) {
      setMessage(messageErreur(erreur));
      setEnCours(false);
    }
  }

  return (
    <aside className={styles.dev} aria-label="Outils de développement">
      <form className={styles.panneau} onSubmit={(e) => void valider(e)}>
        <label className={styles.code}>
          Code Dev
          <input type="password" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <button type="submit" disabled={enCours || code === ''}>
          Ouvrir
        </button>
        {message && <p role="alert">{message}</p>}
      </form>
    </aside>
  );
}

function Outils() {
  const { probas, coffre, modifies } = useReglagesDev();
  const [ouvert, setOuvert] = useState(false);
  // Change à chaque retour aux valeurs normales, pour remettre les champs à jour.
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const lots = coffre ?? COFFRE;

  const changer = (maj: Partial<Probabilites>) => changerReglagesDev({ probas: { ...probas, ...maj } });

  async function remplir() {
    try {
      definirPacks((await demanderPacksDev()).packs);
      setMessage('Réserve remise à 5 packs.');
    } catch (e) {
      setMessage(messageErreur(e));
    }
  }

  return (
    <aside className={styles.dev} aria-label="Outils de développement">
      {ouvert && (
        <div className={styles.panneau}>
          <div className={styles.boutons}>
            <button type="button" onClick={() => void remplir()}>
              Remettre 5 packs
            </button>
            <button
              type="button"
              disabled={!modifies}
              onClick={() => {
                retablirReglagesDev();
                setVersion((v) => v + 1);
              }}
            >
              Probabilités normales
            </button>
            {!import.meta.env.DEV && (
              <button type="button" onClick={() => retenirCodeDev(null)}>
                Fermer l’accès
              </button>
            )}
          </div>
          {message && <p role="status">{message}</p>}
          <p>À gauche, la valeur ; à droite, la chance obtenue. Recharger la page remet tout comme avant.</p>

          <div key={version} className={styles.groupes}>
            <fieldset>
              <legend>Pack normal</legend>
              <Champ
                libelle="Mutation (%)"
                valeur={probas.mutation}
                max={100}
                resultat={pct(probas.mutation)}
                onValeur={(mutation) => changer({ mutation })}
              />
              <Champ
                libelle="Objet, par carte (%)"
                valeur={probas.objet}
                max={100}
                resultat={pct(probas.objet)}
                onValeur={(objet) => changer({ objet })}
              />
            </fieldset>

            <Groupe
              titre="Rareté d’une carte"
              poids={probas.cartes}
              lignes={RARETES.map((r) => ({ id: r.id, nom: r.nom }))}
              echelle={1 - probas.objet / 100}
              onPoids={(cartes) => changer({ cartes })}
            />
            <Groupe
              titre="Rareté d’un pack muté"
              poids={probas.mutations}
              lignes={RARETES_MUTATION.map((id) => ({ id, nom: nomRarete(id) }))}
              onPoids={(mutations) => changer({ mutations })}
            />
            <Groupe
              titre="Coffre du jour"
              poids={lots}
              lignes={LOTS_RECOMPENSE.map((l) => ({ id: l.id, nom: nomLot(l) }))}
              onPoids={(nouveaux) => changerReglagesDev({ coffre: nouveaux })}
            />
          </div>
        </div>
      )}
      <button type="button" className={styles.poignee} aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        Dev{probas !== PROBABILITES || coffre ? ' (modifié)' : ''}
      </button>
    </aside>
  );
}

/** Des poids : seule leur proportion compte. `echelle` : part des cartes concernées. */
function Groupe<K extends string>({
  titre,
  poids,
  lignes,
  echelle = 1,
  onPoids,
}: {
  titre: string;
  poids: Record<K, number>;
  lignes: readonly { id: K; nom: string }[];
  echelle?: number;
  onPoids: (p: Record<K, number>) => void;
}) {
  return (
    <fieldset>
      <legend>{titre}</legend>
      {lignes.map((l) => (
        <Champ
          key={l.id}
          libelle={l.nom}
          valeur={poids[l.id]}
          resultat={pct(part(poids, l.id) * echelle)}
          onValeur={(n) => onPoids({ ...poids, [l.id]: n })}
        />
      ))}
      {somme(poids) === 0 && <p className={styles.alerte}>Tout est à 0 : le serveur refusera le tirage.</p>}
    </fieldset>
  );
}

function Champ({
  libelle,
  valeur,
  max = POIDS_MAX,
  resultat,
  onValeur,
}: {
  libelle: string;
  valeur: number;
  max?: number;
  resultat: string;
  onValeur: (n: number) => void;
}) {
  const [texte, setTexte] = useState(String(valeur).replace('.', ','));
  return (
    <label className={styles.champ}>
      <span>{libelle}</span>
      <input
        type="text"
        inputMode="decimal"
        value={texte}
        aria-invalid={lireNombre(texte, max) === null}
        onChange={(e) => {
          setTexte(e.target.value);
          const n = lireNombre(e.target.value, max);
          if (n !== null) onValeur(n);
        }}
      />
      <output>{resultat}</output>
    </label>
  );
}
