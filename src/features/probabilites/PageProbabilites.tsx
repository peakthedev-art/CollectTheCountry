import { Fragment } from 'react';
import page from '@/shared/Page.module.css';
import {
  CARTES_CONTINENT,
  CARTES_OBJET,
  CHANCES_CHANCEUX,
  nomRarete,
  PAYS,
  PROBABILITES,
  RARETES,
  RARETES_MUTATION,
  rareteDe,
  type Rarete,
} from '@/entities/pays';
import {
  articleParId,
  BAREME_TROPHEES,
  LOTS_RECOMPENSE,
  nomLot,
  PACK_VICTOIRE,
  PACKS_CLASSIQUES,
  PACKS_CHANCEUX,
  PACKS_NIVEAU,
  peutMuter as packPeutMuter,
  type ArticlePack,
} from '@/entities/marche';
import styles from './PageProbabilites.module.css';

// ---------- Calculs, tous tirés des réglages du jeu ----------

const somme = (valeurs: readonly number[]) => valeurs.reduce((s, v) => s + v, 0);

/** Chance (0 à 1) qu'une carte d'un pack non muté soit de cette rareté (objet : muté ou non). */
const totalCartes = somme(Object.values(PROBABILITES.cartes));
const chanceObjet = PROBABILITES.objet / 100;
const chanceCarte = (r: Rarete | 'objet') =>
  r === 'objet' ? chanceObjet : (1 - chanceObjet) * (PROBABILITES.cartes[r] / totalCartes);

/** Chance (0 à 1) qu'un pack qui peut muter mute, puis qu'il mute dans cette rareté. */
const chanceMutation = PROBABILITES.mutation / 100;
const totalMutations = somme(Object.values(PROBABILITES.mutations));
const chanceMutationEn = (r: Rarete | 'objet') =>
  (RARETES_MUTATION as readonly string[]).includes(r)
    ? chanceMutation * (PROBABILITES.mutations[r as keyof typeof PROBABILITES.mutations] / totalMutations)
    : 0;

/** Nombre de pays de chaque rareté (un pays est tiré au hasard dans sa rareté). */
const paysParRarete = new Map<Rarete, number>(RARETES.map((r) => [r.id, 0]));
for (const p of PAYS) {
  const r = rareteDe(p.pouvoir, p.defense);
  paysParRarete.set(r, (paysParRarete.get(r) ?? 0) + 1);
}

/** Au moins une carte de rareté `r` dans un pack de `n` cartes qui peut muter (muté : tout sauf les objets est de sa rareté). */
const auMoinsUne = (r: Rarete | 'objet', n: number) =>
  r === 'objet'
    ? 1 - (1 - chanceObjet) ** n
    : chanceMutationEn(r) * (1 - chanceObjet ** n) + (1 - chanceMutation) * (1 - (1 - chanceCarte(r)) ** n);

/** Nombre moyen de cartes de rareté `r` dans un pack de `n` cartes qui peut muter. */
const moyenne = (r: Rarete | 'objet', n: number) =>
  r === 'objet' ? n * chanceObjet : n * (chanceMutationEn(r) * (1 - chanceObjet) + (1 - chanceMutation) * chanceCarte(r));

/** Lignes du contenu des packs : chaque rareté, puis les objets. */
const LIGNES: readonly { id: Rarete | 'objet'; nom: string }[] = [...RARETES, { id: 'objet', nom: 'Objet' }];

const totalCoffre = somme(LOTS_RECOMPENSE.map((l) => l.chance));

// ---------- Affichage ----------

const FORMAT = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const FORMAT_PETIT = new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 2 });

/** 0,0075 → « 0,75 % » ; les très petites chances gardent 2 chiffres significatifs. */
function pourcent(p: number): string {
  const v = p * 100;
  if (v === 0) return '0 %';
  return `${v < 0.1 ? FORMAT_PETIT.format(v) : FORMAT.format(v)} %`;
}

/** 0,0075 → « 1 sur 133 ». */
function unSur(p: number): string {
  if (p <= 0) return 'jamais';
  if (p >= 1) return 'toujours';
  return `1 sur ${new Intl.NumberFormat('fr-FR').format(Math.round(1 / p))}`;
}

const nomArticle = (id: string) => articleParId(id)?.nom ?? id;
const peutMuter = (id: string) => {
  const a = articleParId(id);
  return a?.type === 'pack' && packPeutMuter(a);
};

/** Toutes les chances du jeu : tirage, mutation, packs, coffre du jour, récompenses et combat. */
export function PageProbabilites() {
  const packs: readonly ArticlePack[] = PACKS_CLASSIQUES;
  return (
    <>
      <h1 className={page.titre}>Probabilités</h1>
      <p className={page.intro}>
        Toutes les chances du jeu, calculées à partir des réglages qu’utilise le serveur pour tirer les cartes. Le hasard
        est tiré côté serveur avec un générateur cryptographique : personne ne peut le prévoir ni le rejouer.
      </p>

      <section className={page.encart} aria-labelledby="titre-mutation">
        <h2 id="titre-mutation">1. Le pack mute-t-il ?</h2>
        <p>
          Un pack qui peut muter (Pack, Super pack, Mega pack, packs gratuits de l’accueil, Super pack de victoire) a{' '}
          <strong>{pourcent(chanceMutation)}</strong> de chances de muter avant d’être ouvert. Dans un pack
          muté, <strong>tous les pays sont de sa rareté</strong>, et chaque carte garde {pourcent(chanceObjet)} de chances
          d’être un objet. Un pack ne mute jamais en Commun ni en Ultime.
        </p>
        <div className={styles.tableau}>
          <table>
            <thead>
              <tr>
                <th scope="col">Mutation en</th>
                <th scope="col">Parmi les packs mutés</th>
                <th scope="col">Sur tous les packs</th>
                <th scope="col">Soit</th>
              </tr>
            </thead>
            <tbody>
              {RARETES_MUTATION.map((r) => (
                <tr key={r} data-rarete={r}>
                  <th scope="row">{nomRarete(r)}</th>
                  <td>{pourcent(PROBABILITES.mutations[r] / totalMutations)}</td>
                  <td>
                    <strong>{pourcent(chanceMutationEn(r))}</strong>
                  </td>
                  <td>{unSur(chanceMutationEn(r))} packs</td>
                </tr>
              ))}
              <tr>
                <th scope="row">Pas de mutation</th>
                <td>—</td>
                <td>{pourcent(1 - chanceMutation)}</td>
                <td>{unSur(1 - chanceMutation)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className={page.encart} aria-labelledby="titre-carte">
        <h2 id="titre-carte">2. Chaque carte d’un pack non muté</h2>
        <p>
          Chaque carte est tirée seule : objet ou pays, puis la rareté du pays, puis une carte au hasard parmi celles de
          cette catégorie (toutes ont la même chance). Les doublons sont possibles, y compris dans un même pack.
        </p>
        <div className={styles.tableau}>
          <table>
            <thead>
              <tr>
                <th scope="col">Rareté</th>
                <th scope="col">Chance par carte</th>
                <th scope="col">Cartes différentes</th>
                <th scope="col">Une carte précise</th>
              </tr>
            </thead>
            <tbody>
              {LIGNES.map((r) => {
                const n = r.id === 'objet' ? CARTES_OBJET.length : (paysParRarete.get(r.id) ?? 0);
                return (
                  <tr key={r.id} data-rarete={r.id}>
                    <th scope="row">{r.nom}</th>
                    <td>
                      <strong>{pourcent(chanceCarte(r.id))}</strong>
                    </td>
                    <td>{n}</td>
                    <td>{n > 0 ? `${pourcent(chanceCarte(r.id) / n)} (${unSur(chanceCarte(r.id) / n)})` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className={page.encart} aria-labelledby="titre-packs">
        <h2 id="titre-packs">3. Ce qu’on trouve dans un pack</h2>
        <p>
          Mutation comprise : chance d’avoir <strong>au moins une</strong> carte de chaque rareté, et nombre moyen de
          cartes de cette rareté par pack.
        </p>
        <div className={styles.tableau}>
          <table>
            <thead>
              <tr>
                <th scope="col">Rareté</th>
                {packs.map((a) => (
                  <th key={a.id} scope="col" colSpan={2}>
                    {a.nom} ({a.cartes} cartes)
                  </th>
                ))}
              </tr>
              <tr>
                <td />
                {packs.map((a) => (
                  <Fragment key={a.id}>
                    <th scope="col" className={styles.sous}>
                      Au moins 1
                    </th>
                    <th scope="col" className={styles.sous}>
                      En moyenne
                    </th>
                  </Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {LIGNES.map((r) => (
                <tr key={r.id} data-rarete={r.id}>
                  <th scope="row">{r.nom}</th>
                  {packs.map((a) => (
                    <Fragment key={a.id}>
                      <td>{pourcent(auMoinsUne(r.id, a.cartes))}</td>
                      <td>{FORMAT.format(moyenne(r.id, a.cartes))}</td>
                    </Fragment>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className={styles.liste}>
          <li>
            <strong>Cartes objets</strong> ({CARTES_OBJET[0]?.id} à {CARTES_OBJET.at(-1)?.id}) : {pourcent(chanceObjet)} de
            chances par carte, que le pack ait muté ou non.
          </li>
          <li>
            <strong>Packs de rareté</strong> du Marché (Pack Rare, Super pack Epic…) : 100 % de cartes de leur rareté, un
            pays au hasard dans cette rareté pour chaque carte. Ils ne mutent pas et ne contiennent pas d’objet.
          </li>
          <li>
            <strong>Packs chanceux</strong> ({PACKS_CHANCEUX.map((p) => `${p.nom} : ${p.cartes} cartes`).join(', ')}) : que des pays, avec pour chaque
            carte {RARETES.map((r) => `${r.nom} ${CHANCES_CHANCEUX[r.id]} %`).join(', ')}.
          </li>
          <li>
            <strong>Pack d’objets</strong> : 3 objets, chacun des {CARTES_OBJET.length} objets à {pourcent(1 / CARTES_OBJET.length)}.
          </li>
          <li>
            <strong>Pack continent</strong> : une carte continent, chacun des {CARTES_CONTINENT.length} continents à{' '}
            {pourcent(1 / CARTES_CONTINENT.length)}. Il ne mute pas.
          </li>
          <li>
            <strong>Pack Nouvel An</strong> et <strong>Pack de Noël</strong> : 2 pièces différentes de leur puzzle (49 et 25
            pièces), toutes avec la même chance ; il faut environ 109 et 47 packs en moyenne pour les terminer. Ils ne mutent
            pas et ne contiennent aucune carte.
          </li>
          <li>
            <strong>Packs de succès et de la route des trophées</strong> (Mega pack Epic, 2 Packs Mythique…) : rareté imposée, aucune mutation.
          </li>
        </ul>
      </section>

      <section className={page.encart} aria-labelledby="titre-coffre">
        <h2 id="titre-coffre">4. Le coffre du jour</h2>
        <p>Un tirage par jour (à minuit, heure de Paris). Un pack gagné est ouvert aussitôt, selon ses propres chances.</p>
        <div className={styles.tableau}>
          <table>
            <thead>
              <tr>
                <th scope="col">Lot</th>
                <th scope="col">Chance</th>
                <th scope="col">Soit</th>
              </tr>
            </thead>
            <tbody>
              {LOTS_RECOMPENSE.map((l) => (
                <tr key={l.id}>
                  <th scope="row">
                    {nomLot(l)}
                    {l.type === 'pack' && peutMuter(l.article) && <small className={styles.note}> · peut muter</small>}
                  </th>
                  <td>
                    <strong>{pourcent(l.chance / totalCoffre)}</strong>
                  </td>
                  <td>{unSur(l.chance / totalCoffre)} jours</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={page.encart} aria-labelledby="titre-recompenses">
        <h2 id="titre-recompenses">5. Récompenses de jeu</h2>
        <ul className={styles.liste}>
          <li>
            <strong>Victoire contre le bot</strong> : un {nomArticle(PACK_VICTOIRE)} à chaque victoire, qui peut muter
            (voir 1 et 3), et des pièces pour chaque carte encore en vie, de plus en plus selon vos trophées :{' '}
            {BAREME_TROPHEES.map((b) => (b.depuis === 0 ? `${b.pieces} au départ` : `${b.pieces} dès ${FORMAT.format(b.depuis)}`)).join(', ')}
            .
          </li>
          <li>
            <strong>Campagne</strong>, à la première victoire de certains niveaux :{' '}
            {Object.entries(PACKS_NIVEAU)
              .map(([n, id]) => `niveau ${n} : ${nomArticle(id)}${peutMuter(id) ? ' (peut muter)' : ''}`)
              .join(' ; ')}
            .
          </li>
          <li>
            <strong>Quêtes du jour</strong> : une facile, une moyenne et une difficile, les mêmes pour tous les joueurs. Une
            quête ne revient pas avant 11 jours au moins.
          </li>
          <li>
            <strong>Route des trophées</strong>, <strong>quêtes</strong> et <strong>succès</strong> : récompenses fixes, sans hasard sur le contenu (sauf les packs qui peuvent muter).
          </li>
        </ul>
      </section>

      <section className={page.encart} aria-labelledby="titre-combat">
        <h2 id="titre-combat">6. Le hasard en combat</h2>
        {/* Réglages du moteur et de la campagne (features/jeu), à garder en accord avec eux. */}
        <ul className={styles.liste}>
          <li>
            <strong>Premier joueur</strong> : pile ou face, 50 % chacun. Face, vous commencez ; pile, c’est le bot.
          </li>
          <li>
            <strong>Dégâts d’une attaque</strong> : un nombre entier au hasard entre 50 % et 100 % du pouvoir de la carte,
            chaque valeur avec la même chance (doublé en mort subite).
          </li>
          <li>
            <strong>Deck du bot</strong> (contre le bot) : tiré au hasard selon vos trophées : que des Communs à 0, puis de plus en
            plus fort jusqu’à 2 500, où il joue les meilleurs. Il respecte les règles de deck. Dès 1 000 trophées, il peut jouer un seul continent avec sa carte
            continent.
          </li>
          <li>
            <strong>Réflexion du bot</strong> (contre le bot) : réflexes simples au départ ; dès 400 trophées, il compare les
            suites possibles de son tour ; dès 1 000, il prévoit votre riposte ; dès 1 750, il explore bien plus de coups, et encore plus dès
            2 500.
            En campagne, ces étapes arrivent aux niveaux 21, 31 et 41. Il ne regarde jamais votre main.
          </li>
          <li>
            <strong>Objets du bot</strong> (contre le bot) : aucun sous 300 trophées, puis 20 % à 90 % de chances pour
            chacun de ses 2 emplacements, et toujours 2 objets dès 1 000. En campagne : aucun dans le monde
            1, 1 au plus dans le monde 2, puis autant que vous en emportez. Ils sont tirés parmi les {CARTES_OBJET.length}, tous différents (parmi les 6 plus utiles dès
            1 000 trophées).
          </li>
          <li>
            <strong>Étoiles des objets du bot</strong> : contre le bot, aucune sous 300 trophées, puis 1 ; 2 dès 600, 3 dès
            1 000, 4 dès 1 500 et 5 dès 2 250. En campagne, aucune avant le boss du monde 2, puis 1 dès le niveau
            21, 2 dès le 31, 3 dès le 41 et 4 dès le 46, et encore une pour un boss.
          </li>
          <li>
            <strong>Erreurs du bot</strong> (contre le bot) : à 0 trophée, il joue un coup au hasard 65 % du temps et finit
            son tour trop tôt 45 % du temps. Ces chances baissent jusqu’à 0, à 800 et 500 trophées.
          </li>
          <li>
            <strong>Éclairs</strong> : les mêmes pour vous et pour le bot, à tous les niveaux et à tous les trophées. Seul le joueur
            qui commence en second en reçoit 2 de plus.
          </li>
          <li>
            <strong>Bot de la campagne</strong> : au niveau 1, il joue un coup au hasard 55 % du temps et finit son tour
            trop tôt 30 % du temps. Ces chances baissent à chaque niveau, jusqu’à 0 vers le niveau 30 (coups au hasard)
            et le niveau 20 (fins de tour). Un boss joue comme un bot de 5 niveaux plus haut.
          </li>
        </ul>
      </section>
    </>
  );
}
