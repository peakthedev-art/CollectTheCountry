/**
 * Sauvegarde complète : un joueur qui a tout fait (par le vrai serveur et le vrai store) exporte, efface,
 * réimporte, et retrouve tout. Puis chaque champ du fichier est falsifié : tout doit être refusé.
 */
import { piecesParSurvivante } from '@/entities/marche/catalogue';
import { tropheesJoueur } from '@/entities/marche/trophees';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { traiter } from '../../api/jeu';
import { signer } from '../../api/_lib/hmac';
import * as api from '@/entities/joueur/api';
import * as store from '@/entities/joueur/store';
import { cartesObtenues, soldePieces } from '@/entities/joueur/collection';
import { lotsDeRecyclage } from '@/entities/joueur/recyclage';
import { CATEGORIES_SUCCES } from '@/entities/marche/succes';
import { FONDS, SKINS, SKINS_CARTES } from '@/entities/marche';
import { quetesDuJour } from '@/entities/marche/quetes';
import { jourDe } from '@/entities/marche/recompenses';
import { PALIERS_ROUTE } from '@/entities/marche/route';
import { CARTES_OBJET } from '@/entities/pays/objets';
import { ecrireFichier, empreinteFichier, lireFichier, type ContenuFichier } from '@/shared/signature/fichier';

const CLE = 'cle-de-test';
const MIN = 60_000;
type Json = Record<string, unknown>;

function faussesDonneesNavigateur() {
  const memoire = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => memoire.get(k) ?? null,
    setItem: (k: string, v: string) => void memoire.set(k, v),
    removeItem: (k: string) => void memoire.delete(k),
  });
  vi.stubGlobal('fetch', (_: string, options: RequestInit) =>
    traiter(new Request('http://localhost/api/jeu', { method: 'POST', body: options.body }), CLE, Date.now),
  );
}

const avancer = (ms: number) => vi.setSystemTime(Date.now() + ms);
/** Une action refusée parce que l'objectif n'est pas atteint n'est pas une erreur ici. */
async function tenter(action: () => Promise<void>): Promise<void> {
  try {
    await action();
  } catch (e) {
    if (!(e instanceof api.ErreurJeu) || !['pas-atteint', 'doublons', 'solde', 'maximum'].includes(e.code)) throw e;
  }
}

async function acheter(article: string) {
  avancer(1000);
  const r = await api.demanderAchat(article);
  store.enregistrer('achats', r.achat, r.ouverture);
}

async function jouerUneJournee(combats: number) {
  await tenter(async () => {
    const r = await api.demanderRecompense();
    store.enregistrer('recompenses', r.recompense, r.ouverture);
  });
  for (let i = 0; i < 5; i++) {
    const etat = store.obtenirDonnees().packs!;
    const r = await api.demanderOuverture(etat);
    store.enregistrerOuverture(r.ouverture, r.packs, etat);
    avancer(11 * MIN);
  }
  for (let i = 0; i < combats; i++) {
    const { partie } = await api.demanderPartie();
    avancer(MIN);
    if (i === 0) store.enregistrer('defaites', (await api.demanderDefaite(partie, { perdues: 3, adversesVivantes: 1 })).defaite);
    else {
      const { victoires, defaites } = store.obtenirDonnees();
      const tarif = piecesParSurvivante(tropheesJoueur(victoires, defaites));
      const r = await api.demanderVictoire(partie, { cartes: 5, survivantes: 5, battues: 5, banque: i % 2 === 1 });
      expect(r.victoire.pieces).toBe(5 * tarif * (i % 2 === 1 ? 2 : 1));
      store.enregistrer('victoires', r.victoire, r.ouverture);
    }
  }
  for (const q of quetesDuJour(jourDe(Date.now()))) {
    avancer(1000);
    await tenter(async () => {
      const r = await api.demanderQuete(q.id);
      store.enregistrer('quetes', r.quete, r.ouverture);
    });
  }
}

async function toutFaire() {
  store.definirPacks((await api.demanderNouveauJoueur()).packs);
  store.modifierProfil({ prenom: 'Zoé "🌍" \\', theme: 'clair' });
  store.enregistrerCarte((await api.demanderSecrete('S4')).ouverture);
  store.enregistrerCarte((await api.demanderSecrete('S4')).ouverture);
  expect(store.obtenirDonnees().ouvertures).toHaveLength(1);
  avancer(1000);
  for (let jour = 0; jour < 10; jour++) {
    await jouerUneJournee(30);
    vi.setSystemTime(Date.parse(jourDe(Date.now())) + 32 * 60 * MIN);
  }
  for (let n = 1; n <= 10; n++) {
    for (const etoiles of n === 1 ? [1, 3] : [2]) {
      const { partie } = await api.demanderDebutNiveau(n);
      avancer(MIN);
      const r = await api.demanderNiveau(partie, etoiles, n % 2 === 0);
      store.enregistrer('niveaux', r.niveau, r.ouverture);
    }
  }
  for (const p of PALIERS_ROUTE) {
    avancer(1000);
    await tenter(async () => {
      const r = await api.demanderPalier(p.seuil);
      store.enregistrer('route', r.palier, r.ouverture);
    });
  }
  await acheter(SKINS.find((s) => s.prix > 0)!.id);
  await acheter(FONDS.find((f) => f.prix > 0)!.id);
  await acheter(SKINS_CARTES.find((s) => s.prix > 0)!.id);
  const avantCadeau = soldePieces(store.obtenirDonnees());
  // Offre retirée du Marché : refusée aux autres, mais toujours reconnue chez ceux qui l'ont prise.
  await expect(api.demanderAchat('cadeau-pieces')).rejects.toMatchObject({ code: 'article' });
  const cadeau = { id: 'abcdefabcdef', date: new Date().toISOString(), article: 'cadeau-pieces', prix: 0, ouverture: null, pieces: 15_000 };
  store.enregistrer('achats', { ...cadeau, sig: await signer(CLE, 'achat', cadeau) });
  expect(soldePieces(store.obtenirDonnees())).toBe(avantCadeau + 15_000);
  // Offres de Noël et des bêta-testeurs, retirées : refusées, mais reconnues chez ceux qui les ont prises.
  for (const [id, article, pieces] of [['abcdefabcde1', 'fond-noel', 15_000], ['abcdefabcde2', 'fond-beta', undefined]] as const) {
    await expect(api.demanderAchat(article)).rejects.toMatchObject({ code: 'article' });
    const achat = { id, date: new Date().toISOString(), article, prix: 0, ouverture: null, ...(pieces !== undefined && { pieces }) };
    store.enregistrer('achats', { ...achat, sig: await signer(CLE, 'achat', achat) });
  }
  expect(soldePieces(store.obtenirDonnees())).toBe(avantCadeau + 30_000);
  await expect(api.demanderAchat('fond-uni')).rejects.toMatchObject({ code: 'article' });
  await expect(api.demanderAchat('pack-noel')).rejects.toMatchObject({ code: 'article' });
  // Pack de Noël acheté avant son retrait.
  const ouverture = { id: 'abcdefabcde3', date: new Date().toISOString(), cartes: ['N01', 'N02'] };
  const achatNoel = { id: 'abcdefabcde4', date: ouverture.date, article: 'pack-noel', prix: 1500, ouverture: ouverture.id };
  store.enregistrer('achats', { ...achatNoel, sig: await signer(CLE, 'achat', achatNoel) }, { ...ouverture, sig: await signer(CLE, 'ouverture', ouverture) });
  await acheter('pack-nouvel-an');
  await acheter('pack-continent');
  await acheter('pack-objets');
  while (soldePieces(store.obtenirDonnees()) > 60_000) await acheter('mega-pack');

  // Recyclage et étoiles, entremêlés.
  const doublons = () => {
    const d = store.obtenirDonnees();
    return cartesObtenues(d.ouvertures, d.recyclages, d.ameliorations).filter((c) => c.doublon);
  };
  avancer(1000);
  for (const lot of lotsDeRecyclage(doublons().slice(0, 40))) {
    store.enregistrerRecyclages((await api.demanderRecyclage(lot)).recyclages);
  }
  for (const o of CARTES_OBJET) {
    for (let i = 0; i < 5; i++) {
      avancer(1000);
      await tenter(async () => {
        expect(store.enregistrerAmelioration((await api.demanderAmelioration(o.id)).amelioration)).toBe(true);
      });
    }
  }
  avancer(1000);
  for (const lot of lotsDeRecyclage(doublons().slice(-30))) {
    store.enregistrerRecyclages((await api.demanderRecyclage(lot)).recyclages);
  }

  store.noterDecouverte('apropos');
  store.noterDecouverte('decor');
  store.noterTheme('sombre');
  store.noterTheme('clair');
  for (const c of CATEGORIES_SUCCES) {
    for (let palier = 1; palier <= 4; palier++) {
      avancer(1000);
      try {
        const r = await api.demanderSucces(c.id, palier);
        store.enregistrer('succes', r.succes, r.ouverture);
      } catch (e) {
        if (!(e instanceof api.ErreurJeu) || e.code !== 'pas-atteint') throw e;
        break;
      }
    }
  }
  avancer(1000);
  await tenter(async () => store.enregistrerCarte((await api.demanderSecrete('S2')).ouverture));

  // Préférences : toutes différentes des valeurs de départ.
  store.choisirSkinPack(SKINS.find((s) => s.prix > 0)!.id);
  store.choisirFondSite(FONDS.find((f) => f.prix > 0)!.id);
  store.choisirSkinCarte(SKINS_CARTES.find((s) => s.prix > 0)!.id);
  store.choisirDeck(2);
  store.basculerObjet('O2', [], 2, false);
  store.basculerObjet('O4', ['O2'], 2, false);
  store.basculerObjet('O1', ['O2', 'O4'], 2, true);
  store.definirDeck(0, ['001', '002']);
  store.definirDeck(2, ['003']);
  store.activerSons(false);
  store.noterGuide(true);
  store.marquerAlbumVu(new Date().toISOString());
  store.marquerAlbumVu(new Date().toISOString(), 'capitalesVues');
  // Défaite que la connexion a empêché d'enregistrer.
  store.noterPartieEnCours({ jeton: (await api.demanderPartie()).partie, perdues: 3, adversesVivantes: 2, finie: true });
}

/** Le serveur range chaque liste par date puis identifiant : l'ordre d'événements de la même milliseconde peut changer. */
function rangees(d: store.DonneesJoueur): Json {
  type Evenement = { date: string; id: string };
  const signee = (v: unknown): v is Evenement[] => Array.isArray(v) && typeof (v[0] as Evenement | undefined)?.date === 'string';
  const cle = (e: Evenement) => `${e.date} ${e.id}`;
  return Object.fromEntries(
    Object.entries(d).map(([k, v]) => [k, signee(v) ? [...v].sort((a, b) => (cle(a) < cle(b) ? -1 : 1)) : v]),
  );
}

let fichier = '';
let avant: store.DonneesJoueur;

/** Fichier lu par le site, puis signature vérifiée par le serveur, comme à l'import. */
async function accepte(texte: string): Promise<boolean> {
  const lu = await lireFichier(texte);
  return lu.ok && (await api.demanderVerification(lu.empreinte, lu.signature)).valide;
}

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.parse('2027-01-04T09:00:00.000Z'));
  faussesDonneesNavigateur();
  await toutFaire();
  avant = store.obtenirDonnees();
  fichier = (await api.demanderExport()).fichier;
}, 240_000);

afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('sauvegarde complète', () => {
  it('le joueur de test a des données partout (sinon le test ne prouverait rien)', () => {
    const vides = Object.entries(avant).filter(
      ([cle, v]) => JSON.stringify(v) === JSON.stringify(store.DONNEES_INITIALES[cle as keyof store.DonneesJoueur]),
    );
    expect(vides.map(([cle]) => cle)).toEqual([]);
    console.log(
      Object.entries(avant).map(([cle, v]) => `${cle}: ${Array.isArray(v) ? v.length : 'ok'}`).join(', '),
      `| carte secrète: ${avant.ouvertures.some((o) => o.cartes.includes('S2'))}`,
      `| ${Math.round(fichier.length / 1024)} Ko`,
    );
  });

  it('chaque donnée du joueur est dans le fichier', () => {
    const brut = JSON.parse(fichier) as Json;
    const presentes = new Set([...Object.keys(brut), ...Object.keys(brut.preferences as Json)]);
    expect(Object.keys(store.DONNEES_INITIALES).filter((cle) => !presentes.has(cle))).toEqual([]);
  });

  it('effacer puis importer redonne exactement les mêmes données', async () => {
    store.effacerDonnees();
    expect(store.obtenirDonnees()).toEqual(store.DONNEES_INITIALES);
    expect(await accepte(fichier)).toBe(true);
    const lu = await lireFichier(fichier);
    if (!lu.ok) throw new Error(lu.raison);
    store.remplacerDonnees(lu.contenu);
    expect(rangees(store.obtenirDonnees())).toEqual(rangees(avant));
    // Relu depuis le stockage, comme après un rechargement de la page.
    expect(rangees(store.lireDonnees(localStorage.getItem('pays-collection')))).toEqual(rangees(avant));
    expect(soldePieces(store.obtenirDonnees())).toBe(soldePieces(avant));
    // Et on peut réexporter : le même fichier au même instant.
    expect((await api.demanderExport()).fichier).toBe(fichier);
  });

  it('un fichier d’une version précédente s’importe encore', async () => {
    const lu = await lireFichier(fichier);
    if (!lu.ok) throw new Error(lu.raison);
    for (const version of [1, 5, 8, 9, 10, 11, 12]) {
      const avantSkins = { ...lu.contenu.preferences! };
      delete avantSkins.objetsCampagne;
      delete avantSkins.capitalesVues;
      const avant13 = { ...avantSkins };
      delete avantSkins.skinCarte;
      const ancien: ContenuFichier = { ...lu.contenu, version, preferences: version < 12 ? avantSkins : avant13 };
      const signature = await signer(CLE, 'fichier', { empreinte: await empreinteFichier(ancien) });
      expect(await accepte(ecrireFichier(ancien, signature)), `version ${version}`).toBe(true);
    }
  });
});

type Chemin = (string | number)[];

/** Chemins à falsifier : pour chaque liste, son premier, son milieu et son dernier élément, et tous leurs champs. */
function chemins(v: unknown, chemin: Chemin = []): Chemin[] {
  if (Array.isArray(v)) {
    const rangs = [...new Set([0, Math.floor(v.length / 2), v.length - 1])].filter((i) => i >= 0 && i < v.length);
    return rangs.flatMap((i) => [[...chemin, i], ...chemins(v[i], [...chemin, i])]);
  }
  if (typeof v === 'object' && v !== null) return Object.keys(v).flatMap((k) => [[...chemin, k], ...chemins((v as Json)[k], [...chemin, k])]);
  return [];
}

function autreValeur(v: unknown): unknown {
  if (typeof v === 'number') return v + 1;
  if (typeof v === 'boolean') return !v;
  if (typeof v === 'string') return v === '' ? 'x' : (v.startsWith('1') ? '2' : '1') + v.slice(1);
  if (v === null) return 'x';
  if (Array.isArray(v)) return v.length > 0 ? v.slice(0, -1) : ['001'];
  return {};
}

const parentDe = (racine: Json, chemin: Chemin) => chemin.slice(0, -1).reduce<unknown>((o, k) => (o as Json)[k], racine) as Json;
const ecrire = (o: unknown) => JSON.stringify(o, null, 2) + '\n';

describe('fichier falsifié', () => {
  it('chaque champ modifié, retiré ou ajouté est refusé', async () => {
    const original = JSON.parse(fichier) as Json;
    expect(ecrire(original)).toBe(fichier);
    const acceptes: string[] = [];
    let essais = 0;
    for (const chemin of chemins(original)) {
      const cle = chemin.at(-1)!;
      for (const [nom, falsifier] of [
        ['modifié', (p: Json) => (p[cle] = autreValeur(p[cle]))],
        ['retiré', (p: Json) => (Array.isArray(p) ? p.splice(cle as number, 1) : delete p[cle])],
        ['ajouté', (p: Json) => (Array.isArray(p) ? p.splice(cle as number, 0, p[cle]) : (p[`${cle}2`] = 1))],
      ] as [string, (p: Json) => void][]) {
        const copie = structuredClone(original);
        falsifier(parentDe(copie, chemin));
        essais += 1;
        if (await accepte(ecrire(copie))) acceptes.push(`${chemin.join('.')} ${nom}`);
      }
    }
    console.log(`${essais} falsifications de champs`);
    expect(acceptes).toEqual([]);
  }, 600_000);

  it('un caractère changé, retiré ou ajouté n’importe où est refusé', async () => {
    const acceptes: number[] = [];
    const essais = 1500;
    for (let i = 0; i < essais; i++) {
      const rang = Math.floor((i / essais) * fichier.length);
      const c = fichier[rang]!;
      const remplace = [c === '1' ? '2' : '1', '', `${c} `][i % 3]!;
      if (await accepte(fichier.slice(0, rang) + remplace + fichier.slice(rang + 1))) acceptes.push(rang);
    }
    expect(acceptes).toEqual([]);
  }, 600_000);

  it('la signature du serveur change avec chaque champ du contenu', async () => {
    const { signature, ...contenu } = JSON.parse(fichier) as Json & { signature: string };
    const signatures = new Set([signature]);
    let essais = 0;
    // Au premier niveau et dans les préférences, le profil et un événement de chaque liste.
    for (const chemin of chemins(contenu)) {
      const copie = structuredClone(contenu);
      const p = parentDe(copie, chemin);
      const cle = chemin.at(-1)!;
      const valeur = p[cle];
      // Seulement les valeurs simples : une liste entière est déjà couverte par ses éléments. `application` est fixe.
      if (typeof valeur === 'object' && valeur !== null) continue;
      p[cle] = autreValeur(valeur);
      const faux = copie as unknown as ContenuFichier;
      if (faux.version !== contenu.version) continue;
      essais += 1;
      signatures.add(await signer(CLE, 'fichier', { empreinte: await empreinteFichier(faux) }));
    }
    console.log(`${essais} contenus différents, ${signatures.size} signatures différentes`);
    expect(signatures.size).toBe(essais + 1);
  }, 600_000);

  it('la signature d’un autre export ou d’une autre clé ne marche pas', async () => {
    const lu = await lireFichier(fichier);
    if (!lu.ok) throw new Error(lu.raison);
    const faux = { ...lu.contenu, profil: { ...lu.contenu.profil, prenom: 'Triche' } };
    expect(await accepte(ecrireFichier(faux, lu.signature))).toBe(false);
    expect(await accepte(ecrireFichier(faux, await signer('autre-cle', 'fichier', { empreinte: await empreinteFichier(faux) })))).toBe(false);
  });

  it('clé en double, espaces, ordre des clés ou texte ajouté : refusé', async () => {
    const o = JSON.parse(fichier) as Json;
    for (const t of [
      fichier.replace('"version": ', '"version": 1,\n  "version": '),
      JSON.stringify(o),
      fichier.trimEnd(),
      `${fichier}\n`,
      `\uFEFF${fichier}`,
      ecrire(Object.fromEntries(Object.entries(o).reverse())),
    ]) {
      expect(await accepte(t)).toBe(false);
    }
  });
});
