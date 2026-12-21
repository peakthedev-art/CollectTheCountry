import { expect, test } from '@playwright/test';

const PAGES = [
  { chemin: '/', titre: 'Collect The Country', lien: 'Accueil' },
  { chemin: '/cartes', titre: 'Mes cartes', lien: 'Mes cartes' },
  { chemin: '/album', titre: 'Album', lien: 'Album' },
  { chemin: '/profil', titre: 'Profil', lien: 'Profil' },
];

for (const p of PAGES) {
  test(`la page ${p.chemin} s’affiche`, async ({ page }) => {
    await page.goto(p.chemin);
    await expect(page.getByRole('heading', { level: 1, name: p.titre })).toBeVisible();
  });
}

test('le menu mène aux 4 pages (burger sur petit écran)', async ({ page, isMobile }) => {
  await page.goto('/');
  const burger = page.getByRole('button', { name: /menu/ });
  for (const p of PAGES.slice(1)) {
    // Sur ordinateur, seul Profil est dans le menu.
    if (isMobile || p.lien === 'Profil') await burger.click();
    await page.getByRole('navigation').getByRole('link', { name: p.lien }).click();
    await expect(page).toHaveURL(p.chemin);
    await expect(page.getByRole('heading', { level: 1, name: p.titre })).toBeVisible();
  }
});

test('aucun débordement horizontal', async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p.chemin);
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(deborde, p.chemin).toBe(false);
  }
});

test('le thème clair est retenu après rechargement', async ({ page }) => {
  await page.goto('/profil');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sombre');
  await page.getByLabel('Clair').check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'clair');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'clair');
});

test('/api/jeu répond', async ({ request }) => {
  const reponse = await request.get('/api/jeu');
  expect([200, 503]).toContain(reponse.status());
  expect(reponse.headers()['content-type']).toContain('application/json');
});
