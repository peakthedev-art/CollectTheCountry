/**
 * Référencement : titre, description et adresse officielle de chaque page.
 * Sert deux fois : au build (vite.config.ts écrit un HTML par page, le sitemap et robots.txt)
 * et dans le navigateur, quand on change de page (useReferencement).
 */
export const SITE = 'https://collect-the-country.vercel.app';
export const NOM_SITE = 'Collect The Country';

export type PageReferencee = {
  chemin: string;
  titre: string;
  description: string;
  /** Page personnelle (collection, profil…) : vide pour Google, donc hors de l'index. */
  privee?: boolean;
};

export const PAGES: readonly PageReferencee[] = [
  {
    chemin: '/',
    titre: 'Collect The Country : jeu de cartes gratuit des pays du monde',
    description:
      'Ouvrez des packs gratuits, collectionnez les cartes des 197 pays du monde et de leurs capitales, remplissez votre album et affrontez le bot. Sans compte ni téléchargement.',
  },
  {
    chemin: '/album',
    titre: 'Album des pays du monde, continent par continent',
    description:
      'L’album de Collect The Country : une page par continent, les cartes des 197 pays avec leur drapeau et leur capitale, et une carte qui se colorie.',
  },
  {
    chemin: '/jouer',
    titre: 'Jouer : combats de cartes contre le bot',
    description:
      'Composez votre deck, placez attaquants et défenseurs, utilisez vos objets et battez le bot. Une campagne de 50 niveaux vous attend.',
  },
  {
    chemin: '/marche',
    titre: 'Marché : packs de cartes et décorations',
    description:
      'Dépensez les pièces gagnées en jouant : packs classiques, packs de rareté, packs continent, décorations et fonds du site. Aucun achat en argent réel.',
  },
  {
    chemin: '/quetes',
    titre: 'Quêtes du jour',
    description: 'Trois quêtes par jour, de la plus facile à la plus difficile, avec des pièces et des packs à gagner dans Collect The Country.',
  },
  {
    chemin: '/succes',
    titre: 'Succès et récompenses',
    description: 'Tous les succès de Collect The Country, leurs défis et les récompenses à débloquer en collectionnant les pays du monde.',
  },
  {
    chemin: '/probabilites',
    titre: 'Probabilités des packs et des raretés',
    description:
      'Toutes les chances du jeu, en clair : raretés des cartes, mutation des packs, objets, coffre du jour et dégâts en combat.',
  },
  {
    chemin: '/a-propos',
    titre: 'À propos, sources et licences',
    description: 'D’où viennent les données, les drapeaux et les cartes de Collect The Country, et sous quelles licences ils sont utilisés.',
  },
  {
    chemin: '/mises-a-jour',
    titre: 'Mises à jour : toutes les nouveautés, version par version',
    description: 'Ce qui a changé dans Collect The Country depuis la version 1.0.0 : nouveautés, améliorations, équilibrage, corrections et retraits.',
  },
  { chemin: '/trophees', titre: 'Route des trophées', description: 'Vos trophées et les récompenses à chaque palier, de 10 à 5 000.', privee: true },
  { chemin: '/cartes', titre: 'Mes cartes', description: 'Vos cartes de pays, à trier, agrandir ou recycler.', privee: true },
  { chemin: '/profil', titre: 'Profil', description: 'Votre profil de joueur, vos réglages et la sauvegarde de votre collection.', privee: true },
];

export const INTROUVABLE: PageReferencee = {
  chemin: '/404',
  titre: 'Page introuvable',
  description: 'Cette page n’existe pas dans l’atlas.',
  privee: true,
};

export const pageDe = (chemin: string): PageReferencee =>
  PAGES.find((p) => p.chemin === (chemin.replace(/\/+$/, '') || '/')) ?? INTROUVABLE;

export const titreComplet = (p: PageReferencee): string => (p.chemin === '/' ? p.titre : `${p.titre} | ${NOM_SITE}`);
export const adresse = (p: PageReferencee): string => (p.chemin === '/' ? `${SITE}/` : SITE + p.chemin);
export const robots = (p: PageReferencee): string => (p.privee ? 'noindex, follow' : 'index, follow, max-image-preview:large');
