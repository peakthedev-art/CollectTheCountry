/** Nouveautés de la 1.4.0 : cartes Nouvel An et Banque en combat, puzzle, mesures des nouveaux succès. */
import { expect, it } from 'vitest';
import { commencer, creerPartie, utiliserObjet, type Partie } from '@/features/jeu/moteur';
import { controlerSecrete } from '../../api/_lib/secrete';
import { relierPack } from '../../api/_lib/ouverture';
import { CARTES_CONTINENT, PAYS, piecesDe, PUZZLES } from '@/entities/pays';
import { CATEGORIES_SUCCES, mesurer } from '@/entities/marche/succes';
import { articleParId, BAREME_TROPHEES, explicationsGain, piecesParSurvivante, survivantesDe } from '@/entities/marche/catalogue';
import { coutCarte } from '@/entities/joueur/deck';
import { controlerParties } from '../../api/_lib/victoire';
import { signer } from '../../api/_lib/hmac';
import { controlerNiveaux, terminerNiveau } from '../../api/_lib/campagne';
import { badgesAReclamer } from '@/entities/joueur/succes';
import { DONNEES_INITIALES } from '@/entities/joueur/store';
import { piecesNiveau, recompenseNiveau } from '@/entities/marche/campagne';
import { adversaireClasse } from '@/features/jeu/adversaireClasse';
import { adversaireDuNiveau } from '@/features/jeu/campagne';
import type { Historique, Niveau } from '@/shared/evenements';

const VIDE: Historique = {
  recyclages: [], achats: [], recompenses: [], victoires: [], defaites: [], niveaux: [], succes: [], route: [], ameliorations: [], quetes: [],
};
const CURIEUX = { prenom: false, apropos: false, themes: false, decor: false };
const date = '2026-12-25T12:00:00.000Z';
const AVANT = '2026-12-24T12:00:00.000Z';

function enJeu(objet: 'S3' | 'S4'): Partie {
  // Une carte continent d'ailleurs : elle ne renforce pas ces pays.
  const ailleurs = CARTES_CONTINENT.find((c) => ![PAYS[0]!.continent, PAYS[1]!.continent].includes(c.continent))!;
  const p = creerPartie([PAYS[0]!, PAYS[1]!, ailleurs], [PAYS[2]!, PAYS[3]!], 0, { joueur: [objet], bot: [] });
  const cote = p.cotes.joueur;
  const [a, b, continent] = cote.main;
  return {
    ...p,
    phase: 'jeu',
    cotes: { ...p.cotes, joueur: { ...cote, eclairs: 10, main: [b!], attaquants: [a!], defenseurs: [continent!] } },
  };
}

it('Nouvel An : +50 d’attaque aux cartes du plateau, ni à la main ni aux continents', () => {
  const avant = enJeu('S3');
  const { joueur } = utiliserObjet(avant, 'joueur', 'S3').cotes;
  expect(joueur.attaquants[0]!.pouvoir).toBe(avant.cotes.joueur.attaquants[0]!.pouvoir + 50);
  expect(joueur.main[0]!.pouvoir).toBe(avant.cotes.joueur.main[0]!.pouvoir);
  expect(joueur.defenseurs[0]!.pouvoir).toBe(0);
  expect(joueur.eclairs).toBe(6);
});

it('Banque : retenue pour la fin du combat', () => {
  const avant = enJeu('S4');
  expect(avant.cotes.joueur.banque).toBe(false);
  expect(utiliserObjet(avant, 'joueur', 'S4').cotes.joueur.banque).toBe(true);
});

it('puzzles : 25 et 49 pièces, numéros tous différents, un pack ne passe pas pour l’autre', () => {
  expect(PUZZLES.map((p) => piecesDe(p).length).sort()).toEqual([25, 49]);
  expect(new Set(PUZZLES.flatMap(piecesDe).map((p) => p.id)).size).toBe(74);
  expect(articleParId('pack-nouvel-an')).toMatchObject({ prix: 1000, cartes: 2 });
  const o = { id: 'x', date, cartes: ['N01', 'N02'] };
  const relier = (pack: string) => relierPack(pack, 'x', date, new Map([['x', o]]), new Set());
  expect(relier('pack-noel')).toBe(true);
  expect(relier('pack-nouvel-an')).toBe(false);
  expect(relier('super-pack')).toBe(false);
});

it('cartes en vie déduites des pièces, doublées ou d’ancien barème', () => {
  expect([1, 2, 3, 4, 5].map((n) => survivantesDe({ date, pieces: 240 * n }))).toEqual([1, 2, 3, 4, 5]);
  expect([1, 2, 3, 4, 5].map((n) => survivantesDe({ date, pieces: 480 * n, banque: true }))).toEqual([1, 2, 3, 4, 5]);
  expect([1, 2, 3, 4, 5].map((n) => survivantesDe({ date: AVANT, pieces: 300 * n }))).toEqual([1, 2, 3, 4, 5]);
  expect(survivantesDe({ date: AVANT, pieces: 3000, banque: true })).toBe(5);
  expect(survivantesDe({ date: AVANT, pieces: 1000 })).toBe(5);
  expect(survivantesDe({ date: AVANT, pieces: 800 })).toBe(4);
});

it('Tour du monde : tous les pays d’un continent, et sa carte continent', () => {
  const oceanie = PAYS.filter((p) => p.continent === 'oceanie').map((p) => p.id);
  const tours = (cartes: string[]) => mesurer([{ id: 'x', date, cartes }], VIDE, CURIEUX, PAYS).tours;
  expect(tours(oceanie)).toBe(0);
  expect(tours([...oceanie.slice(1), 'continent-oceanie'])).toBe(0);
  expect(tours([...oceanie, 'continent-oceanie'])).toBe(1);
  expect(tours([...PAYS.map((p) => p.id), ...CARTES_CONTINENT.map((c) => c.id)])).toBe(6);
});

it('16 succès, dont les packs existent tous', () => {
  expect(CATEGORIES_SUCCES).toHaveLength(16);
  for (const p of CATEGORIES_SUCCES.flatMap((c) => c.paliers)) if (p.gain.pack) expect(articleParId(p.gain.pack)?.type).toBe('pack');
});

it('export : Banque une seule fois, et seulement après l’avoir obtenue', () => {
  const carte = (id: string) => ({ id, date, cartes: ['S4'] });
  const niveau = (debut: string) => ({ id: 'n', date: debut, partie: 'p', debut, niveau: 1, pieces: 2, ouverture: null, banque: true as const, sig: '' });
  const controle = (o: ReturnType<typeof carte>[], debut: string) => controlerSecrete(o, { ...VIDE, niveaux: [niveau(debut)] }, new Set());
  expect(controle([carte('a')], '2026-12-25T13:00:00.000Z')).toBeNull();
  expect(controle([carte('a')], '2026-12-25T11:00:00.000Z')).not.toBeNull();
  expect(controle([], '2026-12-25T13:00:00.000Z')).not.toBeNull();
  expect(controle([carte('a'), carte('b')], '2026-12-25T13:00:00.000Z')).not.toBeNull();
});

/** Historique d'un joueur qui a déjà tout fait, à cette date. */
function toutFait(quand: string): Historique {
  const e = (id: string) => ({ id, date: quand, sig: '' });
  const suite = (n: number) => Array.from({ length: n }, (_, i) => i);
  return {
    ...VIDE,
    recyclages: suite(4000).map((i) => ({ ...e(`r${i}`), ouverture: `o${i}`, index: 0, pays: '001', pieces: 1 })),
    recompenses: suite(365).map((i) => ({ ...e(`j${i}`), jour: `jour-${i}`, lot: 'x', pieces: 1, ouverture: null })),
    victoires: suite(100).map((i) => ({ ...e(`v${i}`), partie: `p${i}`, debut: quand, ouverture: 'x', pieces: quand < date ? 1500 : 1200 })),
    niveaux: suite(50).map((i) => ({ ...e(`n${i}`), partie: `c${i}`, debut: quand, niveau: i + 1, pieces: 1, ouverture: null, etoiles: 3 })),
    ameliorations: suite(45).map((i) => ({ ...e(`a${i}`), objet: `O${(i % 9) + 1}`, etoiles: Math.floor(i / 9) + 1, prix: 0, cartes: [] })),
    quetes: suite(200).map((i) => ({ ...e(`q${i}`), jour: `jour-${i}`, quete: 'x', pieces: 1, ouverture: null })),
  };
}
const TOUTES = [...PAYS, ...CARTES_CONTINENT].map((c) => c.id);
const NOUVEAUX = CATEGORIES_SUCCES.filter((c) => c.depuis140);

it('les nouveaux succès, sauf Perfectionniste, partent de zéro : rien à débloquer avec ce qui a été fait avant', () => {
  expect(NOUVEAUX.map((c) => c.id)).toEqual(['assidu', 'fidele', 'intouchable', 'recycleur', 'forgeron', 'tour-du-monde']);
  const avant = mesurer([{ id: 'x', date: AVANT, cartes: TOUTES }], toutFait(AVANT), CURIEUX, PAYS);
  const apres = mesurer([{ id: 'x', date, cartes: TOUTES }], toutFait(date), CURIEUX, PAYS);
  for (const c of NOUVEAUX) {
    expect(avant[c.paliers[0].mesure], c.id).toBe(0);
    expect(apres[c.paliers[3].mesure], c.id).toBeGreaterThanOrEqual(c.paliers[3].seuil);
  }
  // Les étoiles de campagne déjà gagnées comptent.
  expect(avant.etoiles).toBe(150);
  // Et pas de pastille : seuls les anciens succès peuvent être à réclamer.
  const anciens = CATEGORIES_SUCCES.filter((c) => !c.depuis140);
  const joueur = { ...DONNEES_INITIALES, ...toutFait(AVANT), ouvertures: [{ id: 'x', date: AVANT, cartes: TOUTES, sig: '' }] };
  expect(badgesAReclamer(joueur)).toBe(anciens.filter((c) => avant[c.paliers[0].mesure] >= c.paliers[0].seuil).length);
});

it('nouveaux succès encore possibles à qui avait commencé : continent fini après, dernière étoile d’objet', () => {
  const oceanie = PAYS.filter((p) => p.continent === 'oceanie').map((p) => p.id);
  const debut = { id: 'x', date: AVANT, cartes: oceanie };
  expect(mesurer([debut, { id: 'y', date, cartes: ['continent-oceanie'] }], VIDE, CURIEUX, PAYS).tours).toBe(1);
  const h = toutFait(AVANT);
  const derniere = { ...h.ameliorations.at(-1)!, date };
  expect(mesurer([], { ...h, ameliorations: [...h.ameliorations.slice(0, -1), derniere] }, CURIEUX, PAYS).etoilesObjets).toBe(45);
  expect(mesurer([], { ...h, ameliorations: [...h.ameliorations.slice(1, -1), derniere] }, CURIEUX, PAYS).etoilesObjets).toBe(1);
});

it('campagne : niveau à 3 étoiles rejoué refusé, anciennes victoires (tarif d’avant, rejouées en 1.4.0) acceptées à l’export', async () => {
  const CLE = 'cle-de-test-suffisamment-longue-pour-hmac';
  const ancien: Niveau = { id: 'a', date: AVANT, partie: 'p0', debut: '2026-12-24T11:00:00.000Z', niveau: 1, pieces: 175, ouverture: null, etoiles: 3 };
  const niveaux = [{ ...ancien, sig: await signer(CLE, 'niveau', ancien) }];
  const jouer = async (partie: string, etoiles: number) => {
    const jeton = { id: partie, date: '2026-12-25T11:50:00.000Z', niveau: 1 };
    const corps = { partie: { ...jeton, sig: await signer(CLE, 'niveau-partie', jeton) }, etoiles, niveaux };
    return terminerNiveau({ cle: CLE, corps, maintenant: Date.parse(date), heure: date });
  };
  expect(await jouer('p3', 3)).toMatchObject({ ok: false });
  const rejouee = { ...niveaux[0]!, id: 'b', date, partie: 'p1', debut: '2026-12-25T11:50:00.000Z', pieces: 0 };
  niveaux.push(rejouee);
  expect(mesurer([], { ...VIDE, niveaux }, CURIEUX, PAYS).etoiles).toBe(3);
  expect(controlerNiveaux(niveaux, new Map(), new Set())).toBeNull();
  expect(controlerNiveaux([niveaux[0]!, { ...rejouee, pieces: 175 }], new Map(), new Set())).not.toBeNull();
  expect(controlerNiveaux([...niveaux, { ...rejouee, partie: 'p2' }], new Map(), new Set())).not.toBeNull();
  // Une étoile gagnée avant, les autres au nouveau tarif.
  const [un, trois] = [
    { ...niveaux[0]!, etoiles: 1, pieces: 115 },
    { ...rejouee, etoiles: 3, pieces: recompenseNiveau(1, 3, 1).pieces },
  ];
  expect(controlerNiveaux([un, trois], new Map(), new Set())).toBeNull();
  expect(controlerNiveaux([un, { ...trois, pieces: trois.pieces + 5 }], new Map(), new Set())).not.toBeNull();
  expect(piecesNiveau(1, 1)).toBe(140);
  expect(piecesNiveau(50, 3)).toBe(2295);
});

it('objets des bots : de plus en plus d’étoiles', () => {
  expect([0, 300, 600, 1000, 1500, 2250, 5000].map((t) => adversaireClasse(t).etoilesObjets)).toEqual([0, 1, 2, 3, 4, 5, 5]);
  expect([0, 1000, 1500, 2000, 2500, 5000].map((t) => adversaireClasse(t).eclairs)).toEqual([0, 0, 1, 2, 3, 3]);
  expect([0, 400, 1000, 1750, 2500].map((t) => adversaireClasse(t).strategie.calcul)).toEqual([0, 1, 2, 3, 4]);
  expect([1, 10, 11, 20, 21, 30, 31, 40, 41, 46, 50].map((n) => adversaireDuNiveau(n).etoilesObjets)).toEqual([0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 5]);
  expect([1, 10, 11, 20, 21, 50].map((n) => adversaireDuNiveau(n).objetsMax)).toEqual([0, 0, 1, 1, 2, 2]);
  expect([10, 20, 50].map((n) => adversaireDuNiveau(n).eclairs)).toEqual([0, 1, 3]);
});

it('éclairs de départ : 5 pour le premier, 7 pour le second', () => {
  const pays = PAYS.filter((p) => coutCarte(p) <= 2).slice(0, 4);
  const p = creerPartie(pays.slice(0, 2), pays.slice(2, 4));
  const [d, a] = p.cotes.joueur.main;
  const eclairs = (alea: number) => {
    const { joueur, bot } = commencer(p, d!.uid, a!.uid, () => alea).cotes;
    return [joueur.eclairs, bot.eclairs];
  };
  expect(eclairs(0)).toEqual([5, 7]);
  expect(eclairs(0.9)).toEqual([7, 5]);
});

it('plus de trophées, plus de pièces : chaque gain n’a qu’une explication parmi les tarifs actuels', () => {
  expect([0, 299, 300, 999, 1000, 2499, 2500, 9000].map(piecesParSurvivante)).toEqual([240, 240, 270, 310, 350, 430, 470, 470]);
  const gains = BAREME_TROPHEES.flatMap((b) => [1, 2, 3, 4, 5].map((n) => ({ n, depuis: b.depuis, pieces: b.pieces * n })));
  expect(new Set(gains.map((g) => g.pieces)).size).toBe(gains.length);
  for (const g of gains) {
    expect(explicationsGain({ date, pieces: g.pieces })[0]).toEqual({ enVie: g.n, depuis: g.depuis });
    expect(survivantesDe({ date, pieces: g.pieces * 2, banque: true })).toBe(g.n);
  }
});

it('export : un tarif n’est accepté que si les trophées l’avaient ouvert', () => {
  const jour = (i: number) => new Date(Date.parse(date) + i * 3_600_000).toISOString();
  const partie = (i: number, pieces: number) => ({
    id: `v${i}`, partie: `p${i}`, debut: jour(i), date: new Date(Date.parse(jour(i)) + 60_000).toISOString(), ouverture: `o${i}`, pieces, trophees: 15, sig: 'x',
  });
  const controle = (pieces: number[]) => {
    const victoires = pieces.map((p, i) => partie(i, p));
    const ouvertures = new Map(victoires.map((v) => [v.ouverture, { id: v.ouverture, date: v.date, cartes: ['FR', 'FR', 'FR', 'FR', 'FR'] }]));
    return controlerParties(victoires, [], ouvertures, new Set());
  };
  const vingt = Array.from({ length: 20 }, () => 1200);
  expect(controle([...vingt, 1350])).toBeNull();
  expect(controle([...vingt.slice(1), 1350])).not.toBeNull();
  expect(controle([...vingt, 1550])).not.toBeNull();
});
