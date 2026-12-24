/**
 * Cartes secrètes, offertes une fois chacune :
 * - « Nerd originel » à qui a débloqué les 4 badges du même nom (badges signés, vérifiés ici) ;
 * - « Banque » à qui a assez insisté sur les pièces de l'en-tête (les clics ne laissent pas de trace : crus sur parole).
 * Chacune est signée comme une ouverture d'une seule carte : elle suit la collection dans l'export et l'import.
 */
import { estCarteSpeciale, type IdSpeciale } from '../../src/entities/pays/objets.js';
import { paliersObtenus, PALIERS } from '../../src/entities/marche/succes.js';
import type { Historique, Ouverture } from '../../src/shared/evenements.js';
import { incoherent, lireAuthentique, lireListe, refus, type Contexte, type Refus, type Reponse } from './commun.js';
import { SUCCES } from './evenements.js';
import { signer } from './hmac.js';
import { OUVERTURE } from './ouverture.js';
import { lireEtatPacks } from './packs.js';
import { hasardDe, identifiantAleatoire } from './tirage.js';

const NERD: IdSpeciale = 'S2';
const BANQUE: IdSpeciale = 'S4';
const CATEGORIE = 'nerd';

export async function offrirSecrete({ cle, corps, heure }: Contexte): Promise<Reponse> {
  // Sans précision (onglet d'avant la 1.4.0) : Nerd originel.
  const demandee = corps.carte ?? NERD;
  const carte = ([NERD, BANQUE] as const).find((c) => c === demandee);
  if (!carte) return refus(400, 'requete', 'Carte inconnue.');
  if (carte === NERD) {
    const succes = await lireListe(cle, SUCCES, corps.succes);
    if (!succes.ok) return succes;
    if (paliersObtenus(succes.liste, CATEGORIE) < PALIERS) return refus(409, 'pas-atteint', 'Rien à découvrir ici pour l’instant.');
  }
  const packs = await lireEtatPacks(cle, corps.packs);
  if (!packs.ok) return packs;
  // Toujours le même identifiant pour un joueur : la redemander ne la donne pas deux fois.
  const { racine } = packs.etat;
  const id = identifiantAleatoire(await hasardDe(cle, carte === NERD ? ['secrete', racine] : ['secrete', racine, carte]));
  const contenu: Ouverture = { id, date: heure, cartes: [carte] };
  return { ok: true, ouverture: { ...contenu, sig: await signer(cle, 'ouverture', contenu) } };
}

/** Partie jouée avec la carte Banque ? `preuve` : l'ouverture signée de la carte, obtenue avant le début de la partie. */
export async function lireBanque(cle: string, preuve: unknown, debut: string): Promise<{ ok: true; banque: boolean } | Refus> {
  if (preuve === undefined || preuve === null) return { ok: true, banque: false };
  const o = await lireAuthentique(cle, OUVERTURE, preuve);
  if (!o || !o.cartes.includes(BANQUE) || o.date > debut) return refus(403, 'signature', 'Carte Banque inconnue.');
  return { ok: true, banque: true };
}

/** Contrôle à l'export : chaque carte secrète une seule fois, obtenue normalement, et avant de servir. */
export function controlerSecrete(ouvertures: readonly Ouverture[], h: Historique, reliees: Set<string>): Refus | null {
  const offertes = ouvertures.filter((o) => o.cartes.some(estCarteSpeciale));
  const dates = new Map<string, string>();
  for (const o of offertes) {
    const [carte] = o.cartes;
    const badges = h.succes.filter((s) => s.date <= o.date);
    const meritee = carte === BANQUE || (carte === NERD && paliersObtenus(badges, CATEGORIE) >= PALIERS);
    if (o.cartes.length !== 1 || !meritee || dates.has(carte!)) {
      return incoherent('Une carte spéciale n’a pas été obtenue normalement.');
    }
    dates.set(carte!, o.date);
    reliees.add(o.id);
  }
  const banque = dates.get(BANQUE);
  if ([...h.victoires, ...h.niveaux].some((p) => p.banque && (banque === undefined || banque > p.debut))) {
    return incoherent('La carte Banque a servi avant d’être obtenue.');
  }
  return null;
}
