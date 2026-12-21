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
| `node scripts/generer-images.ts` | Régénère les icônes et l'image de partage depuis `public/favicon.svg` (demande Chrome) |
| `node scripts/generer-contours.ts` | Régénère les silhouettes (`public/contours/`) et cartes de continents |
| `npm run donnees:telecharger` | Retélécharge les séries de la Banque mondiale (rarement) |

## Organisation

- `src/app/` : point d'entrée, routes, en-tête (burger sous 1080 px), thème.
- `src/features/` : une fonctionnalité par dossier, qui n'en importe jamais une autre :
  - `packs/` : accueil (packs gratuits), Marché, récompense du jour ;
  - `cartes/`, `album/` : la collection ;
  - `jeu/` : parties contre le bot (`moteur.ts`, `bot.ts`), campagne solo (`campagne.ts`, carte des niveaux), fins de partie ;
  - `succes/` : badges Bronze, Argent, Doré, Diamant par catégorie ;
  - `profil/` : statistiques, export / import ; `parametres/` : thème, decks, décor des packs ; `apropos/`.
- `src/entities/` :
  - `pays/` : pays, raretés, cartes continent, probabilités du tirage ;
  - `marche/` : catalogue, récompense du jour, trophées, barème de la campagne, succès, ouverture animée des packs ;
  - `joueur/` : store localStorage `pays-collection`, appels à `api/jeu`, collection, decks.
- `src/shared/` : ce qui est partagé avec `api/` (imports en `.js`) :
  - `evenements.ts` : forme de chaque événement signé (ouvertures, recyclages, achats, récompenses, victoires, défaites, niveaux, succès) ;
  - `solde.ts` : pièces du joueur, calculées de la même façon par le site et le serveur ;
  - `packs.ts` : règles de la réserve (1 pack / 10 min, 5 au plus) ;
  - `signature/` : mise en forme canonique, empreintes, fichier d'export.
- `api/jeu.ts` : seule à connaître `CLE_SIGNATURE` ; aiguille chaque action vers `api/_lib/` :
  - `commun.ts` (refus, lecture et authentification des événements), `evenements.ts` (types signés et historique),
    `tirage.ts`, `hmac.ts`, `ouverture.ts` (packs tirés et reliés) ;
  - une action par module : `packs.ts`, `recyclage.ts`, `marche.ts`, `recompense.ts`, `victoire.ts`, `campagne.ts`, `succes.ts`, `export.ts`.
- `src/data/pays.json` : 197 pays, généré par `scripts/calculer-scores.ts` (voir `donnees-sources/LISEZMOI.md`).

## Outils de développement

Un bouton « Dev » en bas à gauche de chaque page remet 5 packs et change les probabilités (mutation, raretés,
objets, coffre du jour). Rien n'est gardé : recharger la page rend les valeurs normales. Au Marché,
« Dev : rouvrir un coffre » ignore la limite d'un coffre par jour.

- En local (`npm run dev`) : toujours là.
- En ligne : définir `CODE_DEV` (12 caractères au moins) sur Vercel, redéployer, puis ouvrir `/?dev` et saisir ce
  code, retenu ensuite sur l'appareil. Le serveur le contrôle à chaque demande (`api/_lib/dev.ts`) ; sans la
  variable, tout est refusé.

## Mise en production (Vercel)

1. Importer le dépôt dans Vercel (framework Vite, détecté via `vercel.json`).
2. Créer la variable d'environnement `CLE_SIGNATURE` (Production et Preview), générée par
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
3. **Redéployer** : la clé n'est prise en compte qu'au déploiement suivant.
4. Appel de test : `GET https://<domaine>/api/jeu` doit répondre `200` avec `"pret": true` (`503` = clé absente).
5. Vérifier les pages en 375 px et sur ordinateur.

## Avancement

- [x] Lot 0 : socle
- [x] Lot 1 : pays
- [x] Lot 2 : packs
- [x] Lot 3 : Mes cartes
- [x] Lot 4 : album
- [x] Lot 5 : profil (export / import)
- [x] Lot 6 : finitions (code découpé par page, hors ligne via service worker)
- [x] Marché, récompense du jour, cartes continent
- [x] Jeu contre le bot, trophées
- [x] Campagne solo : 50 niveaux, étoiles
- [x] Succès : 8 catégories de 4 badges
