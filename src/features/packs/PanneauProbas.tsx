import { useState } from 'react';
import { nomRarete, pourcentages, PROBABILITES_INITIALES, RARETES, RARETES_MUTATION, type Probabilites } from '@/entities/pays';
import { definirProbasDebug, reinitialiserProbasDebug, useProbasDebug } from './probasDebug';
import styles from './PanneauProbas.module.css';

const pct = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`;

/** Lit un nombre saisi (virgule acceptée) ; null s'il est invalide. */
function lireNombre(texte: string, max: number): number | null {
  const n = Number(texte.replace(',', '.').trim());
  return texte.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}

/** Débogage : toutes les probabilités du tirage, modifiables ; rechargement = valeurs initiales. */
export function PanneauProbas() {
  const probas = useProbasDebug();
  // Change à chaque réinitialisation pour remettre les champs à zéro.
  const [version, setVersion] = useState(0);
  const modifiees = probas !== PROBABILITES_INITIALES;

  function changer(maj: (p: Probabilites) => Probabilites) {
    definirProbasDebug(maj(probas));
  }

  const pMutations = pourcentages(probas.mutations);
  const pCartes = pourcentages(probas.cartes);
  const sommeNulle = (o: Record<string, number>) => Object.values(o).every((v) => v === 0);

  return (
    <details className={styles.panneau}>
      <summary>Debug : probabilités{modifiees ? ' (modifiées)' : ''}</summary>
      <div key={version} className={styles.contenu}>
        <p className={styles.aide}>
          Les valeurs sont des poids : seule leur proportion compte (le pourcentage obtenu est affiché). Recharger la
          page rend les valeurs initiales.
        </p>

        <fieldset>
          <legend>Mutation du pack</legend>
          <Champ
            libelle="Chance de mutation (%)"
            valeur={probas.mutation}
            max={100}
            resultat={pct(probas.mutation)}
            onValeur={(n) => changer((p) => ({ ...p, mutation: n }))}
          />
        </fieldset>

        <fieldset>
          <legend>Rareté d’un pack muté</legend>
          {RARETES_MUTATION.map((r) => (
            <Champ
              key={r}
              libelle={nomRarete(r)}
              valeur={probas.mutations[r]}
              resultat={pct(pMutations[r])}
              onValeur={(n) => changer((p) => ({ ...p, mutations: { ...p.mutations, [r]: n } }))}
            />
          ))}
          {sommeNulle(probas.mutations) && <p className={styles.alerte}>Tous les poids sont à 0 : refusé par le serveur.</p>}
        </fieldset>

        <fieldset>
          <legend>Rareté d’une carte (pack normal)</legend>
          {RARETES.map((r) => (
            <Champ
              key={r.id}
              libelle={r.nom}
              valeur={probas.cartes[r.id]}
              resultat={pct(pCartes[r.id])}
              onValeur={(n) => changer((p) => ({ ...p, cartes: { ...p.cartes, [r.id]: n } }))}
            />
          ))}
          {sommeNulle(probas.cartes) && <p className={styles.alerte}>Tous les poids sont à 0 : refusé par le serveur.</p>}
        </fieldset>

        <button
          type="button"
          className={styles.reinitialiser}
          onClick={() => {
            reinitialiserProbasDebug();
            setVersion((v) => v + 1);
          }}
        >
          Valeurs initiales
        </button>
      </div>
    </details>
  );
}

function Champ({
  libelle,
  valeur,
  max = 1_000_000,
  resultat,
  onValeur,
}: {
  libelle: string;
  valeur: number;
  max?: number;
  resultat: string;
  onValeur: (n: number) => void;
}) {
  const [texte, setTexte] = useState(String(valeur));
  const invalide = lireNombre(texte, max) === null;
  return (
    <label className={styles.champ}>
      <span>{libelle}</span>
      <input
        type="text"
        inputMode="decimal"
        value={texte}
        aria-invalid={invalide}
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
