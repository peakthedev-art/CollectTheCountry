/** Défaite contre le bot perdue sans connexion : gardée, puis enregistrée une seule fois au retour du réseau. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { traiter } from '../../api/jeu';
import * as api from '@/entities/joueur/api';
import { defaiteARenvoyer, envoyerDefaite, solderPartieAbandonnee } from '@/entities/joueur/defaites';
import * as store from '@/entities/joueur/store';

const HEURE = 3_600_000;
let enLigne = true;

beforeEach(() => {
  enLigne = true;
  vi.useFakeTimers({ now: Date.parse('2026-12-28T10:00:00.000Z') });
  const memoire = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => memoire.get(k) ?? null,
    setItem: (k: string, v: string) => void memoire.set(k, v),
    removeItem: (k: string) => void memoire.delete(k),
  });
  vi.stubGlobal('fetch', (_: string, options: RequestInit) =>
    enLigne
      ? traiter(new Request('http://localhost/api/jeu', { method: 'POST', body: options.body }), 'cle-de-test', Date.now)
      : Promise.reject(new TypeError('réseau')),
  );
  store.effacerDonnees();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('sans connexion, la défaite attend puis s’enregistre une fois, même le lendemain', async () => {
  const { partie } = await api.demanderPartie();
  enLigne = false;
  expect(await envoyerDefaite(partie, 3, 2)).toBe(false);
  expect(store.obtenirDonnees().partieEnCours).toMatchObject({ perdues: 3, adversesVivantes: 2, finie: true });
  expect(defaiteARenvoyer()).toBe(true);
  expect(await solderPartieAbandonnee()).toBeNull();
  expect(defaiteARenvoyer()).toBe(true);

  vi.setSystemTime(Date.now() + 24 * HEURE);
  enLigne = true;
  expect(await solderPartieAbandonnee()).toMatchObject({ trophees: -7 });
  await envoyerDefaite(partie, 3, 2);
  expect(store.obtenirDonnees().defaites).toHaveLength(1);
  expect(store.obtenirDonnees().partieEnCours).toBeNull();
});

it('une défaite refusée pour de bon ne bloque pas les parties suivantes', async () => {
  const { partie } = await api.demanderPartie();
  expect(await envoyerDefaite({ ...partie, sig: 'A'.repeat(43) }, 3, 2)).toBe(true);
  expect(store.obtenirDonnees().partieEnCours).toBeNull();
});
