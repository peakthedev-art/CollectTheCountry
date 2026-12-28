import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { debug } from './scripts/debug.ts';
import { referencement } from './scripts/referencement.ts';
import { VERSION } from './src/shared/version.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';

type Traiter = (
  requete: Request,
  cle: string | undefined,
  horloge: () => number,
) => Promise<Response>;

/** Écrit version.json à chaque build : les onglets ouverts y voient qu'une nouvelle version est en ligne. */
function versionEnLigne(): Plugin {
  return {
    name: 'version-en-ligne',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: VERSION }) });
    },
  };
}

/** Sert api/jeu.ts sur /api/jeu pendant `npm run dev`, avec la clé du .env. */
function apiLocale(cle: string | undefined): Plugin {
  return {
    name: 'api-locale',
    configureServer(serveur: ViteDevServer) {
      serveur.middlewares.use('/api/jeu', (req, res) => {
        void (async () => {
          const module = (await serveur.ssrLoadModule('/api/jeu.ts')) as { traiter: Traiter };
          const reponse = await module.traiter(await versRequete(req), cle, Date.now);
          await envoyer(reponse, res);
        })().catch((e: unknown) => {
          // Requête abandonnée par le navigateur (page quittée) : rien à répondre.
          if (req.destroyed || res.destroyed) return;
          // Ne pas passer l'erreur à Vite : il l'afficherait en surimpression dans tous les onglets.
          serveur.config.logger.error(`[api/jeu] ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
          res.statusCode = 500;
          res.setHeader('content-type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ erreur: 'Erreur interne (serveur local).', code: 'serveur' }));
        });
      });
    },
  };
}

async function versRequete(req: IncomingMessage): Promise<Request> {
  const morceaux: Buffer[] = [];
  for await (const morceau of req) morceaux.push(morceau as Buffer);
  const corps = morceaux.length > 0 ? Buffer.concat(morceaux) : undefined;
  const entetes = new Headers();
  for (const [nom, valeur] of Object.entries(req.headers)) {
    if (typeof valeur === 'string') entetes.set(nom, valeur);
  }
  const avecCorps = req.method !== 'GET' && req.method !== 'HEAD';
  return new Request(`http://localhost/api/jeu${req.url === '/' ? '' : (req.url ?? '')}`, {
    method: req.method,
    headers: entetes,
    body: avecCorps ? corps : undefined,
  });
}

async function envoyer(reponse: Response, res: ServerResponse): Promise<void> {
  res.statusCode = reponse.status;
  reponse.headers.forEach((valeur, nom) => {
    res.setHeader(nom, valeur);
  });
  res.end(Buffer.from(await reponse.arrayBuffer()));
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), referencement(), versionEnLigne(), apiLocale(env.CLE_SIGNATURE || undefined), debug(env.CLE_SIGNATURE || undefined)],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    // 8000 de préférence ; s'il est pris (ex. serveur du quiz Disney), Vite prend le suivant libre.
    // Pas « assets » : des navigateurs y ont gardé pour un an l'erreur 404 de fichiers absents pendant une mise en ligne.
    build: { assetsDir: 'fichiers' },
    server: { port: 8000, strictPort: false },
    preview: { port: 8001, strictPort: true },
  };
});
