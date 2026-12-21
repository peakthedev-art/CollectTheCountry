import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import {
  adresse,
  INTROUVABLE,
  NOM_SITE,
  PAGES,
  robots,
  SITE,
  titreComplet,
  type PageReferencee,
} from '../src/app/referencement.ts';

const IMAGE = `${SITE}/partage.png`;
const html = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Données structurées (schema.org) : nom du site et fiche du jeu. */
const DONNEES = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE}/#site`, name: NOM_SITE, url: `${SITE}/`, inLanguage: 'fr' },
    {
      '@type': ['VideoGame', 'WebApplication'],
      name: NOM_SITE,
      url: `${SITE}/`,
      description: PAGES[0]!.description,
      image: IMAGE,
      inLanguage: 'fr',
      genre: ['Jeu de cartes à collectionner', 'Jeu éducatif', 'Géographie'],
      gamePlatform: 'Navigateur web',
      applicationCategory: 'GameApplication',
      operatingSystem: 'Tous',
      playMode: 'https://schema.org/SinglePlayer',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      isPartOf: { '@id': `${SITE}/#site` },
    },
  ],
};

/** Balises d'en-tête d'une page. */
function balises(p: PageReferencee): string {
  const titre = html(titreComplet(p));
  const description = html(p.description);
  const lignes = [
    `<title>${titre}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="${robots(p)}" />`,
    `<link rel="canonical" href="${adresse(p)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${NOM_SITE}" />`,
    `<meta property="og:locale" content="fr_FR" />`,
    `<meta property="og:title" content="${titre}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${adresse(p)}" />`,
    `<meta property="og:image" content="${IMAGE}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${NOM_SITE}, le jeu de cartes des pays du monde" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ];
  if (p.chemin === '/') {
    lignes.push(`<script type="application/ld+json">${JSON.stringify(DONNEES).replace(/</g, '\\u003c')}</script>`);
  }
  return lignes.join('\n    ');
}

const REPERE = '<!--referencement-->';

/**
 * Pose les balises de l'accueil dans index.html, puis, au build, écrit un HTML par page (les robots
 * et les aperçus de liens n'exécutent pas tous le JavaScript), 404.html, sitemap.xml et robots.txt.
 */
export function referencement(): Plugin {
  const accueil = balises(PAGES[0]!);
  return {
    name: 'referencement',
    transformIndexHtml: { order: 'post', handler: (source) => source.replace(REPERE, () => accueil) },
    writeBundle(options) {
      const dist = options.dir;
      if (!dist) return;
      const modele = readFileSync(join(dist, 'index.html'), 'utf8');
      if (!modele.includes(accueil)) throw new Error('Balises de référencement absentes de index.html');
      const page = (p: PageReferencee) => modele.replace(accueil, () => balises(p));
      for (const p of PAGES.slice(1)) {
        mkdirSync(join(dist, p.chemin), { recursive: true });
        writeFileSync(join(dist, p.chemin, 'index.html'), page(p));
      }
      writeFileSync(join(dist, '404.html'), page(INTROUVABLE).replace(/\n\s*<link rel="canonical"[^>]*>/, ''));
      const urls = PAGES.filter((p) => !p.privee).map((p) => `  <url><loc>${adresse(p)}</loc></url>`);
      writeFileSync(
        join(dist, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
      );
      writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
    },
  };
}
