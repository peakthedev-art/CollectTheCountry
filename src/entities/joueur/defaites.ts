/** Défaites contre le bot : fin de partie, abandon, ou partie quittée en rechargeant la page. */
import { demanderDefaite, ErreurJeu, type JetonPartie } from './api';
import { tropheesJoueur } from '@/entities/marche/trophees';
import { partieActive } from './partieActive';
import { enregistrer, noterPartieEnCours, obtenirDonnees, oublierPartie } from './store';

/** Envois en cours ou réussis, par partie : jamais deux demandes pour la même. */
const envois = new Map<string, Promise<boolean>>();

/** À l'import d'une sauvegarde : une défaite déjà enregistrée ici peut y être encore à envoyer. */
export const oublierEnvois = (): void => envois.clear();

/** Refus définitifs du serveur : renvoyer la défaite donnerait la même réponse. */
const REFUS_DEFINITIFS = new Set(['deja', 'expiree', 'signature', 'requete']);

/**
 * Défaite signée par le serveur puis enregistrée : trophées perdus. Elle est d'abord notée dans le navigateur :
 * si l'envoi échoue (`false`), elle y reste et sera renvoyée, même après un rechargement.
 */
export function envoyerDefaite(jeton: JetonPartie, perdues: number, adversesVivantes: number): Promise<boolean> {
  const deja = envois.get(jeton.id);
  if (deja) return deja;
  noterPartieEnCours({ jeton, perdues, adversesVivantes, finie: true });
  const envoi = envoyer(jeton, perdues, adversesVivantes);
  envois.set(jeton.id, envoi);
  return envoi;
}

async function envoyer(jeton: JetonPartie, perdues: number, adversesVivantes: number): Promise<boolean> {
  try {
    const { defaite } = await demanderDefaite(jeton, { perdues, adversesVivantes });
    enregistrer('defaites', defaite);
  } catch (e) {
    if (!(e instanceof ErreurJeu && REFUS_DEFINITIFS.has(e.code))) {
      envois.delete(jeton.id);
      return false;
    }
  }
  oublierPartie(jeton.id);
  return true;
}

/** Une défaite attend-elle d'être renvoyée ? */
export function defaiteARenvoyer(): boolean {
  const { partieEnCours } = obtenirDonnees();
  return partieEnCours?.finie === true && !envois.has(partieEnCours.jeton.id);
}

/**
 * Partie perdue mais pas encore enregistrée, ou laissée en cours (page rechargée ou fermée) : comptée comme une
 * défaite, sauf si un autre onglet est en train de la jouer. Renvoie les trophées perdus et ceux d'avant, pour
 * prévenir le joueur.
 */
export async function solderPartieAbandonnee(): Promise<{ trophees: number; avant: number } | null> {
  const laissee = obtenirDonnees().partieEnCours;
  if (!laissee || (!laissee.finie && (await partieActive()))) return null;
  // Relue après l'attente : l'autre onglet a pu la finir entre-temps.
  const { partieEnCours, victoires, defaites } = obtenirDonnees();
  if (!partieEnCours) return null;
  const { jeton, perdues, adversesVivantes } = partieEnCours;
  const avant = tropheesJoueur(victoires, defaites);
  await envoyerDefaite(jeton, perdues, adversesVivantes);
  const defaite = obtenirDonnees().defaites.find((d) => d.partie === jeton.id);
  return defaite ? { trophees: defaite.trophees, avant } : null;
}
