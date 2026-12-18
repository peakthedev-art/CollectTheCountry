import { describe, expect, it } from 'vitest';
import { empreinte, miseEnForme, texteASigner } from '@/shared/signature';
import { signer, verifier } from '../../api/_lib/hmac';

// Exemple de référence : si ce test casse, tous les fichiers déjà signés deviennent invalides.
const EXEMPLE = {
  profil: { theme: 'sombre', prenom: 'Zoé' },
  ouvertures: [{ id: 'a1b2c3d4e5f6', date: '2026-12-18T10:00:00.000Z', cartes: ['112', '031', '112'] }],
  packs: { reserve: 3, depuis: '2026-12-18T09:50:00.000Z' },
  pays: 'Côte d’Ivoire',
};
const FORME_REFERENCE =
  '{"ouvertures":[{"cartes":["112","031","112"],"date":"2026-12-18T10:00:00.000Z","id":"a1b2c3d4e5f6"}],' +
  '"packs":{"depuis":"2026-12-18T09:50:00.000Z","reserve":3},"pays":"Côte d’Ivoire","profil":{"prenom":"Zoé","theme":"sombre"}}';
const EMPREINTE_REFERENCE = '2eaf7ec457e108523970c74c1556aed5dffcd558a7c3eee91d67012507ca1da5';

describe('mise en forme signée', () => {
  it('donne exactement la forme de référence', () => {
    expect(miseEnForme(EXEMPLE)).toBe(FORME_REFERENCE);
  });

  it('ne dépend pas de l’ordre des clés', () => {
    expect(miseEnForme({ b: 1, a: { d: [1, 2], c: null } })).toBe(miseEnForme({ a: { c: null, d: [1, 2] }, b: 1 }));
  });

  it('refuse les nombres non finis', () => {
    expect(() => miseEnForme({ n: Number.NaN })).toThrow(TypeError);
  });

  it('donne l’empreinte SHA-256 de référence', async () => {
    expect(await empreinte(FORME_REFERENCE)).toBe(EMPREINTE_REFERENCE);
  });

  it('sépare les domaines de signature', () => {
    expect(texteASigner('packs', { a: 1 })).not.toBe(texteASigner('ouverture', { a: 1 }));
  });
});

describe('HMAC serveur', () => {
  const packs = { reserve: 5, depuis: '2026-12-18T10:00:00.000Z' };

  it('donne la signature de référence', async () => {
    expect(await signer('cle-de-test', 'packs', packs)).toBe('hc_lDQLLtRLzxv14BS6eU3lsFRv6vsxTICwP3aVcFlE');
  });

  it('vérifie une signature valide et refuse toute modification', async () => {
    const sig = await signer('cle-de-test', 'packs', packs);
    expect(await verifier('cle-de-test', 'packs', packs, sig)).toBe(true);
    expect(await verifier('cle-de-test', 'packs', { ...packs, reserve: 4 }, sig)).toBe(false);
    expect(await verifier('autre-cle', 'packs', packs, sig)).toBe(false);
    expect(await verifier('cle-de-test', 'ouverture', packs, sig)).toBe(false);
    expect(await verifier('cle-de-test', 'packs', packs, 'pas-une-signature')).toBe(false);
  });
});
