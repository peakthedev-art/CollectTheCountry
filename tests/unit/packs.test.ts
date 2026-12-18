import { describe, expect, it } from 'vitest';
import { calculerReserve, etatApresOuverture, etatValide } from '@/shared/packs';

const T0 = Date.parse('2026-12-18T10:00:00.000Z');
const MIN = 60_000;
const depuis = new Date(T0).toISOString();

describe('réserve de packs', () => {
  it('gagne 1 pack toutes les 10 minutes, même site fermé', () => {
    expect(calculerReserve({ reserve: 0, depuis }, T0 + 9 * MIN).reserve).toBe(0);
    expect(calculerReserve({ reserve: 0, depuis }, T0 + 10 * MIN).reserve).toBe(1);
    expect(calculerReserve({ reserve: 2, depuis }, T0 + 25 * MIN).reserve).toBe(4);
  });

  it('plafonne à 5 et arrête le minuteur', () => {
    const r = calculerReserve({ reserve: 3, depuis }, T0 + 1000 * MIN);
    expect(r.reserve).toBe(5);
    expect(r.prochain).toBeNull();
  });

  it('donne l’heure du prochain pack', () => {
    expect(calculerReserve({ reserve: 1, depuis }, T0 + 13 * MIN).prochain).toBe(T0 + 20 * MIN);
  });

  it('ignore une date dans le futur', () => {
    expect(calculerReserve({ reserve: 1, depuis }, T0 - 30 * MIN).reserve).toBe(1);
  });

  it('garde l’avance du pack en cours après une ouverture', () => {
    // 2 packs + 1 gagné à 10 min ; à 13 min on ouvre : il reste 2, le prochain arrive à 20 min.
    const apres = etatApresOuverture({ reserve: 2, depuis }, T0 + 13 * MIN);
    expect(apres).toEqual({ reserve: 2, depuis: new Date(T0 + 10 * MIN).toISOString() });
    expect(calculerReserve(apres, T0 + 13 * MIN).prochain).toBe(T0 + 20 * MIN);
  });

  it('relance le minuteur à l’ouverture quand la réserve était pleine', () => {
    expect(etatApresOuverture({ reserve: 5, depuis }, T0 + 99 * MIN)).toEqual({
      reserve: 4,
      depuis: new Date(T0 + 99 * MIN).toISOString(),
    });
  });

  it('refuse d’ouvrir sans pack', () => {
    expect(() => etatApresOuverture({ reserve: 0, depuis }, T0 + MIN)).toThrow();
  });

  it('valide la forme d’un état', () => {
    expect(etatValide({ reserve: 3, depuis })).toBe(true);
    expect(etatValide({ reserve: 6, depuis })).toBe(false);
    expect(etatValide({ reserve: 1.5, depuis })).toBe(false);
    expect(etatValide({ reserve: 1, depuis: 'hier' })).toBe(false);
    expect(etatValide({ reserve: 1, depuis: '2026-12-18' })).toBe(false);
  });
});
