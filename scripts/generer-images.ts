/**
 * Fabrique les images du logo à partir de src/shared/Logo.tsx : favicon.svg, icônes (PNG, ICO) et image de partage.
 * À relancer après un changement de logo : node scripts/generer-images.ts (demande Google Chrome).
 */
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

// Vite sait lire le composant React ; le dessin n'existe ainsi qu'à un seul endroit.
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { Logo } = (await vite.ssrLoadModule('/src/shared/Logo.tsx')) as { Logo: FunctionComponent };
await vite.close();
const logo = renderToStaticMarkup(createElement(Logo)).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
writeFileSync('public/favicon.svg', `${logo}\n`);

const police = readFileSync(
  'node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
).toString('base64');
const FOND = '#18211c';

const navigateur = await chromium.launch({ channel: 'chrome' });

async function image(largeur: number, hauteur: number, corps: string, transparent = false): Promise<Buffer> {
  const page = await navigateur.newPage({ viewport: { width: largeur, height: hauteur } });
  await page.setContent(`<style>
    @font-face { font-family: Titre; src: url(data:font/woff2;base64,${police}); font-weight: 200 800; }
    * { margin: 0; box-sizing: border-box; }
    body { width: ${largeur}px; height: ${hauteur}px; font-family: Titre; ${transparent ? '' : `background: ${FOND};`} }
    svg { display: block; }
  </style>${corps}`);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const png = await page.screenshot({ omitBackground: transparent });
  await page.close();
  return png;
}

/** Icône carrée : logo sur fond plein, avec une marge (iOS et Android découpent les coins). */
const icone = (taille: number) =>
  image(taille, taille, `<div style="padding:${taille * 0.13}px">${logo}</div>`);

writeFileSync('public/apple-touch-icon.png', await icone(180));
writeFileSync('public/icone-192.png', await icone(192));
writeFileSync('public/icone-512.png', await icone(512));

// favicon.ico : un seul PNG de 48 px dans l'enveloppe ICO.
const petit = await image(48, 48, logo, true);
const entete = Buffer.alloc(22);
entete.writeUInt16LE(1, 2);
entete.writeUInt16LE(1, 4);
entete.writeUInt8(48, 6);
entete.writeUInt8(48, 7);
entete.writeUInt16LE(1, 10);
entete.writeUInt16LE(32, 12);
entete.writeUInt32LE(petit.length, 14);
entete.writeUInt32LE(22, 18);
writeFileSync('public/favicon.ico', Buffer.concat([entete, petit]));

writeFileSync(
  'public/partage.png',
  await image(
    1200,
    630,
    `<div style="display:flex;align-items:center;gap:70px;height:100%;padding:0 80px;color:#f1eee3">
      <div style="width:380px;flex:none">${logo}</div>
      <div>
        <p style="font-size:46px;font-weight:600;color:#aab3a6">Collect the</p>
        <p style="font-size:140px;font-weight:800;line-height:1;letter-spacing:-.03em">Country</p>
        <p style="font-size:38px;font-weight:500;line-height:1.3;margin-top:28px">Le jeu de cartes gratuit<br>des 197 pays du monde</p>
      </div>
    </div>`,
  ),
);
await navigateur.close();
