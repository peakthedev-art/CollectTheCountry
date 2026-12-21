/** Packs gratuits : la réserve, signée, se remplit d'un pack toutes les 10 minutes (heure du serveur). */
import { signer, verifier } from './hmac.js';
import { refus, type Contexte, type Json, type Reponse } from './commun.js';
import { signerOuverture } from './ouverture.js';
import { tirerPack } from './tirage.js';
import { CARTES_PAR_PACK, RESERVE_MAX, calculerReserve, etatApresOuverture, etatValide, type EtatPacks } from '../../src/shared/packs.js';

export const signerPacks = async (cle: string, etat: EtatPacks) => ({ ...etat, sig: await signer(cle, 'packs', etat) });

/** Un nouveau joueur commence avec la réserve pleine, à l'heure du serveur. */
export async function nouveauJoueur({ cle, heure }: Contexte): Promise<Reponse> {
  return { ok: true, packs: await signerPacks(cle, { reserve: RESERVE_MAX, depuis: heure }) };
}

/** Ouvre un pack gratuit : ouverture signée et nouvel état de la réserve. */
export async function ouvrir({ cle, corps, maintenant, heure, dev }: Contexte): Promise<Reponse> {
  if (typeof corps.packs !== 'object' || corps.packs === null) return refus(400, 'etat', 'État des packs manquant.');
  const { reserve, depuis, sig } = corps.packs as Json;
  const etat = { reserve, depuis };
  if (!etatValide(etat) || typeof sig !== 'string') return refus(400, 'etat', 'État des packs invalide.');
  if (!(await verifier(cle, 'packs', etat, sig))) return refus(403, 'signature', 'État des packs modifié : signature invalide.');
  // La réserve est recalculée avec l'horloge du serveur : changer l'heure de l'ordinateur ne sert à rien.
  const actuelle = calculerReserve(etat, maintenant);
  if (actuelle.reserve < 1) {
    return refus(409, 'aucun-pack', 'Aucun pack disponible.', {
      prochain: actuelle.prochain === null ? null : new Date(actuelle.prochain).toISOString(),
    });
  }
  return {
    ok: true,
    ...(await signerOuverture(cle, heure, tirerPack(CARTES_PAR_PACK, { probas: dev.probas }))),
    packs: await signerPacks(cle, etatApresOuverture(etat, maintenant)),
  };
}
