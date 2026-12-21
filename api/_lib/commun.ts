/**
 * Briques communes du serveur : contexte et réponse des actions, refus, authentification des
 * événements signés que le navigateur renvoie, durée des parties.
 */
import { lireSigne, parDate, type Forme, type Signe } from '../../src/shared/evenements.js';
import type { Probabilites } from '../../src/entities/pays/probabilites.js';
import type { ValeurSignable } from '../../src/shared/signature/index.js';
import { verifier } from './hmac.js';

export type Json = Record<string, unknown>;

/** Réglages du panneau Dev (voir dev.ts) ; outils fermés, toujours les règles normales. `libre` : outils ouverts. */
export type ReglagesDev = { libre: boolean; probas: Probabilites; coffre: Record<string, number> | null; forcer: boolean };

/** Ce que reçoit chaque action : la clé, la requête, l'heure du serveur (en ms et en ISO), les réglages. */
export type Contexte = { cle: string; corps: Json; maintenant: number; heure: string; dev: ReglagesDev };

/** Réponse d'une action : ses données (renvoyées telles quelles) ou un refus. */
export type Refus = { ok: false; statut: number; code: string; message: string; extra?: Json };
export type Reponse = ({ ok: true } & Json) | Refus;

export const refus = (statut: number, code: string, message: string, extra?: Json): Refus => ({
  ok: false,
  statut,
  code,
  message,
  ...(extra ? { extra } : {}),
});

/** Incohérence d'un historique exporté. */
export const incoherent = (message: string): Refus => refus(422, 'historique', message);

/** Un type d'événement signé : son domaine de signature, sa forme et ses messages de refus. */
export type Sorte<T> = { type: string; forme: Forme<T>; invalides: string; modifie: string };

/** Plus d'événements d'un type, c'est forcément un faux historique. */
const EVENEMENTS_MAX = 100_000;

function authentique<T>(cle: string, sorte: Sorte<T>, signe: Signe<T>): Promise<boolean> {
  const { sig, ...contenu } = signe;
  return verifier(cle, sorte.type, contenu as ValeurSignable, sig);
}

/** Lit puis authentifie un événement isolé (un jeton de partie, une ouverture). */
export async function lireAuthentique<T>(cle: string, sorte: Sorte<T>, v: unknown): Promise<Signe<T> | null> {
  const signe = lireSigne(sorte.forme, v);
  return signe && (await authentique(cle, sorte, signe)) ? signe : null;
}

/** Lit et authentifie une liste envoyée par le navigateur (absente : vide), dans l'ordre chronologique. */
export async function lireListe<T extends { date: string; id: string }>(
  cle: string,
  sorte: Sorte<T>,
  bruts: unknown,
): Promise<{ ok: true; liste: Signe<T>[] } | Refus> {
  if (bruts === undefined) return { ok: true, liste: [] };
  if (!Array.isArray(bruts) || bruts.length > EVENEMENTS_MAX) return refus(400, 'forme', sorte.invalides);
  const liste: Signe<T>[] = [];
  for (const brut of bruts as unknown[]) {
    const signe = lireSigne(sorte.forme, brut);
    if (!signe) return refus(400, 'forme', sorte.invalides);
    if (!(await authentique(cle, sorte, signe))) return refus(403, 'signature', sorte.modifie);
    liste.push(signe);
  }
  return { ok: true, liste: liste.sort(parDate) };
}

// --- Parties (contre le bot et campagne) ---

/** Un jeton de partie expire après ce délai. */
const DUREE_MAX_PARTIE = 6 * 3600 * 1000;

/** Refus si la partie a duré moins de `min` ms ou si son jeton a expiré. */
export function controlerDuree(debut: string, maintenant: number, min: number): Refus | null {
  const ecoule = maintenant - Date.parse(debut);
  if (ecoule < min) return refus(409, 'trop-tot', 'Partie trop courte.');
  if (ecoule > DUREE_MAX_PARTIE) return refus(409, 'expiree', 'Partie expirée.');
  return null;
}

/** Durée réelle d'une partie enregistrée, pour le contrôle de l'export. */
export const dureeDe = (e: { date: string; debut: string }): number => Date.parse(e.date) - Date.parse(e.debut);

/** Entier entre `min` et `max` inclus. */
export const entierEntre = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
