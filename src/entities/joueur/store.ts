/**
 * Données du joueur dans localStorage « pays-collection », exposées par un store observable
 * (à lire avec useSyncExternalStore). Lot 0 : profil seulement ; packs et ouvertures signés
 * arrivent au lot 2.
 */
export const CLE_STOCKAGE = 'pays-collection';

export type Theme = 'sombre' | 'clair';

export type Profil = { prenom: string; theme: Theme };

export type EtatPacksSigne = { reserve: number; depuis: string; sig: string };

export type OuvertureSignee = { id: string; date: string; cartes: string[]; sig: string };

export type DonneesJoueur = {
  profil: Profil;
  packs: EtatPacksSigne | null;
  ouvertures: OuvertureSignee[];
};

export const DONNEES_INITIALES: DonneesJoueur = {
  profil: { prenom: '', theme: 'sombre' },
  packs: null,
  ouvertures: [],
};

/** Lecture tolérante : une donnée illisible retombe sur les valeurs par défaut. */
export function lireDonnees(texte: string | null): DonneesJoueur {
  if (!texte) return DONNEES_INITIALES;
  try {
    const brut = JSON.parse(texte) as Partial<DonneesJoueur> | null;
    if (typeof brut !== 'object' || brut === null) return DONNEES_INITIALES;
    const profil = (brut.profil ?? {}) as Partial<Profil>;
    return {
      profil: {
        prenom: typeof profil.prenom === 'string' ? profil.prenom.slice(0, 40) : '',
        theme: profil.theme === 'clair' ? 'clair' : 'sombre',
      },
      packs: brut.packs ?? null,
      ouvertures: Array.isArray(brut.ouvertures) ? brut.ouvertures : [],
    };
  } catch {
    return DONNEES_INITIALES;
  }
}

type Ecouteur = () => void;
const ecouteurs = new Set<Ecouteur>();
let instantane: DonneesJoueur | null = null;

function stockage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function obtenirDonnees(): DonneesJoueur {
  instantane ??= lireDonnees(stockage()?.getItem(CLE_STOCKAGE) ?? null);
  return instantane;
}

function notifier(): void {
  for (const ecouteur of ecouteurs) ecouteur();
}

export function ecrireDonnees(donnees: DonneesJoueur): void {
  instantane = donnees;
  stockage()?.setItem(CLE_STOCKAGE, JSON.stringify(donnees));
  notifier();
}

export function modifierProfil(modif: Partial<Profil>): void {
  const actuelles = obtenirDonnees();
  ecrireDonnees({ ...actuelles, profil: { ...actuelles.profil, ...modif } });
}

export function abonner(ecouteur: Ecouteur): () => void {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
}

// Un autre onglet a modifié les données : on relit.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (evenement) => {
    if (evenement.key === CLE_STOCKAGE || evenement.key === null) {
      instantane = null;
      notifier();
    }
  });
}
