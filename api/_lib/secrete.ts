/**
 * Carte secrète « Nerd originel » : offerte une fois à qui a débloqué les 4 badges du même nom. Le serveur
 * vérifie les badges signés ; le chemin suivi dans le site, lui, ne laisse pas de trace et n'est pas contrôlé.
 * Elle est signée comme une ouverture d'une seule carte : elle suit la collection dans l'export et l'import.
 */
import { estCarteSpeciale, type IdSpeciale } from '../../src/entities/pays/objets.js';
import { paliersObtenus, PALIERS } from '../../src/entities/marche/succes.js';
import type { Historique, Ouverture } from '../../src/shared/evenements.js';
import { incoherent, lireListe, refus, type Contexte, type Refus, type Reponse } from './commun.js';
import { SUCCES } from './evenements.js';
import { signer } from './hmac.js';
import { lireEtatPacks } from './packs.js';
import { hasardDe, identifiantAleatoire } from './tirage.js';

const CARTE: IdSpeciale = 'S2';
const CATEGORIE = 'nerd';

export async function offrirSecrete({ cle, corps, heure }: Contexte): Promise<Reponse> {
  const succes = await lireListe(cle, SUCCES, corps.succes);
  if (!succes.ok) return succes;
  if (paliersObtenus(succes.liste, CATEGORIE) < PALIERS) return refus(409, 'pas-atteint', 'Rien à découvrir ici pour l’instant.');
  const packs = await lireEtatPacks(cle, corps.packs);
  if (!packs.ok) return packs;
  // Toujours le même identifiant pour un joueur : la redemander ne la donne pas deux fois.
  const id = identifiantAleatoire(await hasardDe(cle, ['secrete', packs.etat.racine]));
  const contenu: Ouverture = { id, date: heure, cartes: [CARTE] };
  return { ok: true, ouverture: { ...contenu, sig: await signer(cle, 'ouverture', contenu) } };
}

/** Contrôle à l'export : une seule carte secrète, obtenue après les 4 badges. */
export function controlerSecrete(ouvertures: readonly Ouverture[], h: Historique, reliees: Set<string>): Refus | null {
  const offertes = ouvertures.filter((o) => o.cartes.some(estCarteSpeciale));
  if (offertes.length === 0) return null;
  const [o] = offertes;
  const badges = h.succes.filter((s) => s.date <= o!.date);
  if (offertes.length > 1 || o!.cartes.length !== 1 || o!.cartes[0] !== CARTE || paliersObtenus(badges, CATEGORIE) < PALIERS) {
    return incoherent('Une carte spéciale n’a pas été obtenue normalement.');
  }
  reliees.add(o!.id);
  return null;
}
