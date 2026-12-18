import { describe, expect, it } from 'vitest';
import { DONNEES_INITIALES, lireDonnees } from '@/entities/joueur/store';

describe('lecture des données du joueur', () => {
  it('retombe sur les valeurs par défaut si rien ou illisible', () => {
    expect(lireDonnees(null)).toEqual(DONNEES_INITIALES);
    expect(lireDonnees('{pas du json')).toEqual(DONNEES_INITIALES);
    expect(lireDonnees('42')).toEqual(DONNEES_INITIALES);
  });

  it('garde le profil et normalise le thème', () => {
    expect(lireDonnees(JSON.stringify({ profil: { prenom: 'Zoé', theme: 'clair' } })).profil).toEqual({
      prenom: 'Zoé',
      theme: 'clair',
    });
    expect(lireDonnees(JSON.stringify({ profil: { theme: 'rose' } })).profil.theme).toBe('sombre');
  });
});

describe('lecture des packs et ouvertures', () => {
  it('écarte les ouvertures mal formées', () => {
    const d = lireDonnees(
      JSON.stringify({
        packs: { reserve: 3, depuis: '2026-12-18T10:00:00.000Z', sig: 's' },
        ouvertures: [{ id: 'a', date: '2026-12-18T10:00:00.000Z', cartes: ['112'], sig: 's' }, { id: 'b' }, null],
      }),
    );
    expect(d.packs?.reserve).toBe(3);
    expect(d.ouvertures).toHaveLength(1);
  });
});
