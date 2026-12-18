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
