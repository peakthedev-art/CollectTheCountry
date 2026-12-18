/**
 * Mise en forme signée et empreintes, partagées entre le navigateur et api/.
 *
 * Un seul module pour les deux côtés (leçon Disney : la mise en forme existait en double).
 * Ce fichier n'importe rien : api/ l'importe directement.
 */

/** Valeurs qu'on accepte de signer : du JSON strict. */
export type ValeurSignable =
  | string
  | number
  | boolean
  | null
  | readonly ValeurSignable[]
  | { readonly [cle: string]: ValeurSignable };

/**
 * Forme canonique d'une valeur : JSON sans espaces, clés d'objet triées.
 * Deux objets égaux donnent toujours exactement le même texte, quel que soit l'ordre des clés.
 */
export function miseEnForme(valeur: ValeurSignable): string {
  if (valeur === null || typeof valeur === 'string' || typeof valeur === 'boolean') {
    return JSON.stringify(valeur);
  }
  if (typeof valeur === 'number') {
    if (!Number.isFinite(valeur)) throw new TypeError('Nombre non signable : ' + String(valeur));
    return JSON.stringify(valeur);
  }
  if (Array.isArray(valeur)) {
    return '[' + valeur.map((v: ValeurSignable) => miseEnForme(v)).join(',') + ']';
  }
  if (typeof valeur === 'object') {
    const objet = valeur as { readonly [cle: string]: ValeurSignable };
    const cles = Object.keys(objet).sort();
    return (
      '{' +
      cles
        .map((cle) => {
          const v = objet[cle];
          if (v === undefined) throw new TypeError('Valeur indéfinie pour la clé ' + cle);
          return JSON.stringify(cle) + ':' + miseEnForme(v);
        })
        .join(',') +
      '}'
    );
  }
  throw new TypeError('Valeur non signable : ' + typeof valeur);
}

/** Texte réellement signé : le type sépare les domaines (un état de packs ne vaut pas une ouverture). */
export function texteASigner(type: string, contenu: ValeurSignable): string {
  return type + '\n' + miseEnForme(contenu);
}

const encodeur = new TextEncoder();

function versHex(octets: ArrayBuffer): string {
  return Array.from(new Uint8Array(octets), (o) => o.toString(16).padStart(2, '0')).join('');
}

/** Empreinte SHA-256 (hexadécimal) d'un texte encodé en UTF-8. */
export async function empreinte(texte: string): Promise<string> {
  return versHex(await crypto.subtle.digest('SHA-256', encodeur.encode(texte)));
}
