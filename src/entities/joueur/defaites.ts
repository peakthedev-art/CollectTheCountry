/** Défaites contre le bot : fin de partie, abandon, ou partie quittée en rechargeant la page. */
import { demanderDefaite, ErreurJeu, type JetonPartie } from './api';
import { enregistrer, noterPartieEnCours, obtenirDonnees } from './store';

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
    if (obtenirDonnees().partieEnCours?.jeton.id === jeton.id) noterPartieEnCours(null);
    return true;
  } catch (e) {
    // Déjà enregistrée côté serveur : rien à refaire.
    const deja = e instanceof ErreurJeu && e.code === 'deja';
    if (deja) {
      if (obtenirDonnees().partieEnCours?.jeton.id === jeton.id) noterPartieEnCours(null);
    } else {
      defaitesEnvoyees.delete(jeton.id);
    }
    return deja;
  }
}

/** Partie laissée en cours (page rechargée ou fermée) : comptée comme une défaite au retour. */
export function solderPartieAbandonnee(): void {
  const partie = obtenirDonnees().partieEnCours;
  if (partie) void envoyerDefaite(partie.jeton, partie.perdues, partie.adversesVivantes);
}
