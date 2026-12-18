import { describe, expect, it } from 'vitest';
import { traiter } from '../../api/jeu';
import { verifier } from '../../api/_lib/hmac';

const CLE = 'cle-de-test';
const HEURE = new Date('2026-12-18T10:00:00.000Z');
const horloge = () => HEURE;

function post(corps: unknown): Request {
  return new Request('http://localhost/api/jeu', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof corps === 'string' ? corps : JSON.stringify(corps),
  });
}

describe('api/jeu', () => {
  it('répond à GET quand la clé est configurée', async () => {
    const reponse = await traiter(new Request('http://localhost/api/jeu'), CLE, horloge);
    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({
      application: 'collect-the-country',
      version: 1,
      pret: true,
      heure: HEURE.toISOString(),
    });
  });

  it('répond 503 sans clé, sans rien signer', async () => {
    const reponse = await traiter(post({ action: 'nouveau' }), undefined, horloge);
    expect(reponse.status).toBe(503);
  });

  it('donne à un nouveau joueur une réserve pleine signée à l’heure du serveur', async () => {
    const reponse = await traiter(post({ action: 'nouveau' }), CLE, horloge);
    expect(reponse.status).toBe(200);
    const { packs } = (await reponse.json()) as { packs: { reserve: number; depuis: string; sig: string } };
    expect(packs.reserve).toBe(5);
    expect(packs.depuis).toBe(HEURE.toISOString());
    expect(await verifier(CLE, 'packs', { reserve: packs.reserve, depuis: packs.depuis }, packs.sig)).toBe(true);
  });

  it('refuse un corps invalide, une action inconnue et les autres méthodes', async () => {
    expect((await traiter(post('pas du json'), CLE, horloge)).status).toBe(400);
    expect((await traiter(post([1, 2]), CLE, horloge)).status).toBe(400);
    expect((await traiter(post({ action: 'tricher' }), CLE, horloge)).status).toBe(400);
    expect((await traiter(new Request('http://localhost/api/jeu', { method: 'PUT' }), CLE, horloge)).status).toBe(405);
  });
});
