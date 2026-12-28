import type { Plugin } from 'vite';

/** Pièces données par /debug/pieces. */
const PIECES = 100_000_000;
type Signer = (cle: string, type: string, contenu: Record<string, unknown>) => Promise<string>;

/**
 * Aides de mise au point, servies par `npm run dev` seulement : jamais dans le site construit ni en ligne.
 * - /debug/pieces : ajoute PIECES à la partie de ce navigateur, signées avec la clé locale (la partie d'avant est gardée de côté).
 * - /debug/annuler : remet la partie telle qu'elle était avant la première aide.
 * L'export d'une partie garde ces pièces : à ne pas importer sur le site en ligne.
 */
export function debug(cle: string | undefined): Plugin {
  return {
    name: 'debug',
    apply: 'serve',
    configureServer(serveur) {
      const page = (script: string) =>
        `<!doctype html><meta charset="utf-8"><title>Debug</title><p id="m"></p><script>
const CLE = 'pays-collection', AVANT = 'pays-collection-avant-debug', dire = (t) => { document.getElementById('m').textContent = t; };
${script}
</script>`;
      const servir = (chemin: string, script: () => Promise<string>) =>
        serveur.middlewares.use(chemin, (_req, res) => {
          script().then(
            (s) => {
              res.setHeader('content-type', 'text/html; charset=utf-8');
              res.setHeader('cache-control', 'no-store');
              res.end(page(s));
            },
            (e: unknown) => {
              res.statusCode = 500;
              res.end(String(e));
            },
          );
        });

      servir('/debug/pieces', async () => {
        if (!cle) throw new Error('CLE_SIGNATURE absente du .env');
        const { signer } = (await serveur.ssrLoadModule('/api/_lib/hmac.ts')) as { signer: Signer };
        const achat = { id: crypto.randomUUID(), date: new Date().toISOString(), article: 'debug-pieces', prix: 0, ouverture: null, pieces: PIECES };
        const signe = JSON.stringify({ ...achat, sig: await signer(cle, 'achat', achat) });
        return `const brut = localStorage.getItem(CLE);
if (!brut) dire('Aucune partie ici : ouvrez d’abord le site, puis un pack, et revenez sur cette page.');
else {
  if (!localStorage.getItem(AVANT)) localStorage.setItem(AVANT, brut);
  const d = JSON.parse(brut);
  d.achats = [...(d.achats ?? []), ${signe}];
  localStorage.setItem(CLE, JSON.stringify(d));
  location.replace('/marche');
}`;
      });
      servir('/debug/annuler', () =>
        Promise.resolve(`const avant = localStorage.getItem(AVANT);
if (!avant) dire('Rien à annuler.');
else {
  localStorage.setItem(CLE, avant);
  localStorage.removeItem(AVANT);
  location.replace('/');
}`),
      );
    },
  };
}
