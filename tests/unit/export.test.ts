import { describe, expect, it } from 'vitest';
import { traiter } from '../../api/jeu';
import { signer } from '../../api/_lib/hmac';
import { lireFichier } from '@/shared/signature/fichier';
import { rejouerHistorique } from '@/shared/packs';

const CLE = 'cle-de-test';
// Après DEBUT_CONTROLE_RYTHME : avant cette date, le rythme des packs n'est pas contrôlé.
const T0 = Date.parse('2026-12-28T10:00:00.000Z');
const MIN = 60_000;
const iso = (t: number) => new Date(t).toISOString();

const PREFERENCES = {
  decks: [[], [], []],
  deckActif: 0,
  objetsChoisis: [],
  skinPack: null,
  fondSite: null,
  sons: true,
  albumVu: null,
  decouvertes: { apropos: false, decor: false, themes: [] },
  guideVu: false,
};

async function appel(corps: Record<string, unknown>, maintenant: number) {
  const r = await traiter(
    new Request('http://localhost/api/jeu', { method: 'POST', body: JSON.stringify({ preferences: PREFERENCES, ...corps }) }),
    CLE,
    () => maintenant,
  );
  return { statut: r.status, corps: (await r.json()) as Record<string, unknown> };
}

async function ouverture(n: number, t: number) {
  const contenu = { id: n.toString(16).padStart(12, '0'), date: iso(t), cartes: ['001', '002', '003'] };
  return { ...contenu, sig: await signer(CLE, 'ouverture', contenu) };
}

async function packs(reserve: number, depuis: number) {
  const etat = { reserve, depuis: iso(depuis) };
  return { ...etat, sig: await signer(CLE, 'packs', etat) };
}

/** Historique légitime : 5 packs d'un coup, puis 1 toutes les 10 minutes. */
async function historiqueLegitime() {
  const ouvertures = [];
  for (let i = 0; i < 5; i++) ouvertures.push(await ouverture(i + 1, T0 + i * 1000));
  ouvertures.push(await ouverture(6, T0 + 10 * MIN));
  const fin = rejouerHistorique(ouvertures.map((o) => o.date));
  if (fin === null || fin === 'vide') throw new Error('historique de test invalide');
  return { ouvertures, packs: { ...fin, sig: await signer(CLE, 'packs', fin) } };
}

async function verifier(texte: string, maintenant: number) {
  const lecture = await lireFichier(texte);
  if (!lecture.ok) return false;
  const r = await appel({ action: 'verifier', empreinte: lecture.empreinte, signature: lecture.signature }, maintenant);
  return r.corps.valide === true;
}

describe('rythme des packs', () => {
  it('accepte 5 packs d’avance puis 1 toutes les 10 minutes', () => {
    const dates = [0, 1, 2, 3, 4].map((i) => iso(T0 + i)).concat(iso(T0 + 10 * MIN));
    expect(rejouerHistorique(dates)).not.toBeNull();
  });

  it('refuse un 6e pack sans attendre', () => {
    expect(rejouerHistorique([0, 1, 2, 3, 4, 5].map((i) => iso(T0 + i)))).toBeNull();
  });
});

describe('export et import signés', () => {
  it('un fichier exporté s’importe', async () => {
    const h = await historiqueLegitime();
    const r = await appel({ action: 'exporter', profil: { prenom: 'Zoé', theme: 'clair' }, ...h }, T0 + 11 * MIN);
    expect(r.statut).toBe(200);
    expect(await verifier(r.corps.fichier as string, T0 + 20 * MIN)).toBe(true);
  });

  it('le même fichier modifié d’un seul caractère est refusé', async () => {
    const h = await historiqueLegitime();
    const r = await appel({ action: 'exporter', profil: { prenom: 'Zoé', theme: 'clair' }, ...h }, T0 + 11 * MIN);
    const texte = r.corps.fichier as string;
    const modifs = [
      texte.replace('"prenom": "Zoé"', '"prenom": "Zoe"'),
      texte.replace('"reserve": ', '"reserve":  '),
      texte.replace('"001"', '"191"'),
      texte.replace(/"signature": "(.)/, (_, c: string) => `"signature": "${c === 'A' ? 'B' : 'A'}`),
      texte.trimEnd(),
    ];
    for (const m of modifs) {
      expect(m).not.toBe(texte);
      expect(await verifier(m, T0 + 20 * MIN)).toBe(false);
    }
  });

  it('des données modifiées ou incohérentes s’exportent, et le fichier s’importe', async () => {
    const ouvertures = [];
    for (let i = 0; i < 8; i++) ouvertures.push(await ouverture(i + 1, T0 + i * 1000));
    ouvertures[0] = { ...ouvertures[0]!, cartes: ['191', '192', '193'] };
    const niveau = { id: 'n', date: iso(T0), partie: 'p', debut: iso(T0), niveau: 9, pieces: 99_999, ouverture: null, etoiles: 3, sig: 'fausse' };
    const r = await appel(
      { action: 'exporter', profil: { prenom: '', theme: 'sombre' }, packs: { ...(await packs(4, T0)), reserve: 5 }, ouvertures, niveaux: [niveau] },
      T0 + MIN,
    );
    expect(r.statut).toBe(200);
    expect(await verifier(r.corps.fichier as string, T0 + 20 * MIN)).toBe(true);
  });

  it('un niveau modifié ne bloque pas un badge de succès', async () => {
    const etat = await packs(5, T0);
    const niveau = { id: 'n', date: iso(T0), partie: 'p', debut: iso(T0), niveau: 1, pieces: 1_000_000, ouverture: null, etoiles: 3, sig: 'fausse' };
    const r = await appel({ action: 'succes', categorie: 'banquier', palier: 1, packs: etat, ouvertures: [], niveaux: [niveau] }, T0 + MIN);
    expect(r.statut).toBe(200);
  });
});
