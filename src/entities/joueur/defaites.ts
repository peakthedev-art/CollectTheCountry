/** Défaites contre le bot : fin de partie, abandon, ou partie quittée en rechargeant la page. */
import { demanderDefaite, ErreurJeu, type JetonPartie } from './api';
import { tropheesJoueur } from '@/entities/marche/trophees';
import { partieActive } from './partieActive';
import { enregistrer, obtenirDonnees, oublierPartie } from './store';

/** Parties dont la défaite est déjà envoyée (évite un double envoi). */
const defaitesEnvoyees = new Set<string>();

/**
 * Défaite signée par le serveur puis enregistrée : trophées perdus. La partie n'est plus « en cours ».
 * `false` si l'envoi échoue ; il pourra être retenté.
 */
export async function envoyerDefaite(jeton: JetonPartie, perdues: number, adversesVivantes: number): Promise<boolean> {
  if (defaitesEnvoyees.has(jeton.id)) return true;
  defaitesEnvoyees.add(jeton.id);
  try {
    const { defaite } = await demanderDefaite(jeton, { perdues, adversesVivantes });
    enregistrer('defaites', defaite);
    oublierPartie(jeton.id);
    return true;
  } catch (e) {
    // Déjà enregistrée, ou jeton trop ancien pour compter : rien à refaire.
    const deja = e instanceof ErreurJeu && (e.code === 'deja' || e.code === 'expiree');
    if (deja) {
      oublierPartie(jeton.id);
    } else {
      defaitesEnvoyees.delete(jeton.id);
    }
    return deja;
  }
}

/**
 * Partie laissée en cours (page rechargée ou fermée) : comptée comme une défaite au retour, sauf si un autre
 * onglet est en train de la jouer. Renvoie les trophées perdus et ceux d'avant, pour prévenir le joueur.
 */
export async function solderPartieAbandonnee(): Promise<{ trophees: number; avant: number } | null> {
  if (!obtenirDonnees().partieEnCours || (await partieActive())) return null;
  // Relue après l'attente : l'autre onglet a pu la finir entre-temps.
  const { partieEnCours, victoires, defaites } = obtenirDonnees();
  if (!partieEnCours || defaitesEnvoyees.has(partieEnCours.jeton.id)) return null;
  const { jeton, perdues, adversesVivantes } = partieEnCours;
  const avant = tropheesJoueur(victoires, defaites);
  await envoyerDefaite(jeton, perdues, adversesVivantes);
  const defaite = obtenirDonnees().defaites.find((d) => d.partie === jeton.id);
  return defaite ? { trophees: defaite.trophees, avant } : null;
}
