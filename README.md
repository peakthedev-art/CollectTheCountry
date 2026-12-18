# Collect The Country

Jeu de collection de cartes des pays du monde, dans le navigateur, gratuit et sans compte.
React 19 + TypeScript strict + Vite, une seule fonction Vercel (`api/jeu.ts`) qui tire les cartes et signe tout.

## Démarrer

```bash
npm install
cp .env.example .env   # puis renseigner CLE_SIGNATURE
npm run dev            # http://localhost:8000, sert aussi /api/jeu
```

| Commande | Rôle |
| --- | --- |
| `npm run lint` | ESLint (frontières entre fonctionnalités, effets entre accolades) |
| `npm run typecheck` | TypeScript |
| `npm test` | Vitest (signature de référence, api/jeu, raretés, store) |
| `npm run test:e2e` | Playwright sur le Chrome installé, serveur dédié sur le port 8010 |
| `npm run build` | Build de production dans `dist/` |
| `npm run donnees:calculer` | Recalcule `src/data/pays.json` et les drapeaux depuis `donnees-sources/` |
| `node scripts/generer-contours.ts` | Régénère les silhouettes (`public/contours/`) et cartes de continents |
| `npm run donnees:telecharger` | Retélécharge les séries de la Banque mondiale (rarement) |

## Organisation

- `src/app/` : point d'entrée, routes, en-tête (burger sous 1080 px), thème.
- `src/features/{packs,cartes,album,profil}/` : une page chacune ; une fonctionnalité n'importe jamais une autre.
- `src/entities/` : pays (raretés) et joueur (store localStorage `pays-collection`).
- `src/shared/signature/` : mise en forme canonique et empreintes, partagée avec `api/`.
- `api/jeu.ts` : seule à connaître `CLE_SIGNATURE` ; tire les cartes (`api/_lib/tirage.ts`) et signe (`api/_lib/hmac.ts`).
- `src/shared/packs.ts` : règles de la réserve (1 pack / 10 min, 5 au plus), partagées avec `api/`.
- `src/data/pays.json` : 197 pays, généré par `scripts/calculer-scores.ts` (voir `donnees-sources/LISEZMOI.md`).

## Débogage

Un bouton « Debug : remettre 5 packs » apparaît sur l'accueil avec `npm run dev`. En production il
reste caché et l'action est refusée, sauf si `DEBUG_PACKS=1` (serveur) et `VITE_DEBUG=1` (build)
sont définis sur Vercel. Un historique rempli ainsi dépasse le rythme des packs : son export est refusé.

Sous ce bouton, le panneau « Debug : probabilités » règle la chance de mutation (15 %), la rareté d'un
pack muté (Rare 50, Epic 35, Légendaire 10, Mythique 5) et la rareté des cartes. Les valeurs vivent en
mémoire : recharger la page rend les valeurs initiales (`src/entities/pays/probabilites.ts`).

## Mise en production (Vercel)

1. Importer le dépôt dans Vercel (framework Vite, détecté via `vercel.json`).
2. Créer la variable d'environnement `CLE_SIGNATURE` (Production et Preview), générée par
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
3. **Redéployer** : la clé n'est prise en compte qu'au déploiement suivant.
4. Appel de test : `GET https://<domaine>/api/jeu` doit répondre `200` avec `"pret": true` (`503` = clé absente).
5. Vérifier les 4 pages (`/`, `/cartes`, `/album`, `/profil`) en 375 px et sur ordinateur.

## Avancement

- [x] Lot 0 : socle
- [x] Lot 1 : pays
- [x] Lot 2 : packs
- [x] Lot 3 : Mes cartes
- [x] Lot 4 : album
- [x] Lot 5 : profil (export / import)
- [x] Lot 6 : finitions (code découpé par page, hors ligne via service worker)
