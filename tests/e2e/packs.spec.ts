import { expect, test } from '@playwright/test';

test('un nouveau joueur ouvre un pack : 3 cartes, réserve 4 / 5, collection mise à jour', async ({ page }) => {
  await page.goto('/');
  const reserve = page.getByRole('region', { name: 'Réserve de packs' });
  await expect(reserve.getByText('/ 5')).toHaveText('5 / 5');
  await expect(page.getByText('Réserve pleine')).toBeVisible();

  await page.getByRole('button', { name: 'Ouvrir un pack', exact: true }).last().click();
  const dialogue = page.getByRole('dialog');
  await expect(dialogue.getByRole('button', { name: 'Retourner la carte 1' })).toBeVisible();
  await dialogue.getByRole('button', { name: 'Retourner la carte 1' }).click();
  await dialogue.getByRole('button', { name: 'Tout retourner' }).click();
  await expect(dialogue.getByRole('article')).toHaveCount(3);
  await expect(dialogue.getByRole('status')).toContainText(/nouvelle|doublon/);
  await expect(dialogue.getByRole('link', { name: 'Voir dans l’album' })).toBeVisible();
  await dialogue.getByRole('button', { name: 'Fermer' }).click();

  await expect(reserve.getByText('/ 5')).toHaveText('4 / 5');
  await expect(page.getByText(/Prochain pack dans (9|10) min/)).toBeVisible();
  const progression = page.getByRole('progressbar');
  expect(Number(await progression.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(1);

  // Tout est enregistré et signé dans le navigateur.
  const donnees = await page.evaluate(() => JSON.parse(localStorage.getItem('pays-collection') ?? 'null'));
  expect(donnees.packs.reserve).toBe(4);
  expect(donnees.ouvertures).toHaveLength(1);
  expect(donnees.ouvertures[0].cartes).toHaveLength(3);
  expect(donnees.ouvertures[0].sig).toMatch(/^[A-Za-z0-9_-]{43}$/);
});

test('une coupure réseau ne fait perdre aucun pack', async ({ page }) => {
  await page.goto('/');
  const reserve = page.getByRole('region', { name: 'Réserve de packs' });
  await expect(reserve.getByText('/ 5')).toHaveText('5 / 5');

  await page.route('**/api/jeu', (route) => route.abort('internetdisconnected'));
  await page.getByRole('button', { name: 'Ouvrir un pack', exact: true }).last().click();
  await expect(page.getByRole('alert')).toContainText('Aucun pack n’a été perdu');
  await expect(reserve.getByText('/ 5')).toHaveText('5 / 5');

  await page.unroute('**/api/jeu');
  await page.getByRole('button', { name: 'Ouvrir un pack', exact: true }).last().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Tout retourner' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
  await expect(reserve.getByText('/ 5')).toHaveText('4 / 5');
});

test('la page À propos cite les sources', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /À propos/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'À propos' })).toBeVisible();
  await expect(page.getByText('NY.GDP.MKTP.CD')).toBeVisible();
});
