import { describe, expect, it } from 'vitest';
import quetesJson from '@/data/quetes.json';
import { queteParId, quetesDuJour } from '@/entities/marche/quetes';

const jour = (n: number) => new Date(Date.parse('2026-12-24') + n * 24 * 3600 * 1000).toISOString().slice(0, 10);
const ids = (n: number) => quetesDuJour(jour(n)).map((q) => q.id);

describe('quêtes du jour', () => {
  it('garde celles du 24 décembre 2026', () => {
    expect(ids(0)).toEqual(['depense-2000', 'recyclees-4000', 'trophees-80']);
  });

  it('ne contient pas deux fois la même quête', () => {
    const toutes = Object.values(quetesJson).flat().map((q) => `${q.mesure}-${q.seuil}`);
    expect(new Set(toutes).size).toBe(toutes.length);
    for (const id of toutes) expect(queteParId(id)).toBeDefined();
  });

  it('sur 3 ans : jamais deux fois le même trio, ni la même quête à moins de 11 jours', () => {
    const trios = new Set<string>();
    const vues = new Map<string, number>();
    let ecart = Infinity;
    for (let n = 0; n < 3 * 365; n++) {
      const trio = ids(n);
      expect(new Set(quetesDuJour(jour(n)).map((q) => q.mesure)).size).toBe(3);
      trios.add(trio.join());
      for (const id of trio) {
        if (vues.has(id)) ecart = Math.min(ecart, n - vues.get(id)!);
        vues.set(id, n);
      }
    }
    expect(vues.size).toBe(Object.values(quetesJson).flat().length);
    expect(trios.size).toBe(3 * 365);
    expect(ecart).toBeGreaterThanOrEqual(11);
  });
});
