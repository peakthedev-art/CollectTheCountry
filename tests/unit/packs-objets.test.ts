import { expect, it } from 'vitest';
import { tirerPack } from '../../api/_lib/tirage';
import { relierPack } from '../../api/_lib/ouverture';
import { articleParId, PACKS_OBJETS, PACKS_CLASSIQUES, peutMuter } from '@/entities/marche/catalogue';
import { CARTES_OBJET, estCarteObjet } from '@/entities/pays/objets';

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
  expect(PACKS_OBJETS.map((p) => [p.cartes, p.prix])).toEqual([[3, 2500], [5, 4000], [10, 8000]]);
  expect(PACKS_CLASSIQUES.every(peutMuter)).toBe(true);
  expect(PACKS_OBJETS.some(peutMuter)).toBe(false);
});
