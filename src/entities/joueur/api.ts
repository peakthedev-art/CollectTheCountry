/**
 * Appels à la fonction serveur /api/jeu. Le serveur, sans mémoire, relit à chaque demande
 * l'historique signé du joueur : ces fonctions l'envoient d'elles-mêmes depuis le store.
 */
import type { RareteMutation } from '@/entities/pays';
import type {
  AchatSigne,
  AmeliorationSignee,
  DefaiteSignee,
  Historique,
  JetonNiveau as Niveau,
  JetonPartie as Partie,
  NiveauSigne,
  OuvertureSignee,
  PalierSigne,
  QueteSignee,
  RecompenseSignee,
  RecyclageSigne,
  Signe,
  SuccesSigne,
  VictoireSignee,
} from '@/shared/evenements';
import type { EtatPacksSigne } from '@/shared/packs';
import { noterHeureServeur } from './horloge';
import { noterVersionServeur, retenirPage } from './miseAJour';
import { curiosites, definirPacks, obtenirDonnees, preferencesDe } from './store';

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

/** Une demande au serveur ; la page ne se recharge pas avant sa réponse, ni juste après (le temps de l'enregistrer). */
async function appeler<T>(demande: Record<string, unknown>): Promise<T> {
  const relacher = retenirPage();
  try {
    return await envoyer<T>(demande);
  } finally {
    setTimeout(relacher, 1000);
  }
}

async function envoyer<T>(demande: Record<string, unknown>): Promise<T> {
  let reponse: Response;
  try {
    reponse = await fetch('/api/jeu', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(demande),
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
  const depassee = noterVersionServeur(donnees.version);
  if (!reponse.ok) {
    // Onglet d'une ancienne version : ses règles et ses comptes ne sont plus ceux du serveur.
    const message = depassee ? 'Le jeu vient d’être mis à jour : la page va se recharger, réessayez ensuite.' : String(donnees.erreur ?? 'Erreur du serveur.');
    throw new ErreurJeu(message, String(donnees.code ?? 'serveur'), donnees);
  }
  return donnees as T;
}

/** L'historique signé du joueur, que le serveur relit pour décider. */
function historique(): Historique {
  const { recyclages, achats, recompenses, victoires, defaites, niveaux, succes, route, ameliorations, quetes } = obtenirDonnees();
  return { recyclages, achats, recompenses, victoires, defaites, niveaux, succes, route, ameliorations, quetes };
}

export function demanderNouveauJoueur(): Promise<{ packs: EtatPacksSigne }> {
  return appeler({ action: 'nouveau' });
}

/** Réserve signée du joueur, demandée s'il n'en a pas encore : ses tirages en dépendent. */
async function packsDuJoueur(): Promise<EtatPacksSigne> {
  const { packs } = obtenirDonnees();
  if (packs) return packs;
  const recus = (await demanderNouveauJoueur()).packs;
  if (!obtenirDonnees().packs) definirPacks(recus);
  return obtenirDonnees().packs ?? recus;
}

export function demanderOuverture(packs: EtatPacksSigne): Promise<PackOuvert<OuvertureSignee> & { packs: EtatPacksSigne }> {
  return appeler({ action: 'ouvrir', packs });
}

/** Le serveur signe les données du joueur telles quelles. */
export function demanderExport(): Promise<{ fichier: string }> {
  const { profil, packs, ouvertures, partieEnCours } = obtenirDonnees();
  return appeler({ action: 'exporter', profil, packs, ouvertures, ...historique(), preferences: preferencesDe(), partieEnCours });
}

/** Débloque un badge : le serveur recalcule l'objectif depuis toutes les ouvertures et l'historique. */
export async function demanderSucces(categorie: string, palier: number): Promise<PackOuvert & { succes: SuccesSigne }> {
  const packs = await packsDuJoueur();
  const { ouvertures } = obtenirDonnees();
  return appeler({ action: 'succes', categorie, palier, curiosites: curiosites(), packs, ouvertures, ...historique() });
}

/** Récupère un palier de la route des trophées : le serveur recalcule le record. */
export async function demanderPalier(seuil: number): Promise<PackOuvert & { palier: PalierSigne }> {
  return appeler({ action: 'route', seuil, packs: await packsDuJoueur(), ...historique() });
}

/** Une étoile de plus pour un objet ou une Ultime : le serveur choisit les doublons sacrifiés et vérifie le solde. */
export async function demanderAmelioration(objet: string): Promise<{ amelioration: AmeliorationSignee }> {
  const packs = await packsDuJoueur();
  return appeler({ action: 'ameliorer', objet, packs, ouvertures: obtenirDonnees().ouvertures, ...historique() });
}

/** Récompense d'une quête du jour : le serveur recompte ce qui a été fait aujourd'hui. */
export async function demanderQuete(quete: string): Promise<PackOuvert & { quete: QueteSignee }> {
  const packs = await packsDuJoueur();
  return appeler({ action: 'quete', quete, packs, ouvertures: obtenirDonnees().ouvertures, ...historique() });
}

/** Carte secrète : Nerd originel (le serveur vérifie les badges) ou Banque. */
export async function demanderSecrete(carte: 'S2' | 'S4'): Promise<{ ouverture: OuvertureSignee }> {
  return appeler({ action: 'secrete', carte, packs: await packsDuJoueur(), succes: obtenirDonnees().succes });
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
export async function demanderAchat(article: string): Promise<PackOuvert & { achat: AchatSigne }> {
  return appeler({ action: 'acheter', article, packs: await packsDuJoueur(), ...historique() });
}

/** Récompense du jour (une par jour, minuit à Paris). */
export async function demanderRecompense(): Promise<PackOuvert & { recompense: RecompenseSignee }> {
  return appeler({ action: 'recompense', packs: await packsDuJoueur(), ...historique() });
}

/** Jeton signé de début de partie contre le bot (nécessaire pour gagner un pack). */
export function demanderPartie(): Promise<{ partie: JetonPartie }> {
  return appeler({ action: 'partie' });
}

/** Ouverture signée de la carte Banque, à montrer au serveur quand elle a servi. */
const preuveBanque = (utilisee: boolean): OuvertureSignee | undefined =>
  utilisee ? obtenirDonnees().ouvertures.find((o) => o.cartes.includes('S4')) : undefined;

/**
 * Super pack, pièces et trophées pour une partie gagnée : `cartes` par deck, `survivantes` cartes encore en vie
 * (2 trophées chacune, et des pièces selon les trophées d'avant le combat), `battues` cartes adverses détruites (1 trophée chacune), `banque` : carte
 * Banque utilisée, pièces doublées ; `inde`, `londres`, `seoul` : étoiles de ces cartes si elles finissent en vie sur le plateau
 * (pièces, trophées, et second pack rendu dans `enPlus`).
 */
export function demanderVictoire(
  partie: JetonPartie,
  { cartes, survivantes, battues, banque = false, inde = 0, londres = 0, seoul = 0 }: { cartes: number; survivantes: number; battues: number; banque?: boolean; inde?: number; londres?: number; seoul?: number },
): Promise<PackOuvert<OuvertureSignee> & { victoire: VictoireSignee; enPlus?: PackOuvert<OuvertureSignee> | null }> {
  return appeler({ action: 'victoire', partie, survivantes, battues, cartes, banque: preuveBanque(banque), inde: inde > 0, londres: londres > 0, seoul: seoul > 0, ...historique() });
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
export function demanderNiveau(partie: JetonNiveau, etoiles: number, banque = false, inde = 0): Promise<PackOuvert & { niveau: NiveauSigne }> {
  return appeler({ action: 'niveau', partie, etoiles, banque: preuveBanque(banque), inde: inde > 0, ...historique() });
}
