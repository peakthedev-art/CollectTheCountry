import { describe, expect, it } from 'vitest';
import { cartesObtenues, paysPossedes } from '@/entities/joueur/collection';

const o = (id: string, date: string, cartes: string[]) => ({ id, date, cartes, sig: 'x' });

describe('collection', () => {
  it('marque les doublons dans l’ordre d’obtention', () => {
    const cartes = cartesObtenues([
      o('b', '2026-12-18T11:00:00.000Z', ['031', '112', '005']),
      o('a', '2026-12-18T10:00:00.000Z', ['112', '031', '112']),
    ]);
    expect(cartes.map((c) => [c.paysId, c.doublon])).toEqual([
      ['112', false],
      ['031', false],
      ['112', true],
      ['031', true],
      ['112', true],
      ['005', false],
    ]);
    expect(new Set(cartes.map((c) => c.cle)).size).toBe(6);
  });

  it('liste les pays possédés', () => {
    expect(paysPossedes([o('a', '2026-12-18T10:00:00.000Z', ['112', '031', '112'])])).toEqual(new Set(['112', '031']));
  });
});
