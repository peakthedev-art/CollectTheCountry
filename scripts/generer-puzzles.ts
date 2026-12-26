/**
 * Découpe chaque puzzle (public/puzzles/<id>.svg) en images WebP : le tableau entier et une image par pièce.
 * Le site n'a ainsi rien à découper lui-même : c'était lent, et certains téléphones affichaient des parasites.
 * À relancer après un changement de dessin ou de découpe : node scripts/generer-puzzles.ts (demande Google Chrome).
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { CASE, contourPiece, MARGE } from '../src/entities/pays/formePiece.ts';
import { imagePiece, piecesDe, PUZZLES } from '../src/entities/pays/puzzles.ts';

const TAILLE_TABLEAU = 1200;
const TAILLE_PIECE = 440;
/** Place de l'ombre, autour des tenons. */
const OMBRE = 14;

const navigateur = await chromium.launch({ channel: 'chrome' });
const page = await navigateur.newPage();

async function ecrire(fichier: string, svg: string, taille: number): Promise<void> {
  const webp = await page.evaluate(
    async ({ svg, taille }) => {
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await image.decode();
      const toile = document.createElement('canvas');
      toile.width = taille;
      toile.height = taille;
      toile.getContext('2d')!.drawImage(image, 0, 0, taille, taille);
      return toile.toDataURL('image/webp', 0.86).split(',')[1]!;
    },
    { svg, taille },
  );
  mkdirSync(dirname(fichier), { recursive: true });
  writeFileSync(fichier, Buffer.from(webp, 'base64'));
}

for (const puzzle of PUZZLES) {
  const dessin = readFileSync(`public/puzzles/${puzzle.id}.svg`, 'utf8');
  const source = `data:image/svg+xml;base64,${Buffer.from(dessin).toString('base64')}`;
  const cote = puzzle.cote * CASE;
  await ecrire(`public${puzzle.image}`, dessin, TAILLE_TABLEAU);
  for (const p of piecesDe(puzzle)) {
    const bord = MARGE + OMBRE;
    const largeur = CASE + 2 * bord;
    const contour = contourPiece(p.ligne, p.colonne, puzzle.cote);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TAILLE_PIECE}" height="${TAILLE_PIECE}" viewBox="${p.colonne * CASE - bord} ${p.ligne * CASE - bord} ${largeur} ${largeur}">
      <defs>
        <clipPath id="c"><path d="${contour}"/></clipPath>
        <filter id="o" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
      </defs>
      <path d="${contour}" fill="#28190a" fill-opacity=".45" transform="translate(0 5)" filter="url(#o)"/>
      <image href="${source}" width="${cote}" height="${cote}" clip-path="url(#c)"/>
      <path d="${contour}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="5" clip-path="url(#c)"/>
      <path d="${contour}" fill="none" stroke="#14202a" stroke-opacity=".7" stroke-width="2.4"/>
    </svg>`;
    await ecrire(`public${imagePiece(p)}`, svg, TAILLE_PIECE);
  }
}
await navigateur.close();
