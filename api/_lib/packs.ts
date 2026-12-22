/** Packs gratuits : la réserve, signée, se remplit d'un pack toutes les 10 minutes (heure du serveur). */
import { randomBytes } from 'node:crypto';
import { deriver, signer, verifier } from './hmac.js';
import { refus, type Contexte, type Json, type Refus, type Reponse } from './commun.js';
import { signerOuverture } from './ouverture.js';
import { hasardDe } from './tirage.js';
import { CARTES_PAR_PACK, RESERVE_MAX, calculerReserve, etatApresOuverture, etatValide, recopierEtat, type EtatPacks } from '../../src/shared/packs.js';

const signerPacks = async (cle: string, etat: EtatPacks) => ({ ...etat, sig: await signer(cle, 'packs', etat) });

type EtatComplet = Required<EtatPacks>;

/**
 * État des packs envoyé par le navigateur, authentifié. Un état d'avant les racines en reçoit une, tirée de
 * son contenu : la même à chaque demande.
 */
export async function lireEtatPacks(cle: string, packs: unknown): Promise<{ ok: true; etat: EtatComplet } | Refus> {
  if (typeof packs !== 'object' || packs === null) return refus(400, 'etat', 'État des packs manquant : rechargez la page.');
  const { sig } = packs as Json;
  if (!etatValide(packs) || typeof sig !== 'string') return refus(400, 'etat', 'État des packs invalide.');
  const etat = recopierEtat(packs);
  if (!(await verifier(cle, 'packs', etat, sig))) return refus(403, 'signature', 'État des packs modifié : signature invalide.');
  const racine = etat.racine ?? (await deriver(cle, 'racine', etat));
  return { ok: true, etat: { ...etat, racine, rang: etat.rang ?? 0 } };
}

/** Un nouveau joueur commence avec la réserve pleine, à l'heure du serveur. */
export async function nouveauJoueur({ cle, heure }: Contexte): Promise<Reponse> {
  const racine = randomBytes(32).toString('base64url');
  return { ok: true, packs: await signerPacks(cle, { reserve: RESERVE_MAX, depuis: heure, racine, rang: 0 }) };
}

/** Ouvre un pack gratuit : ouverture signée et nouvel état de la réserve. */
export async function ouvrir({ cle, corps, maintenant, heure }: Contexte): Promise<Reponse> {
  const lu = await lireEtatPacks(cle, corps.packs);
  if (!lu.ok) return lu;
  const { etat } = lu;
  // La réserve est recalculée avec l'horloge du serveur : changer l'heure de l'ordinateur ne sert à rien.
  const actuelle = calculerReserve(etat, maintenant);
  if (actuelle.reserve < 1) {
    return refus(409, 'aucun-pack', 'Aucun pack disponible.', {
      prochain: actuelle.prochain === null ? null : new Date(actuelle.prochain).toISOString(),
    });
  }
  const { racine, rang } = etat;
  const hasard = await hasardDe(cle, ['pack', racine, rang]);
  return {
    ok: true,
    ...(await signerOuverture(cle, heure, CARTES_PAR_PACK, hasard)),
    packs: await signerPacks(cle, { ...etatApresOuverture(etat, maintenant), racine, rang: rang + 1 }),
  };
}
