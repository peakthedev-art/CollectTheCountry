import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAYS, TOTAL_PAYS, CONTINENTS, rareteDe } from '@/entities/pays';
import { validerPays } from '@/entities/pays/valider';

const parCode = new Map(PAYS.map((p) => [p.code, p]));

describe('pays.json', () => {
  it('compte 197 pays numérotés de 001 à 197, sans doublon', () => {
    expect(TOTAL_PAYS).toBe(197);
    expect(PAYS.map((p) => p.id)).toEqual(Array.from({ length: 197 }, (_, i) => String(i + 1).padStart(3, '0')));
    expect(new Set(PAYS.map((p) => p.code)).size).toBe(197);
  });

  it('range les numéros par continent puis par ordre alphabétique', () => {
    const ordre = CONTINENTS.map((c) => c.id);
    for (let i = 1; i < PAYS.length; i++) {
      const a = PAYS[i - 1]!;
      const b = PAYS[i]!;
      const ca = ordre.indexOf(a.continent);
      const cb = ordre.indexOf(b.continent);
      expect(ca <= cb).toBe(true);
      if (ca === cb) expect(a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' })).toBeLessThan(0);
    }
  });

  it('a un drapeau, une capitale et deux scores entiers entre 0 et 100 pour chaque pays', () => {
    for (const p of PAYS) {
      expect(existsSync(`public/drapeaux/${p.code}.svg`), p.code).toBe(true);
      expect(p.capitale.length).toBeGreaterThan(0);
      for (const s of [p.pouvoir, p.defense]) {
        expect(Number.isInteger(s) && s >= 0 && s <= 100, `${p.nom} ${s}`).toBe(true);
      }
    }
  });

  it('range chaque pays dans le continent de sa capitale', () => {
    expect(parCode.get('TUR')?.continent).toBe('asie');
    expect(parCode.get('EGY')?.continent).toBe('afrique');
    expect(parCode.get('PAN')?.continent).toBe('amerique-nord');
    expect(parCode.get('RUS')?.continent).toBe('europe');
    expect(parCode.get('JAM')?.continent).toBe('amerique-nord');
    expect(parCode.get('BRA')?.continent).toBe('amerique-sud');
  });

  it('marque les estimations à la main', () => {
    for (const code of ['PRK', 'TWN', 'VAT', 'MCO', 'TUV']) expect(parCode.get(code)?.estime, code).toBe(true);
    expect(parCode.get('FRA')?.estime).toBe(false);
  });

  it('a toutes les raretés représentées et un seul 100 par score', () => {
    expect(new Set(PAYS.map((p) => rareteDe(p.pouvoir, p.defense))).size).toBe(5);
    expect(PAYS.filter((p) => p.pouvoir === 100)).toHaveLength(1);
    expect(parCode.get('USA')?.pouvoir).toBe(100);
  });

  it('refuse un fichier invalide', () => {
    const base = { id: '001', code: 'FRA', nom: 'France', capitale: 'Paris', continent: 'europe', pouvoir: 83, defense: 76, estime: false };
    expect(() => validerPays([base])).not.toThrow();
    expect(() => validerPays([{ ...base, pouvoir: 101 }])).toThrow();
    expect(() => validerPays([{ ...base, defense: 7.5 }])).toThrow();
    expect(() => validerPays([{ ...base, continent: 'lune' }])).toThrow();
    expect(() => validerPays([base, { ...base, code: 'DEU' }])).toThrow();
  });
});
