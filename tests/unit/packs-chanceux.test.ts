import { expect, it } from 'vitest';
import { tirerPack } from '../../api/_lib/tirage';
import { relierPack } from '../../api/_lib/ouverture';
import { articleParId, PACK_OBJETS, PACKS_CHANCEUX, PACKS_CLASSIQUES, peutMuter } from '@/entities/marche/catalogue';
import { CARTES_OBJET, estCarteObjet } from '@/entities/pays/objets';
import { CHANCES_CHANCEUX } from '@/entities/pays/probabilites';
import { RARETES, rareteDe } from '@/entities/pays/rarete';
import paysJson from '../../src/data/pays.json' with { type: 'json' };

const rareteParId = new Map(paysJson.map((p) => [p.id, rareteDe(p.pouvoir, p.defense)]));

it('tire les packs chanceux à leurs propres chances, sans mutation ni objet', () => {
  expect(Object.values(CHANCES_CHANCEUX).reduce((s, v) => s + v, 0)).toBe(100);
  const n = 60_000;
  const { cartes, mutation } = tirerPack(n, { genre: 'chanceux' });
  expect(mutation).toBeNull();
  for (const r of RARETES) {
    const p = CHANCES_CHANCEUX[r.id] / 100;
    const vu = cartes.filter((c) => rareteParId.get(c) === r.id).length / n;
    expect(Math.abs(vu - p), r.nom).toBeLessThan(5 * Math.sqrt((p * (1 - p)) / n));
  }
  expect(cartes.every((c) => rareteParId.has(c))).toBe(true);
});

it('ne met que des objets dans le pack d’objets', () => {
  const { cartes, mutation } = tirerPack(3000, { genre: 'objets' });
  expect(mutation).toBeNull();
  expect(cartes.every(estCarteObjet)).toBe(true);
  expect(new Set(cartes).size).toBe(CARTES_OBJET.length);
  const date = '2026-12-26T10:00:00.000Z';
  const relier = (ids: string[]) => relierPack('pack-objets', 'x', date, new Map([['x', { id: 'x', date, cartes: ids }]]), new Set());
  expect(relier(['O1', 'O2', 'O2'])).toBe(true);
  expect(relier(['O1', 'O2', '001'])).toBe(false);
});

it('a les bons prix et reconnaît les anciens', () => {
  expect(PACKS_CLASSIQUES.map((p) => p.prix)).toEqual([750, 1500, 4000]);
  expect(articleParId('pack-normal')).toMatchObject({ anciensPrix: [400, 500] });
  expect(articleParId('super-pack')).toMatchObject({ anciensPrix: [1600] });
  expect(PACKS_CHANCEUX.map((p) => [p.cartes, p.prix])).toEqual([[3, 5000], [5, 7000], [10, 13_000]]);
  expect([PACK_OBJETS.cartes, PACK_OBJETS.prix]).toEqual([3, 2500]);
  expect(PACKS_CLASSIQUES.every(peutMuter)).toBe(true);
  expect([...PACKS_CHANCEUX, PACK_OBJETS].some(peutMuter)).toBe(false);
});
