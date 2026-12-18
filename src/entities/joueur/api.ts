import type { RareteMutation } from '@/entities/pays';
import type {
  AchatSigne,
  EtatPacksSigne,
  OuvertureSignee,
  Profil,
  RecompenseSignee,
  RecyclageSigne,
  VictoireSignee,
  DefaiteSignee,
  NiveauSigne,
} from './store';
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
    throw new ErreurJeu(String(donnees.erreur ?? 'Erreur du serveur.'), String(donnees.code ?? 'serveur'), donnees);
  }
  return donnees as T;
}

export function demanderNouveauJoueur(): Promise<{ packs: EtatPacksSigne }> {
  return appeler({ action: 'nouveau' });
}

export function demanderOuverture(
  packs: EtatPacksSigne,
): Promise<{ ouverture: OuvertureSignee; packs: EtatPacksSigne; mutation: RareteMutation | null }> {
  return appeler({ action: 'ouvrir', packs });
}

export function demanderExport(donnees: {
  profil: Profil;
  packs: EtatPacksSigne;
  ouvertures: OuvertureSignee[];
  recyclages: RecyclageSigne[];
  achats: AchatSigne[];
  recompenses: RecompenseSignee[];
  victoires: VictoireSignee[];
  defaites: DefaiteSignee[];
  niveaux: NiveauSigne[];
}): Promise<{ fichier: string }> {
  return appeler({ action: 'exporter', ...donnees });
}

/** Le navigateur n'envoie que l'empreinte SHA-256 du fichier et sa signature. */
export function demanderVerification(empreinte: string, signature: string): Promise<{ valide: boolean }> {
  return appeler({ action: 'verifier', empreinte, signature });
}

/** Revend un doublon ; `preuve` est un autre exemplaire du même pays, qui reste dans la collection. */
export function demanderRecyclage(
  carte: { ouverture: OuvertureSignee; index: number },
  preuve: { ouverture: OuvertureSignee; index: number },
): Promise<{ recyclage: RecyclageSigne }> {
  return appeler({ action: 'recycler', carte, preuve });
}

/** Achat au Marché : le serveur recalcule le solde à partir des événements signés envoyés. */
export function demanderAchat(donnees: {
  article: string;
  recyclages: RecyclageSigne[];
  achats: AchatSigne[];
  recompenses: RecompenseSignee[];
  victoires: VictoireSignee[];
  niveaux: NiveauSigne[];
}): Promise<{ achat: AchatSigne; ouverture: OuvertureSignee | null; mutation: RareteMutation | null }> {
  return appeler({ action: 'acheter', ...donnees });
}

/** Récompense du jour (une par jour, minuit à Paris). */
export function demanderRecompense(donnees: {
  recompenses: RecompenseSignee[];
}): Promise<{ recompense: RecompenseSignee; ouverture: OuvertureSignee | null; mutation: RareteMutation | null }> {
  return appeler({ action: 'recompense', ...donnees });
}

export type JetonPartie = { id: string; date: string; sig: string };

/** Jeton signé de début de partie contre le bot (nécessaire pour gagner un pack). */
export function demanderPartie(): Promise<{ partie: JetonPartie }> {
  return appeler({ action: 'partie' });
}

/** Super pack, pièces et trophées pour une partie gagnée. */
export function demanderVictoire(donnees: {
  partie: JetonPartie;
  victoires: VictoireSignee[];
  defaites: DefaiteSignee[];
  /** Cartes encore en vie à la fin de la partie (200 pièces et 2 trophées chacune). */
  survivantes: number;
  /** Cartes adverses détruites (1 trophée chacune). */
  battues: number;
}): Promise<{ victoire: VictoireSignee; ouverture: OuvertureSignee; mutation: RareteMutation | null }> {
  return appeler({ action: 'victoire', ...donnees });
}

/** Défaite signée : trophées perdus. */
export function demanderDefaite(donnees: {
  partie: JetonPartie;
  victoires: VictoireSignee[];
  defaites: DefaiteSignee[];
  /** Mes cartes détruites (−1 trophée chacune). */
  perdues: number;
  /** Cartes adverses encore en vie (−2 trophées chacune). */
  adversesVivantes: number;
}): Promise<{ defaite: DefaiteSignee }> {
  return appeler({ action: 'defaite', ...donnees });
}

export type JetonNiveau = { id: string; date: string; niveau: number; sig: string };

/** Jeton signé de début d'un niveau de campagne (refusé si le précédent n'est pas fini). */
export function demanderDebutNiveau(donnees: { niveau: number; niveaux: NiveauSigne[] }): Promise<{ partie: JetonNiveau }> {
  return appeler({ action: 'niveau-debut', ...donnees });
}

/** Victoire à un niveau de campagne : récompense (la première fois) ou record d'étoiles. */
export function demanderNiveau(donnees: {
  partie: JetonNiveau;
  niveaux: NiveauSigne[];
  /** 3 sans carte détruite à la fin, 2 avec une seule, 1 sinon. */
  etoiles: number;
}): Promise<{ niveau: NiveauSigne; ouverture: OuvertureSignee | null; mutation: RareteMutation | null }> {
  return appeler({ action: 'niveau', ...donnees });
}
