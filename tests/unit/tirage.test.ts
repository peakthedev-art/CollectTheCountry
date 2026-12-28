import { describe, expect, it } from 'vitest';
import { entierAleatoire, grouperParRarete, tirerCarte, tirerPack, tirerRarete } from '../../api/_lib/tirage';
import { CHANCE_OBJET, estCarteObjet } from '@/entities/pays/objets';
import { RARETES, rareteDe } from '@/entities/pays/rarete';
import capitalesJson from '../../src/data/capitales.json' with { type: 'json' };
import paysJson from '../../src/data/pays.json' with { type: 'json' };

const N = 10_000;

describe('tirage', () => {
  it('sur 10 000 tirages, les raretés suivent leurs chances (hors objets)', () => {
    const compte = new Map<string, number>();
    for (let i = 0; i < N; i++) {
      const r = tirerRarete();
      compte.set(r, (compte.get(r) ?? 0) + 1);
    }
    for (const r of RARETES) {
      const observe = (compte.get(r.id) ?? 0) / N;
      // Tolérance de 4 écarts-types : un échec par hasard est quasi impossible.
      const chance = r.chance / (1 - CHANCE_OBJET / 100);
      const tolerance = 4 * Math.sqrt((chance * (1 - chance)) / N);
      expect(Math.abs(observe - chance), `${r.nom} : ${observe}`).toBeLessThan(tolerance);
    }
  });

  it('tire un pays de la rareté choisie, chacun pouvant sortir', () => {
    const groupes = grouperParRarete(paysJson);
    const parId = new Map(paysJson.map((p) => [p.id, p]));
    const vus = new Set<string>();
    for (let i = 0; i < 20_000; i++) vus.add(tirerCarte([groupes]));
    for (const id of vus) expect(parId.has(id)).toBe(true);
    // Les 5 mythiques (2 %) et les communs doivent tous apparaître sur 20 000 tirages.
    for (const p of paysJson) {
      const r = rareteDe(p.pouvoir, p.defense);
      if (r === 'mythique' || r === 'commun') expect(vus.has(p.id), p.nom).toBe(true);
    }
  });

  it('donne 6 % d’objets par carte, pack muté ou non, et aucun dans un pack de rareté', () => {
    const raretes = new Map([...paysJson, ...capitalesJson].map((p) => [p.id, rareteDe(p.pouvoir, p.defense)]));
    const vus = { mute: { objets: 0, total: 0 }, normal: { objets: 0, total: 0 } };
    for (let i = 0; i < 20_000; i++) {
      const { cartes, mutation } = tirerPack(10);
      const v = vus[mutation ? 'mute' : 'normal'];
      v.total += cartes.length;
      v.objets += cartes.filter(estCarteObjet).length;
      if (mutation) expect(cartes.every((c) => estCarteObjet(c) || raretes.get(c) === mutation)).toBe(true);
    }
    expect(CHANCE_OBJET).toBe(6);
    for (const v of Object.values(vus)) expect(Math.abs(v.objets / v.total - 0.06)).toBeLessThan(5 * Math.sqrt((0.06 * 0.94) / v.total));
    expect(tirerPack(1000, { rarete: 'rare' }).cartes.some(estCarteObjet)).toBe(false);
  });

  it('donne un entier uniforme dans [0, n)', () => {
    const compte = new Array(7).fill(0);
    for (let i = 0; i < 7000; i++) compte[entierAleatoire(7)]++;
    for (const c of compte) expect(c).toBeGreaterThan(800);
    expect(() => entierAleatoire(0)).toThrow();
  });
});
