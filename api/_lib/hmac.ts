/** Signature HMAC-SHA256, côté serveur uniquement : la clé n'est jamais envoyée au navigateur. */
import { texteASigner, type ValeurSignable } from '../../src/shared/signature/index.js';

const encodeur = new TextEncoder();
const clesImportees = new Map<string, Promise<CryptoKey>>();

function cleHmac(cle: string): Promise<CryptoKey> {
  let promesse = clesImportees.get(cle);
  if (!promesse) {
    promesse = crypto.subtle.importKey('raw', encodeur.encode(cle), { name: 'HMAC', hash: 'SHA-256' }, false, [
      'sign',
      'verify',
    ]);
    clesImportees.set(cle, promesse);
  }
  return promesse;
}

function versBase64Url(octets: ArrayBuffer): string {
  return Buffer.from(octets).toString('base64url');
}

export async function signer(cle: string, type: string, contenu: ValeurSignable): Promise<string> {
  const sig = await crypto.subtle.sign('HMAC', await cleHmac(cle), encodeur.encode(texteASigner(type, contenu)));
  return versBase64Url(sig);
}

/** Valeur secrète dérivée d'un contenu : toujours la même pour le même contenu, imprévisible sans la clé. */
export const deriver = (cle: string, type: string, contenu: ValeurSignable): Promise<string> => signer(cle, type, contenu);

/** Vérification à temps constant (crypto.subtle.verify). */
export async function verifier(cle: string, type: string, contenu: ValeurSignable, sig: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(sig)) return false;
  return crypto.subtle.verify(
    'HMAC',
    await cleHmac(cle),
    Buffer.from(sig, 'base64url'),
    encodeur.encode(texteASigner(type, contenu)),
  );
}
