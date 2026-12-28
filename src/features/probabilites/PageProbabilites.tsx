import { Fragment } from 'react';
import page from '@/shared/Page.module.css';
import {
  CAPITALES,
  CARTES_CONTINENT,
  CARTES_OBJET,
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
  PACKS_OBJETS,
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

/** Nombre de cartes de cette rareté parmi les pays ou les capitales (la carte y est tirée au hasard). */
const nombreDe = (cartes: typeof PAYS, r: Rarete) => cartes.filter((p) => rareteDe(p.pouvoir, p.defense) === r).length;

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

const precise = (n: number, chance: number) => `${pourcent(chance / n)} (${unSur(chance / n)}), parmi ${n}`;

type Ligne<R> = { id: R; nom: string };

/** Chance de chaque rareté par carte, puis d'un pays ou d'une capitale en particulier. */
function TableauCartes<R extends Rarete | 'objet'>({ lignes, chance }: { lignes: readonly Ligne<R>[]; chance: (r: R) => number }) {
  return (
    <div className={styles.tableau}>
      <table>
        <thead>
          <tr>
            <th scope="col">Rareté</th>
            <th scope="col">Chance par carte</th>
            <th scope="col">Un pays précis</th>
            <th scope="col">Une capitale précise</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map(({ id, nom }) => (
            <tr key={id} data-rarete={id}>
              <th scope="row">{nom}</th>
              <td>
                <strong>{pourcent(chance(id))}</strong>
              </td>
              {id === 'objet' ? (
                <td colSpan={2}>Un objet précis : {precise(CARTES_OBJET.length, chance(id))}</td>
              ) : (
                <>
                  <td>{precise(nombreDe(PAYS, id), chance(id) / 2)}</td>
                  <td>{precise(nombreDe(CAPITALES, id), chance(id) / 2)}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Pour chaque taille de pack : chance d'avoir au moins une carte de chaque rareté, et nombre moyen. */
function TableauPacks<R extends Rarete | 'objet'>({
  packs,
  lignes,
  auMoins,
  moyenne,
}: {
  packs: readonly ArticlePack[];
  lignes: readonly Ligne<R>[];
  auMoins: (r: R, n: number) => number;
  moyenne: (r: R, n: number) => number;
}) {
  return (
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
          {lignes.map(({ id, nom }) => (
            <tr key={id} data-rarete={id}>
              <th scope="row">{nom}</th>
              {packs.map((a) => (
                <Fragment key={a.id}>
                  <td>{pourcent(auMoins(id, a.cartes))}</td>
                  <td>{FORMAT.format(moyenne(id, a.cartes))}</td>
                </Fragment>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Toutes les chances du jeu : tirage, mutation, packs, coffre du jour, récompenses et combat. */
export function PageProbabilites() {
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
          muté, <strong>tous les pays et capitales sont de sa rareté</strong>, et chaque carte garde {pourcent(chanceObjet)} de chances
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
        <h2 id="titre-carte">2. Chaque carte d’un pack normal non muté</h2>
        <p>
          Chaque carte est tirée seule : objet ou non, puis la rareté, puis pays ou capitale (une chance sur deux), puis une carte au hasard
          parmi celles qui restent possibles (toutes ont la même chance). Les doublons sont possibles, y compris dans un même pack.
        </p>
        <TableauCartes lignes={LIGNES} chance={chanceCarte} />
      </section>

      <section className={page.encart} aria-labelledby="titre-packs">
        <h2 id="titre-packs">3. Ce qu’on trouve dans un pack normal</h2>
        <p>
          Mutation comprise : chance d’avoir <strong>au moins une</strong> carte de chaque rareté, et nombre moyen de
          cartes de cette rareté par pack.
        </p>
        <TableauPacks packs={PACKS_CLASSIQUES} lignes={LIGNES} auMoins={auMoinsUne} moyenne={moyenne} />
        <ul className={styles.liste}>
          <li>
            <strong>Cartes objets</strong> ({CARTES_OBJET[0]?.id} à {CARTES_OBJET.at(-1)?.id}) : {pourcent(chanceObjet)} de
            chances par carte, que le pack ait muté ou non.
          </li>
          <li>
            <strong>Packs de rareté</strong> du Marché (Pack Rare, Super pack Epic…) : 100 % de cartes de leur rareté, un
            pays ou une capitale (une chance sur deux) au hasard dans cette rareté pour chaque carte. Ils ne mutent pas et ne contiennent pas d’objet.
          </li>
          <li>
            <strong>Packs d’objets</strong> ({PACKS_OBJETS.map((p) => `${p.nom} : ${p.cartes} objets`).join(', ')}) : chacun des {CARTES_OBJET.length} objets à {pourcent(1 / CARTES_OBJET.length)}.
          </li>
          <li>
            <strong>Pack continent</strong> : une carte continent, chacun des {CARTES_CONTINENT.length} continents à{' '}
            {pourcent(1 / CARTES_CONTINENT.length)}. Il ne mute pas.
          </li>
          <li>
            <strong>Pack Nouvel An</strong> : 2 pièces différentes de son puzzle (49 pièces), toutes avec la même chance ; il
            faut environ 109 packs en moyenne pour le terminer. Il ne mute pas et ne contient aucune carte.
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
            <strong>Deck du bot</strong> (contre le bot) : tiré au hasard selon vos trophées, avec vos règles de deck et autant de cartes que vous.
            Avec 5 cartes : à 0, que des Communs, pour 5 ⚡ ; puis 10 ⚡ au plus à 500, 15 à 1 000, 19 à 1 500, 22 à 2 000 et 25 dès 2 500. Avec 6 cartes, dès que vous
            avez atteint 4 000 trophées : 2 ⚡ de plus, donc 27. À budget égal, il choisit aussi des decks de
            plus en plus forts, jusqu’à 4 000. Au-dessus de 1 500, il peut jouer un seul continent avec sa carte continent.
          </li>
          <li>
            <strong>Réflexion du bot</strong> (contre le bot) : réflexes simples au départ ; dès 900 trophées, il compare les
            suites possibles de son tour ; dès 1 250, il prévoit votre riposte ; dès 2 300, il explore bien plus de coups, et encore plus dès
            3 400 puis 3 750.
            En campagne, les trois premières étapes arrivent aux niveaux 21, 31 et 41. Il ne regarde jamais votre main.
          </li>
          <li>
            <strong>Objets du bot</strong> (contre le bot) : aucun jusqu’à 300 trophées, puis 0,5 en moyenne à 500, 1 à 1 000, 1,5 à 1 500 et 2 dès
            2 000. Il n’en a un 3e que si vous avez vous-même la 3e place, donc après un record de 3 000 : toujours au-dessus de 3 000, moins souvent si vous êtes redescendu. En campagne : aucun dans le monde
            1, 1 au plus dans le monde 2, puis autant que vous en emportez. Ils sont tirés parmi les {CARTES_OBJET.length}, tous différents (parmi les 12 plus utiles dès
            1 700 trophées).
          </li>
          <li>
            <strong>Étoiles des objets du bot</strong> : contre le bot, aucune sous 400 trophées, puis 1 ; 2 dès 1 400, 3 dès
            1 900, 4 dès 2 900 et 5 dès 3 900. En campagne, aucune avant le boss du monde 2, puis 1 dès le niveau
            21, 2 dès le 31, 3 dès le 41 et 4 dès le 46, et encore une pour un boss.
            Ses cartes Ultimes en ont 2 de moins que ses objets, 3 au plus.
          </li>
          <li>
            <strong>Talent de la Chine</strong> à 2 étoiles : +1 ou +2 ⚡ à chaque tour, une chance sur deux pour chacun.
            Celui de <strong>Tokyo</strong>, à 2 étoiles : −1 ou −2 ⚡ pour l’adversaire, avec les mêmes chances.
          </li>
          <li>
            <strong>Erreurs du bot</strong> (contre le bot) : à 0 trophée, il joue un coup au hasard 65 % du temps et finit
            son tour trop tôt 45 % du temps. Ces chances passent à 35 % et 25 % à 500 trophées, 15 % et 10 % à 1 000, 5 % et 0 % à 1 500, puis plus aucune erreur dès 2 000.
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
