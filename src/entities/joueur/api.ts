/**
 * Appels à la fonction serveur /api/jeu. Le serveur, sans mémoire, relit à chaque demande
 * l'historique signé du joueur : ces fonctions l'envoient d'elles-mêmes depuis le store.
 */
import type { RareteMutation } from '@/entities/pays';
import type {
  AchatSigne,
  DefaiteSignee,
  Historique,
  JetonNiveau as Niveau,
  JetonPartie as Partie,
  NiveauSigne,
  OuvertureSignee,
  RecompenseSignee,
  RecyclageSigne,
  Signe,
  SuccesSigne,
  VictoireSignee,
} from '@/shared/evenements';
import type { EtatPacksSigne } from '@/shared/packs';
import { jointDev, retenirCodeDev } from './dev';
import { noterHeureServeur } from './horloge';
import { curiosites, obtenirDonnees } from './store';

export type JetonPartie = Signe<Partie>;
export type JetonNiveau = Signe<Niveau>;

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

/** Message à afficher pour un échec d'appel au serveur. */
export function messageErreur(e: unknown, horsLigne = 'Connexion impossible : réessayez dans un instant.'): string {
  if (e instanceof ErreurJeu) return e.code === 'reseau' ? horsLigne : e.message;
  return 'Une erreur inattendue est survenue.';
}

/** Pack tiré par le serveur ; la mutation sert seulement à l'animation d'ouverture. */
type PackOuvert<O = OuvertureSignee | null> = { ouverture: O; mutation: RareteMutation | null };

async function appeler<T>(demande: Record<string, unknown>): Promise<T> {
  // Panneau Dev : code et probabilités changées, joints à toutes les demandes (rien pour un joueur normal).
  const dev = jointDev(demande.dev);
  const corps = dev ? { ...demande, dev } : demande;
  let reponse: Response;
  try {
    reponse = await fetch('/api/jeu', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(corps),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ErreurJeu('Connexion impossible : cette action demande le serveur.', 'reseau');
  }
  let donnees: Record<string, unknown>;
  try {
    donnees = (await reponse.json()) as Record<string, unknown>;
  } catch {
    throw new ErreurJeu('Réponse illisible du serveur.', 'reseau');
  }
  if (typeof donnees.heure === 'string') noterHeureServeur(donnees.heure);
  if (!reponse.ok) {
    // Code Dev périmé (changé ou retiré sur le serveur) : oublié, pour que le jeu normal continue.
    if (reponse.status === 403 && donnees.code === 'dev') retenirCodeDev(null);
    throw new ErreurJeu(String(donnees.erreur ?? 'Erreur du serveur.'), String(donnees.code ?? 'serveur'), donnees);
  }
  return donnees as T;
}

/** L'historique signé du joueur, que le serveur relit pour décider. */
function historique(): Historique {
  const { recyclages, achats, recompenses, victoires, defaites, niveaux, succes } = obtenirDonnees();
  return { recyclages, achats, recompenses, victoires, defaites, niveaux, succes };
}

export function demanderNouveauJoueur(): Promise<{ packs: EtatPacksSigne }> {
  return appeler({ action: 'nouveau' });
}

export function demanderOuverture(packs: EtatPacksSigne): Promise<PackOuvert<OuvertureSignee> & { packs: EtatPacksSigne }> {
  return appeler({ action: 'ouvrir', packs });
}

/** Le serveur rejoue tout l'historique avant de signer le fichier. */
export function demanderExport(): Promise<{ fichier: string }> {
  const { profil, packs, ouvertures } = obtenirDonnees();
  return appeler({ action: 'exporter', profil, packs, ouvertures, ...historique() });
}

/** Débloque un badge : le serveur recalcule l'objectif depuis toutes les ouvertures et l'historique. */
export function demanderSucces(categorie: string, palier: number): Promise<PackOuvert & { succes: SuccesSigne }> {
  const { ouvertures } = obtenirDonnees();
  return appeler({ action: 'succes', categorie, palier, curiosites: curiosites(), ouvertures, ...historique() });
}

/** Le navigateur n'envoie que l'empreinte SHA-256 du fichier et sa signature. */
export function demanderVerification(empreinte: string, signature: string): Promise<{ valide: boolean }> {
  return appeler({ action: 'verifier', empreinte, signature });
}

/** Un exemplaire, désigné par son ouverture signée et sa position. */
export type Exemplaire = { ouverture: OuvertureSignee; index: number };

/**
 * Revend des doublons d'un coup ; chaque `preuve` est un autre exemplaire du même pays,
 * qui reste dans la collection.
 */
export function demanderRecyclage(lot: { carte: Exemplaire; preuve: Exemplaire }[]): Promise<{ recyclages: RecyclageSigne[] }> {
  return appeler({ action: 'recycler', lot });
}

/** Achat au Marché : le serveur recalcule le solde depuis l'historique. */
export function demanderAchat(article: string): Promise<PackOuvert & { achat: AchatSigne }> {
  return appeler({ action: 'acheter', article, ...historique() });
}

/** Panneau Dev : le serveur accepte-t-il ce code ? (Sinon, ErreurJeu.) */
export function demanderAccesDev(code: string): Promise<unknown> {
  return appeler({ action: 'dev-acces', dev: { code } });
}

/** Panneau Dev : réserve remise à 5 packs. */
export function demanderPacksDev(): Promise<{ packs: EtatPacksSigne }> {
  return appeler({ action: 'dev-packs', dev: {} });
}

/** Récompense du jour (une par jour, minuit à Paris) ; `forcer` (panneau Dev) ignore cette limite. */
export function demanderRecompense(forcer = false): Promise<PackOuvert & { recompense: RecompenseSignee }> {
  return appeler({ action: 'recompense', ...historique(), ...(forcer ? { dev: { forcer: true } } : {}) });
}

/** Jeton signé de début de partie contre le bot (nécessaire pour gagner un pack). */
export function demanderPartie(): Promise<{ partie: JetonPartie }> {
  return appeler({ action: 'partie' });
}

/**
 * Super pack, pièces et trophées pour une partie gagnée : `survivantes` cartes encore en vie
 * (200 pièces et 2 trophées chacune), `battues` cartes adverses détruites (1 trophée chacune).
 */
export function demanderVictoire(
  partie: JetonPartie,
  resultat: { survivantes: number; battues: number },
): Promise<PackOuvert<OuvertureSignee> & { victoire: VictoireSignee }> {
  return appeler({ action: 'victoire', partie, ...resultat, ...historique() });
}

/**
 * Défaite signée : `perdues` cartes à soi détruites (−1 trophée chacune),
 * `adversesVivantes` cartes adverses encore en vie (−2 trophées chacune).
 */
export function demanderDefaite(
  partie: JetonPartie,
  resultat: { perdues: number; adversesVivantes: number },
): Promise<{ defaite: DefaiteSignee }> {
  return appeler({ action: 'defaite', partie, ...resultat, ...historique() });
}

/** Jeton signé de début d'un niveau de campagne (refusé si le précédent n'est pas réussi). */
export function demanderDebutNiveau(niveau: number): Promise<{ partie: JetonNiveau }> {
  return appeler({ action: 'niveau-debut', niveau, ...historique() });
}

/** Victoire à un niveau de campagne : récompense (la première fois) ou record d'étoiles. */
export function demanderNiveau(partie: JetonNiveau, etoiles: number): Promise<PackOuvert & { niveau: NiveauSigne }> {
  return appeler({ action: 'niveau', partie, etoiles, ...historique() });
}
