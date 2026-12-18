import type { EtatPacksSigne, OuvertureSignee } from '@/entities/joueur/store';
import { noterHeureServeur } from './horloge';

export class ErreurJeu extends Error {
  constructor(
    message: string,
    /** 'reseau' : serveur injoignable ; sinon le code renvoyé par le serveur. */
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

async function appeler<T>(corps: Record<string, unknown>): Promise<T> {
  let reponse: Response;
  try {
    reponse = await fetch('/api/jeu', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(corps),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ErreurJeu('Connexion impossible : ouvrir un pack demande le serveur.', 'reseau');
  }
  let donnees: Record<string, unknown>;
  try {
    donnees = (await reponse.json()) as Record<string, unknown>;
  } catch {
    throw new ErreurJeu('Réponse illisible du serveur.', 'reseau');
  }
  if (typeof donnees.heure === 'string') noterHeureServeur(donnees.heure);
  if (!reponse.ok) {
    throw new ErreurJeu(String(donnees.erreur ?? 'Erreur du serveur.'), String(donnees.code ?? 'serveur'), donnees);
  }
  return donnees as T;
}

export function demanderNouveauJoueur(): Promise<{ packs: EtatPacksSigne }> {
  return appeler({ action: 'nouveau' });
}

export function demanderOuverture(packs: EtatPacksSigne): Promise<{ ouverture: OuvertureSignee; packs: EtatPacksSigne }> {
  return appeler({ action: 'ouvrir', packs });
}
