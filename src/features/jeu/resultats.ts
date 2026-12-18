import { demanderDefaite, ErreurJeu, type JetonPartie } from '@/entities/joueur/api';
import { enregistrer } from '@/entities/joueur/store';

/** Parties dont la défaite est déjà envoyée (évite un double envoi). */
const defaitesEnvoyees = new Set<string>();

/**
 * Défaite signée par le serveur puis enregistrée : trophées perdus (fin de partie ou abandon).
 * `false` si l'envoi échoue ; il pourra être retenté.
 */
export async function envoyerDefaite(jeton: JetonPartie, perdues: number, adversesVivantes: number): Promise<boolean> {
  if (defaitesEnvoyees.has(jeton.id)) return true;
  defaitesEnvoyees.add(jeton.id);
  try {
    const { defaite } = await demanderDefaite(jeton, { perdues, adversesVivantes });
    enregistrer('defaites', defaite);
    return true;
  } catch (e) {
    // Déjà enregistrée côté serveur : rien à refaire.
    const deja = e instanceof ErreurJeu && e.code === 'deja';
    if (!deja) defaitesEnvoyees.delete(jeton.id);
    return deja;
  }
}
