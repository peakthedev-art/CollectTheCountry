/**
 * Mise à jour du site : l'onglet compare sa version à celle en ligne, puis se recharge tout seul au bon moment
 * (voir app/useMiseAJour), jamais pendant un combat, une ouverture de pack ou un échange avec le serveur.
 */
import { VERSION } from '@/shared/version';

let enLigne: string | null = null;
const ecouteurs = new Set<() => void>();

/** Note la version annoncée par le serveur ; vrai si cet onglet est resté sur une autre version. */
export function noterVersionServeur(version: unknown): boolean {
  if (typeof version === 'string' && version !== (enLigne ?? VERSION)) {
    enLigne = version;
    for (const e of ecouteurs) e();
  }
  return versionAttendue() !== null;
}

/** Version à charger ; null si cet onglet est à jour. */
export const versionAttendue = (): string | null => (enLigne !== null && enLigne !== VERSION ? enLigne : null);

export function abonnerVersion(ecouteur: () => void): () => void {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
}

/** Lit la version en ligne (version.json, écrit à chaque mise en ligne ; absent en développement). */
export async function verifierVersion(): Promise<void> {
  try {
    const reponse = await fetch('/version.json', { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (reponse.ok) noterVersionServeur(((await reponse.json()) as { version?: unknown }).version);
  } catch {
    // Hors ligne ou fichier absent : on réessaiera.
  }
}

/** Ce qui interdit de recharger : combat affiché, livre ouvert, demande au serveur en cours. */
let retenues = 0;

/** Empêche le rechargement jusqu'à l'appel de la fonction renvoyée. */
export function retenirPage(): () => void {
  retenues += 1;
  let rendue = false;
  return () => {
    if (rendue) return;
    rendue = true;
    retenues -= 1;
  };
}

export const pageRetenue = (): boolean => retenues > 0;
