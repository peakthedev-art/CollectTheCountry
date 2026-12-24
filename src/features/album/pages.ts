import { CARTES_CONTINENT, CONTINENTS, estCarteObjet, estCarteSpeciale, PAYS, type Continent, type Pays } from '@/entities/pays';

const CASES_PAR_PAGE = 9;

export type PageAlbum =
  | { type: 'sommaire' }
  | { type: 'intro'; continent: Continent }
  | { type: 'cases'; continent: Continent; pays: Pays[]; rang: number; nombre: number }
  | { type: 'introObjets' }
  | { type: 'objets' }
  | { type: 'introSpeciales' }
  | { type: 'speciales' }
  | { type: 'blanche' };

/** Une vue = ce qui est visible d'un coup : 1 page sur téléphone, 2 en double page. */
export type Vue = PageAlbum[];

/**
 * Pages du livre. En double page, chaque section commence sur une page de gauche
 * (pages blanches ajoutées) ; sur téléphone, aucune page blanche.
 */
export function construireVues(double: boolean): Vue[] {
  const pages: PageAlbum[] = double ? [{ type: 'blanche' }, { type: 'sommaire' }] : [{ type: 'sommaire' }];
  for (const { id } of CONTINENTS) {
    if (double && pages.length % 2 === 1) pages.push({ type: 'blanche' });
    pages.push({ type: 'intro', continent: id });
    // Rangés par numéro croissant : chaque pays garde sa case fixe.
    const pays = PAYS.filter((p) => p.continent === id).sort((a, b) => a.id.localeCompare(b.id));
    const nombre = Math.ceil(pays.length / CASES_PAR_PAGE);
    for (let i = 0; i < nombre; i++) {
      pages.push({ type: 'cases', continent: id, pays: pays.slice(i * CASES_PAR_PAGE, (i + 1) * CASES_PAR_PAGE), rang: i + 1, nombre });
    }
  }
  // Fin de l'album : les cartes objets, puis les cartes spéciales.
  if (double && pages.length % 2 === 1) pages.push({ type: 'blanche' });
  pages.push({ type: 'introObjets' }, { type: 'objets' }, { type: 'introSpeciales' }, { type: 'speciales' });
  if (!double) return pages.map((p) => [p]);
  const vues: Vue[] = [];
  for (let i = 0; i < pages.length; i += 2) vues.push([pages[i]!, pages[i + 1]!]);
  return vues;
}

export function vueDeCarte(vues: Vue[], paysId: string): number {
  const continent = CARTES_CONTINENT.find((c) => c.id === paysId);
  if (continent) return vueDeContinent(vues, continent.continent);
  if (estCarteObjet(paysId)) return Math.max(0, vues.findIndex((v) => v.some((p) => p.type === 'objets')));
  if (estCarteSpeciale(paysId)) return Math.max(0, vues.findIndex((v) => v.some((p) => p.type === 'speciales')));
  const i = vues.findIndex((v) => v.some((p) => p.type === 'cases' && p.pays.some((x) => x.id === paysId)));
  return Math.max(0, i);
}

export function vueDeContinent(vues: Vue[], continent: Continent): number {
  const i = vues.findIndex((v) => v.some((p) => p.type === 'intro' && p.continent === continent));
  return Math.max(0, i);
}

export function vueDesObjets(vues: Vue[]): number {
  return Math.max(0, vues.findIndex((v) => v.some((p) => p.type === 'introObjets')));
}

export function vueDesSpeciales(vues: Vue[]): number {
  return Math.max(0, vues.findIndex((v) => v.some((p) => p.type === 'introSpeciales')));
}

/** Section de l'album (onglet actif) à laquelle appartient une vue. */
export function sectionDeVue(vue: Vue | undefined): Continent | 'objets' | 'speciales' | 'sommaire' {
  for (const p of vue ?? []) {
    if (p.type === 'intro' || p.type === 'cases') return p.continent;
    if (p.type === 'introObjets' || p.type === 'objets') return 'objets';
    if (p.type === 'introSpeciales' || p.type === 'speciales') return 'speciales';
  }
  return 'sommaire';
}
