import { describe, expect, it } from 'vitest';
import { traiter } from '../../api/jeu';
import { signer, verifier } from '../../api/_lib/hmac';
import paysJson from '../../src/data/pays.json' with { type: 'json' };

const CLE = 'cle-de-test';
const T0 = Date.parse('2026-12-18T10:00:00.000Z');
const MIN = 60_000;
const ids = new Set(paysJson.map((p) => p.id));

type Packs = { reserve: number; depuis: string; sig: string };
type Ouverture = { id: string; date: string; cartes: string[]; sig: string };

function post(corps: unknown): Request {
  return new Request('http://localhost/api/jeu', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof corps === 'string' ? corps : JSON.stringify(corps),
  });
}

async function etatSigne(reserve: number, depuis: number): Promise<Packs> {
  const etat = { reserve, depuis: new Date(depuis).toISOString() };
  return { ...etat, sig: await signer(CLE, 'packs', etat) };
}

async function ouvrir(packs: unknown, maintenant: number, extra: Record<string, unknown> = {}) {
  const reponse = await traiter(post({ action: 'ouvrir', packs, ...extra }), CLE, () => maintenant);
  return { statut: reponse.status, corps: (await reponse.json()) as { ouverture: Ouverture; packs: Packs; code?: string; prochain?: string } };
}

describe('api/jeu : socle', () => {
  it('répond à GET quand la clé est configurée', async () => {
    const reponse = await traiter(new Request('http://localhost/api/jeu'), CLE, () => T0);
    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toMatchObject({ application: 'collect-the-country', pret: true, heure: '2026-12-18T10:00:00.000Z' });
  });

  it('répond 503 sans clé', async () => {
    expect((await traiter(post({ action: 'nouveau' }), undefined, () => T0)).status).toBe(503);
  });

  it('donne à un nouveau joueur 5 packs signés à l’heure du serveur', async () => {
    const reponse = await traiter(post({ action: 'nouveau' }), CLE, () => T0);
    const { packs } = (await reponse.json()) as { packs: Packs };
    expect(packs.reserve).toBe(5);
    expect(packs.depuis).toBe('2026-12-18T10:00:00.000Z');
    expect(await verifier(CLE, 'packs', { reserve: 5, depuis: packs.depuis }, packs.sig)).toBe(true);
  });

  it('refuse un corps invalide, une action inconnue et les autres méthodes', async () => {
    expect((await traiter(post('pas du json'), CLE, () => T0)).status).toBe(400);
    expect((await traiter(post([1, 2]), CLE, () => T0)).status).toBe(400);
    expect((await traiter(post({ action: 'tricher' }), CLE, () => T0)).status).toBe(400);
    expect((await traiter(new Request('http://localhost/api/jeu', { method: 'PUT' }), CLE, () => T0)).status).toBe(405);
  });
});

describe('api/jeu : ouvrir', () => {
  it('tire 3 cartes existantes et signe l’ouverture et la nouvelle réserve', async () => {
    const { statut, corps } = await ouvrir(await etatSigne(5, T0), T0);
    expect(statut).toBe(200);
    const { ouverture, packs } = corps;
    expect(ouverture.cartes).toHaveLength(3);
    for (const c of ouverture.cartes) expect(ids.has(c)).toBe(true);
    expect(ouverture.date).toBe(new Date(T0).toISOString());
    expect(ouverture.id).toMatch(/^[0-9a-f]{12}$/);
    const { sig, ...contenu } = ouverture;
    expect(await verifier(CLE, 'ouverture', contenu, sig)).toBe(true);
    expect(packs.reserve).toBe(4);
    expect(await verifier(CLE, 'packs', { reserve: packs.reserve, depuis: packs.depuis }, packs.sig)).toBe(true);
  });

  it('refuse quand la réserve est vide et donne l’heure du prochain pack', async () => {
    const { statut, corps } = await ouvrir(await etatSigne(0, T0), T0 + 5 * MIN);
    expect(statut).toBe(409);
    expect(corps.code).toBe('aucun-pack');
    expect(corps.prochain).toBe(new Date(T0 + 10 * MIN).toISOString());
  });

  it('changer l’heure de l’ordinateur ne donne aucun pack : seule l’heure du serveur compte', async () => {
    const etat = await etatSigne(0, T0);
    const { statut } = await ouvrir(etat, T0 + 5 * MIN, {
      heure: new Date(T0 + 1000 * MIN).toISOString(),
      maintenant: T0 + 1000 * MIN,
    });
    expect(statut).toBe(409);
  });

  it('refuse un état modifié (réserve gonflée, date reculée, signature d’un autre type)', async () => {
    const etat = await etatSigne(1, T0);
    expect((await ouvrir({ ...etat, reserve: 5 }, T0)).statut).toBe(403);
    expect((await ouvrir({ ...etat, depuis: new Date(T0 - 100 * MIN).toISOString() }, T0)).statut).toBe(403);
    const sigOuverture = await signer(CLE, 'ouverture', { reserve: 1, depuis: etat.depuis });
    expect((await ouvrir({ ...etat, sig: sigOuverture }, T0)).statut).toBe(403);
    expect((await ouvrir({ reserve: 6, depuis: etat.depuis, sig: etat.sig }, T0)).statut).toBe(400);
  });

  it('ne stocke jamais de 6e pack : réserve pleine depuis longtemps → 4 et minuteur relancé', async () => {
    const { corps } = await ouvrir(await etatSigne(5, T0), T0 + 600 * MIN);
    expect(corps.packs.reserve).toBe(4);
    expect(corps.packs.depuis).toBe(new Date(T0 + 600 * MIN).toISOString());
  });

  it('enchaîne 5 ouvertures puis refuse, et rend un pack 10 minutes plus tard', async () => {
    let packs: Packs = await etatSigne(5, T0);
    for (let i = 0; i < 5; i++) {
      const r = await ouvrir(packs, T0 + i * 1000);
      expect(r.statut).toBe(200);
      packs = r.corps.packs;
    }
    expect(packs.reserve).toBe(0);
    expect((await ouvrir(packs, T0 + 9 * MIN)).statut).toBe(409);
    expect((await ouvrir(packs, T0 + 10 * MIN)).statut).toBe(200);
  });
});
