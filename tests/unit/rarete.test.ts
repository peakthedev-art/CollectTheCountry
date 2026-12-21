import { describe, expect, it } from 'vitest';
import { CHANCE_OBJET } from '@/entities/pays/objets';
import { RARETES, rareteDe } from '@/entities/pays/rarete';

describe('rareté', () => {
  it('arrondit le pourcentage au plus proche (41 / 200 = 20,5 % → Rare)', () => {
    expect(rareteDe(41, 0)).toBe('rare');
    expect(rareteDe(40, 0)).toBe('commun');
  });

  it('suit les seuils du cahier des charges', () => {
    expect(rareteDe(0, 0)).toBe('commun');
    expect(rareteDe(60, 20)).toBe('rare'); // 40 %
    expect(rareteDe(70, 50)).toBe('epic'); // 60 %
    expect(rareteDe(83, 75)).toBe('legendaire'); // France, 79 %
    expect(rareteDe(100, 97)).toBe('mythique'); // États-Unis
  });

  it('a des chances de tirage qui totalisent 100 % avec les objets', () => {
    expect(RARETES.reduce((s, r) => s + r.chance, CHANCE_OBJET / 100)).toBeCloseTo(1, 10);
  });
});
