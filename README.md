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
| `node scripts/generer-images.ts` | Régénère les icônes et l'image de partage, et `public/favicon.svg`, depuis `src/shared/Logo.tsx` (demande Chrome) |
| `node scripts/generer-terre.ts` | Régénère les terres des globes (`src/shared/terre.ts`) |
| `node scripts/generer-contours.ts` | Régénère les silhouettes (`public/contours/`) et cartes de continents |
| `npm run donnees:telecharger` | Retélécharge les séries de la Banque mondiale (rarement) |

## Organisation

- `src/app/` : point d'entrée, routes, en-tête (burger sous 1080 px), thème.
- `src/features/` : une fonctionnalité par dossier, qui n'en importe jamais une autre :
  - `packs/` : accueil (packs gratuits, route des trophées), Marché, récompense du jour ;
  - `cartes/`, `album/` : la collection (album des cartes et album puzzle) ;
  - `jeu/` : parties contre le bot (`moteur.ts`, `bot.ts`, et `recherche.ts` pour la réflexion des bots forts), campagne solo (`campagne.ts`, carte des niveaux), bot réglé sur les trophées (`adversaireClasse.ts`), fins de partie ;
  - `succes/` : badges Bronze, Argent, Doré, Diamant par catégorie ;
  - `profil/` : statistiques, réglages (thème, sons, fond, skins, décor des packs), export / import ; `apropos/` ;
  - `misesajour/` : journal des versions (`versions.ts`, à compléter à chaque nouvelle version).
- `src/entities/` :
  - `pays/` : pays, raretés, cartes continent, objets et cartes spéciales (`objets.ts`), puzzles (`puzzles.ts`, image dans `public/puzzles/`), probabilités du tirage ;
  - `marche/` : catalogue, récompense du jour, trophées, barème de la campagne, succès, ouverture animée des packs ;
  - `joueur/` : store localStorage `pays-collection`, appels à `api/jeu`, collection, decks.
- `src/shared/` : ce qui est partagé avec `api/` (imports en `.js`) :
  - `evenements.ts` : forme de chaque événement signé (ouvertures, recyclages, achats, récompenses, victoires, défaites, niveaux, succès, paliers de trophées, étoiles des objets, quêtes) ;
  - `solde.ts` : pièces du joueur, calculées de la même façon par le site et le serveur ;
  - `packs.ts` : règles de la réserve (1 pack / 10 min, 5 au plus) ;
  - `signature/` : mise en forme canonique, empreintes, fichier d'export.
- `api/jeu.ts` : seule à connaître `CLE_SIGNATURE` ; aiguille chaque action vers `api/_lib/` :
  - `commun.ts` (refus, lecture et authentification des événements), `evenements.ts` (types signés et historique),
    `tirage.ts`, `hmac.ts`, `ouverture.ts` (packs tirés et reliés) ;
  - les cartes gagnées dépendent seulement de l'état signé (`hasardDe` dans `tirage.ts`) : redemander un gain redonne
    les mêmes cartes ;
  - une action par module : `packs.ts`, `recyclage.ts`, `marche.ts`, `recompense.ts`, `victoire.ts`, `campagne.ts`, `succes.ts`, `route.ts`, `amelioration.ts`, `quetes.ts`, `secrete.ts`, `export.ts`.
- `src/data/quetes.json` : les quêtes du jour possibles, par difficulté (règles en tête de `src/entities/marche/quetes.ts`).
- `src/data/pays.json` : 197 pays, généré par `scripts/calculer-scores.ts` (voir `donnees-sources/LISEZMOI.md`).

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
- [x] Succès : 9 catégories de 4 badges
- [x] Route des trophées (sur l’accueil) : 29 paliers, adversaires selon les trophées
- [x] Version 1.2.0 : bots stratèges, puzzle de Noël, cartes spéciales
- [x] Version 1.2.1 : sons de combat, carte secrète fiabilisée
- [x] Version 1.2.2 : sauvegarde protégée entre onglets, avis de nouvelle version (`src/shared/version.ts`), écran de combat stable
- [x] Version 1.3.0 : étoiles des objets (0 à 5), quêtes du jour, pack de Noël retiré du Marché une fois le puzzle fini
- [x] Version 1.3.1 : une page qui n'a pas pu se charger se répare seule, 54 quêtes possibles
- [x] Version 1.4.0 : pack et puzzle du Nouvel An, 7 nouveaux succès, carte secrète Banque, album puzzle relié
- [x] Version 1.4.1 : objets des bots plus étoilés, −20 % de pièces contre le bot et +20 % en campagne
- [x] Version 1.4.2 : bot de plus en plus fort jusqu’à 2 500 trophées, une seule fenêtre de victoire
- [x] Version 1.4.3 : menu de campagne simplifié, un monde à la fois, objets repliés
- [x] Version 1.4.4 : objets des bots allégés en début de campagne, 7 éclairs pour le second joueur, animation des étoiles d’objets
- [x] Version 1.4.5 : objets à 6 % par carte, packs mutés compris, nombre d’exemplaires affiché à l’ouverture
- [x] Version 1.4.6 : plus de trophées, plus de pièces par victoire contre le bot (de 240 à 470 par carte en vie)
- [x] Version 1.4.7 : mêmes éclairs pour le joueur et le bot à tous les niveaux, offres gratuites de Noël et des bêta-testeurs (fonds du site, 15 000 pièces)
- [x] Version 1.4.8 : une défaite sans connexion est gardée puis enregistrée au retour du réseau, pack de victoire à ouvrir avant de revenir au menu
- [x] Version 1.4.9 : packs chanceux et pack d’objets, prix du Pack et du Super pack, pièces de puzzle en images, album plus fluide, mise à jour automatique du site
- [x] Version 1.4.10 : skins de cartes (Parchemin, Vitrail, Néon), fonds Montgolfières et Merveilles du monde, offres de Noël et de la bêta retirées, Libre échange sans les bonus de la carte prise
- [x] Version 1.4.11 : profil et paramètres regroupés, journal des mises à jour, trophées plafonnés à 3 250, tuto lancé directement avec un deck prêté, pastille des récompenses de trophées, succès Fidèle et Tour du monde revus
- [x] Version 1.5.0 « Re Fight » : 197 capitales, talents des Ultimes, 9 objets, route des trophées jusqu'à 5 000, 3e objet à 3 000 trophées et decks de 6 cartes à 4 000, bots progressifs, Marché en 4 rayons (détail dans docs/1.5.0-re-fight.md)
