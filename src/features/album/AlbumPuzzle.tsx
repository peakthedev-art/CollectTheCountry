import { useMemo, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { nombre, pluriel } from '@/shared/format';
import { useMediaQuery } from '@/shared/useMediaQuery';
import { CarteJeu, ImagePiece, piecesDe, puzzleParId, PUZZLES, specialeParId, type Carte, type Puzzle } from '@/entities/pays';
import { CASE, MARGE } from '@/entities/pays/formePiece';
import { paysPossedes, possessions } from '@/entities/joueur/collection';
import { CarteAgrandie } from '@/entities/joueur/CarteAgrandie';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { ChoixAlbum } from './ChoixAlbum';
import { Livre } from './Livre';
import { Progression } from './PageLivre';
import album from './Album.module.css';
import styles from './AlbumPuzzle.module.css';

/** Chaque puzzle a sa page de jeu (à gauche en double page) et sa page de récompense, en face. */
type PagePuzzle = { type: 'blanche' } | { type: 'sommaire' } | { type: 'plateau' | 'recompense'; puzzle: Puzzle };

const PAGES: readonly PagePuzzle[] = [
  { type: 'sommaire' },
  ...PUZZLES.flatMap((puzzle): PagePuzzle[] => [
    { type: 'plateau', puzzle },
    { type: 'recompense', puzzle },
  ]),
];
const VUES_SIMPLES = PAGES.map((p) => [p]);
const VUES_DOUBLES = Array.from({ length: PUZZLES.length + 1 }, (_, i): PagePuzzle[] =>
  i === 0 ? [{ type: 'blanche' }, PAGES[0]!] : [PAGES[2 * i - 1]!, PAGES[2 * i]!],
);

const cleDePage = (p: PagePuzzle): string | null =>
  p.type === 'blanche' ? null : p.type === 'sommaire' ? 'sommaire' : `${p.type}:${p.puzzle.id}`;

const ONGLETS = [
  { cle: 'sommaire', nom: 'Sommaire', actif: (vue?: PagePuzzle[]) => vue?.some((p) => p.type === 'sommaire') === true },
  ...PUZZLES.map(({ id, nom }) => ({
    cle: `plateau:${id}`,
    nom,
    actif: (vue?: PagePuzzle[]) => vue?.some((p) => 'puzzle' in p && p.puzzle.id === id) === true,
  })),
];

/** Album puzzle : un livre bleu, un puzzle par double page ; terminé, il donne sa carte spéciale. */
export function AlbumPuzzle() {
  const { ouvertures, recyclages, ameliorations } = useJoueur();
  const double = useMediaQuery('(min-width: 900px)');
  const [params] = useSearchParams();
  const demande = puzzleParId(params.get('puzzle') ?? '');
  const possedes = useMemo(() => paysPossedes(ouvertures), [ouvertures]);
  const infos = useMemo(() => possessions(ouvertures, recyclages, ameliorations), [ouvertures, recyclages, ameliorations]);
  const [agrandie, setAgrandie] = useState<Carte | null>(null);
  const trouvees = (p: Puzzle) => piecesDe(p).filter((x) => possedes.has(x.id)).length;

  function rendre(p: PagePuzzle, aller: (cle: string) => void) {
    switch (p.type) {
      case 'blanche':
        return <div className={album.page} aria-hidden="true" />;
      case 'sommaire':
        return (
          <section className={album.page} aria-label="Sommaire">
            <h2 className={album.titrePage}>Sommaire</h2>
            <Progression
              obtenus={PUZZLES.reduce((s, x) => s + trouvees(x), 0)}
              total={PUZZLES.reduce((s, x) => s + piecesDe(x).length, 0)}
              libelle="Progression de l’album puzzle"
              unite="pièces"
            />
            <ol className={album.sommaire}>
              {PUZZLES.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => aller(`plateau:${x.id}`)}>
                    <span>{x.nom}</span>
                    <span className={album.pointilles} aria-hidden="true" />
                    <span>
                      {trouvees(x)} / {piecesDe(x).length}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        );
      case 'plateau':
        return <Plateau puzzle={p.puzzle} possedes={possedes} />;
      case 'recompense':
        return (
          <Recompense
            puzzle={p.puzzle}
            manquantes={piecesDe(p.puzzle).length - trouvees(p.puzzle)}
            doublons={piecesDe(p.puzzle).reduce((s, x) => s + Math.max(0, (infos.get(x.id)?.exemplaires ?? 1) - 1), 0)}
            onAgrandir={setAgrandie}
          />
        );
    }
  }

  return (
    <>
      <h1 className={page.titre}>Album puzzle</h1>
      <ChoixAlbum actif="puzzles" />
      <Livre
        vues={double ? VUES_DOUBLES : VUES_SIMPLES}
        double={double}
        cle={cleDePage}
        depart={demande ? `plateau:${demande.id}` : null}
        onglets={ONGLETS}
        couleur="puzzles"
        sousTitre="Album puzzle"
        rendre={rendre}
      />
      {agrandie && <CarteAgrandie carte={agrandie} info={infos.get(agrandie.id)} onFermer={() => setAgrandie(null)} />}
    </>
  );
}

/** Page du puzzle : chaque pièce trouvée est à sa place, les autres en pointillés. */
function Plateau({ puzzle, possedes }: { puzzle: Puzzle; possedes: Set<string> }) {
  const pieces = piecesDe(puzzle);
  const trouvees = pieces.filter((p) => possedes.has(p.id)).length;
  const taille = puzzle.cote * CASE;
  const pourcent = (n: number) => `${(100 * n) / taille}%`;
  return (
    <section className={`${album.page} ${styles.pagePlateau}`} aria-label={puzzle.nom}>
      <h2 className={styles.titre}>{puzzle.nom}</h2>
      <div className={styles.cadre} data-termine={trouvees === pieces.length || undefined}>
        <div className={styles.plateau} role="img" aria-label={`${puzzle.nom} : ${trouvees} pièces placées sur ${pieces.length}`}>
          {pieces.map((p) => (
            <span
              key={p.id}
              className={styles.place}
              data-trouvee={possedes.has(p.id) || undefined}
              style={
                {
                  left: pourcent(p.colonne * CASE - MARGE),
                  top: pourcent(p.ligne * CASE - MARGE),
                  width: pourcent(CASE + 2 * MARGE),
                } as CSSProperties
              }
            >
              <ImagePiece piece={p} vide={!possedes.has(p.id)} />
            </span>
          ))}
        </div>
      </div>
      <Progression obtenus={trouvees} total={pieces.length} libelle={`Progression : ${puzzle.nom}`} unite="pièces" />
    </section>
  );
}

/** Page d'en face : la carte spéciale à gagner, ou gagnée. */
function Recompense({
  puzzle,
  manquantes,
  doublons,
  onAgrandir,
}: {
  puzzle: Puzzle;
  manquantes: number;
  doublons: number;
  onAgrandir: (c: Carte) => void;
}) {
  const carte = specialeParId(puzzle.carte)!;
  const termine = manquantes === 0;
  return (
    <section className={`${album.page} ${styles.fiche}`} aria-label={`Récompense : ${puzzle.nom}`}>
      <h2 className={styles.titre}>{termine ? 'Votre récompense' : 'À gagner'}</h2>
      <div className={styles.carte}>
        {termine ? (
          <CarteJeu carte={carte} onSelection={() => onAgrandir(carte)} />
        ) : (
          <div className={styles.mystere} aria-hidden="true">
            ?
          </div>
        )}
      </div>
      <strong>{carte.nom}</strong>
      <p>{carte.description}</p>
      <p className={styles.note}>{carte.cout} ⚡ en combat ; elle prend la place de vos 2 objets.</p>
      {!termine && <p className={styles.note}>Encore {pluriel(manquantes, 'pièce')} à trouver.</p>}
      {doublons > 0 && (
        <p className={styles.note}>
          {nombre(doublons)} en double, à recycler dans <Link to="/cartes">Mes cartes</Link>.
        </p>
      )}
      <Link to={termine ? '/jouer' : '/marche'} className={styles.bouton}>
        {termine ? 'L’emporter en combat' : 'Trouver des pièces au Marché'}
      </Link>
    </section>
  );
}
