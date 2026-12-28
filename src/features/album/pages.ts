import { CAPITALES, CARTES_CONTINENT, CARTES_OBJET, CONTINENTS, estCarteObjet, estCarteSpeciale, PAYS, type CarteObjet, type Continent, type Pays } from '@/entities/pays';

const CASES_PAR_PAGE = 9;

export type PageAlbum =
  | { type: 'sommaire' }
  | { type: 'intro'; continent: Continent }
  | { type: 'cases'; continent: Continent; pays: Pays[]; rang: number; nombre: number }
  | { type: 'introObjets' }
  | { type: 'objets'; objets: CarteObjet[]; rang: number }
  | { type: 'introSpeciales' }
  | { type: 'speciales' }
  | { type: 'blanche' };

/** Album principal (pays, continents, objets) ou album des capitales. */
export type NomLivre = 'cartes' | 'capitales';

/** Une vue = ce qui est visible d'un coup : 1 page sur téléphone, 2 en double page. */
export type Vue = PageAlbum[];

/**
 * Pages du livre. En double page, chaque section commence sur une page de gauche
 * (pages blanches ajoutées) ; sur téléphone, aucune page blanche.
 */
export function construireVues(double: boolean, livre: NomLivre = 'cartes'): Vue[] {
  const pages: PageAlbum[] = double ? [{ type: 'blanche' }, { type: 'sommaire' }] : [{ type: 'sommaire' }];
  for (const { id } of CONTINENTS) {
    if (double && pages.length % 2 === 1) pages.push({ type: 'blanche' });
    pages.push({ type: 'intro', continent: id });
    // Rangés par numéro croissant : chaque pays garde sa case fixe.
    const pays = (livre === 'capitales' ? CAPITALES : PAYS).filter((p) => p.continent === id).sort((a, b) => a.id.localeCompare(b.id));
    const nombre = Math.ceil(pays.length / CASES_PAR_PAGE);
    for (let i = 0; i < nombre; i++) {
      pages.push({ type: 'cases', continent: id, pays: pays.slice(i * CASES_PAR_PAGE, (i + 1) * CASES_PAR_PAGE), rang: i + 1, nombre });
    }
  }
  if (livre === 'cartes') ajouterFin(pages, double);
  if (!double) return pages.map((p) => [p]);
  if (pages.length % 2 === 1) pages.push({ type: 'blanche' });
  const vues: Vue[] = [];
  for (let i = 0; i < pages.length; i += 2) vues.push([pages[i]!, pages[i + 1]!]);
  return vues;
}

function ajouterFin(pages: PageAlbum[], double: boolean): void {
  // Fin de l'album : les cartes objets, puis les cartes spéciales.
  if (double && pages.length % 2 === 1) pages.push({ type: 'blanche' });
  pages.push({ type: 'introObjets' });
  for (let i = 0; i * CASES_PAR_PAGE < CARTES_OBJET.length; i++) {
    pages.push({ type: 'objets', objets: CARTES_OBJET.slice(i * CASES_PAR_PAGE, (i + 1) * CASES_PAR_PAGE), rang: i + 1 });
  }
  if (double && pages.length % 2 === 1) pages.push({ type: 'blanche' });
  pages.push({ type: 'introSpeciales' }, { type: 'speciales' });
}

export function vueDeCarte(vues: Vue[], paysId: string): number {
  const continent = CARTES_CONTINENT.find((c) => c.id === paysId);
  if (continent) return vueDeContinent(vues, continent.continent);
  if (estCarteObjet(paysId)) return Math.max(0, vues.findIndex((v) => v.some((p) => p.type === 'objets' && p.objets.some((o) => o.id === paysId))));
  if (estCarteSpeciale(paysId)) return Math.max(0, vues.findIndex((v) => v.some((p) => p.type === 'speciales')));
  const i = vues.findIndex((v) => v.some((p) => p.type === 'cases' && p.pays.some((x) => x.id === paysId)));
  return Math.max(0, i);
}

function vueDeContinent(vues: Vue[], continent: Continent): number {
  const i = vues.findIndex((v) => v.some((p) => p.type === 'intro' && p.continent === continent));
  return Math.max(0, i);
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
