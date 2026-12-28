/**
 * Préférences et progression annexe du joueur, exportées depuis la version 9 du fichier. Partagé avec api/
 * (imports en .js) : lecture stricte et recopie dans un ordre fixe, car le fichier est écrit octet pour octet.
 * Les identifiants (cartes, décorations) ne sont pas contrôlés ici : le site ignore ceux qu'il ne connaît pas.
 */
import { instant } from './evenements.js';

export type Preferences = {
  decks: string[][];
  deckActif: number;
  objetsChoisis: string[];
  skinPack: string | null;
  fondSite: string | null;
  sons: boolean;
  albumVu: string | null;
  decouvertes: { apropos: boolean; decor: boolean; themes: ('sombre' | 'clair')[] };
  guideVu: boolean;
  /** Skin de cartes ; absent des fichiers d'avant la version 12. */
  skinCarte?: string | null;
  /** Objets choisis pour la campagne (null : les mêmes que contre le bot) ; absent avant la version 13. */
  objetsCampagne?: string[] | null;
  /** Comme `albumVu`, pour l'album des capitales ; absent avant la version 13. */
  capitalesVues?: string | null;
};

/** Nombre de decks, et cartes par deck au plus (5 tant que la 6e n'est pas débloquée, voir entities/marche/trophees). */
export const NOMBRE_DECKS = 3;
export const CARTES_DECK_MAX = 6;
const OBJETS_MAX = 3;
const LONGUEUR_ID = 40;

const estId = (v: unknown): v is string => typeof v === 'string' && v.length <= LONGUEUR_ID;
const idOuNull = (v: unknown): v is string | null => v === null || estId(v);
const listeIds = (v: unknown, max: number): v is string[] =>
  Array.isArray(v) && v.length <= max && v.every(estId) && new Set(v).size === v.length;

/** Lit les préférences : null si un seul champ manque ou n'a pas la bonne forme. */
export function lirePreferences(v: unknown): Preferences | null {
  if (typeof v !== 'object' || v === null) return null;
  const p = v as Record<string, unknown>;
  const d = p.decouvertes as Record<string, unknown> | null;
  if (
    !Array.isArray(p.decks) ||
    p.decks.length !== NOMBRE_DECKS ||
    !p.decks.every((x): x is string[] => listeIds(x, CARTES_DECK_MAX)) ||
    !Number.isInteger(p.deckActif) ||
    (p.deckActif as number) < 0 ||
    (p.deckActif as number) >= NOMBRE_DECKS ||
    !listeIds(p.objetsChoisis, OBJETS_MAX) ||
    !idOuNull(p.skinPack) ||
    !idOuNull(p.fondSite) ||
    typeof p.sons !== 'boolean' ||
    (p.albumVu !== null && !instant(p.albumVu)) ||
    typeof p.guideVu !== 'boolean' ||
    (p.skinCarte !== undefined && !idOuNull(p.skinCarte)) ||
    (p.objetsCampagne !== undefined && p.objetsCampagne !== null && !listeIds(p.objetsCampagne, OBJETS_MAX)) ||
    (p.capitalesVues !== undefined && p.capitalesVues !== null && !instant(p.capitalesVues)) ||
    typeof d !== 'object' ||
    d === null ||
    typeof d.apropos !== 'boolean' ||
    typeof d.decor !== 'boolean' ||
    !Array.isArray(d.themes)
  ) {
    return null;
  }
  const themes = d.themes as unknown[];
  return {
    decks: p.decks.map((x) => [...x]),
    deckActif: p.deckActif as number,
    objetsChoisis: [...p.objetsChoisis],
    skinPack: p.skinPack,
    fondSite: p.fondSite,
    sons: p.sons,
    albumVu: p.albumVu as string | null,
    decouvertes: {
      apropos: d.apropos,
      decor: d.decor,
      themes: (['sombre', 'clair'] as const).filter((t) => themes.includes(t)),
    },
    guideVu: p.guideVu,
    ...(p.skinCarte !== undefined && { skinCarte: p.skinCarte as string | null }),
    ...(p.objetsCampagne !== undefined && { objetsCampagne: p.objetsCampagne && [...(p.objetsCampagne as string[])] }),
    ...(p.capitalesVues !== undefined && { capitalesVues: p.capitalesVues as string | null }),
  };
}
