/** Libre échange : la carte adverse arrive sans les bonus de ses objets ni de son continent. */
import { expect, it } from 'vitest';
import { apercuObjet, creerPartie, utiliserObjet, type Partie } from '@/features/jeu/moteur';
import { PAYS } from '@/entities/pays';

function enJeu(changer: (c: Partie['cotes']['bot']['main'][number]) => void): Partie {
  const p = creerPartie([PAYS[0]!, PAYS[1]!], [PAYS[2]!, PAYS[3]!], { joueur: ['O7'], bot: [] }, { joueur: { O7: 5 }, bot: {} });
  const { joueur, bot } = p.cotes;
  changer(bot.main[0]!);
  return {
    ...p,
    phase: 'jeu',
    tour: 'joueur',
    cotes: {
      joueur: { ...joueur, eclairs: 10, main: [joueur.main[1]!], attaquants: [joueur.main[0]!] },
      bot: { ...bot, main: [bot.main[1]!], attaquants: [bot.main[0]!] },
    },
  };
}

function echanger(p: Partie) {
  const mienne = p.cotes.joueur.attaquants[0]!.uid;
  const sienne = p.cotes.bot.attaquants[0]!;
  const apercu = apercuObjet(p, 'O7', sienne, mienne)!;
  const prise = utiliserObjet(p, 'joueur', 'O7', { carte: mienne, autre: sienne.uid }).cotes.joueur.attaquants[0]!;
  expect(prise.uid).toBe(sienne.uid);
  expect(apercu).toMatchObject({ apres: prise.defense, max: prise.defenseMax });
  return { prise, sienne };
}

it('retire l’attaque et la défense données par des objets', () => {
  const { prise } = echanger(
    enJeu((c) => {
      c.pouvoir += 60;
      c.defense += 80;
      c.defenseMax += 80;
    }),
  );
  expect(prise).toMatchObject({ pouvoir: prise.pouvoirBase, defense: prise.defenseBase, defenseMax: prise.defenseBase });
});

it('retire aussi le renfort de son continent, sans détruire la carte', () => {
  const { prise } = echanger(
    enJeu((c) => {
      c.renfort = { pouvoir: 20, defense: 20 };
      c.pouvoir += 20;
      c.defenseMax += 20;
      c.defense = 10;
    }),
  );
  expect(prise).toMatchObject({ pouvoir: prise.pouvoirBase, defense: 10, defenseMax: prise.defenseBase, renfort: null });
});

it('sans bonus, garde les dégâts déjà reçus', () => {
  const { prise } = echanger(
    enJeu((c) => {
      c.defense = 7;
    }),
  );
  expect(prise).toMatchObject({ pouvoir: prise.pouvoirBase, defense: 7 });
});
