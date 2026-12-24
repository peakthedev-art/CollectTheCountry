import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { pluriel } from '@/shared/format';
import { CarteJeu, ImagePiece, piecesDe, PUZZLES, specialeParId, type Carte, type Puzzle } from '@/entities/pays';
import { CASE, MARGE } from '@/entities/pays/formePiece';
import { paysPossedes, possessions } from '@/entities/joueur/collection';
import { CarteAgrandie } from '@/entities/joueur/CarteAgrandie';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { ChoixAlbum } from './ChoixAlbum';
import styles from './AlbumPuzzle.module.css';

/** Album puzzle : chaque pièce trouvée prend sa place ; terminé, un puzzle donne sa carte spéciale. */
export function AlbumPuzzle() {
  const { ouvertures, recyclages, ameliorations } = useJoueur();
  const possedes = useMemo(() => paysPossedes(ouvertures), [ouvertures]);
  const infos = useMemo(() => possessions(ouvertures, recyclages, ameliorations), [ouvertures, recyclages, ameliorations]);
  const [agrandie, setAgrandie] = useState<Carte | null>(null);
  return (
    <>
      <h1 className={page.titre}>Album puzzle</h1>
      <ChoixAlbum actif="puzzles" />
      {PUZZLES.map((p) => (
        <UnPuzzle
          key={p.id}
          puzzle={p}
          possedes={possedes}
          doublons={piecesDe(p).reduce((s, x) => s + Math.max(0, (infos.get(x.id)?.exemplaires ?? 1) - 1), 0)}
          onAgrandir={setAgrandie}
        />
      ))}
      {agrandie && <CarteAgrandie carte={agrandie} info={infos.get(agrandie.id)} onFermer={() => setAgrandie(null)} />}
    </>
  );
}

function UnPuzzle({
  puzzle,
  possedes,
  doublons,
  onAgrandir,
}: {
  puzzle: Puzzle;
  possedes: Set<string>;
  doublons: number;
  onAgrandir: (c: Carte) => void;
}) {
  const pieces = piecesDe(puzzle);
  const trouvees = pieces.filter((p) => possedes.has(p.id)).length;
  const termine = trouvees === pieces.length;
  const carte = specialeParId(puzzle.carte)!;
  const taille = puzzle.cote * CASE;
  const pourcent = (n: number) => `${(100 * n) / taille}%`;
  return (
    <section className={styles.puzzle} aria-labelledby={`titre-${puzzle.id}`}>
      <div className={styles.cadre} data-termine={termine || undefined}>
        <div className={styles.plateau} role="img" aria-label={`${puzzle.nom} : ${trouvees} pièces placées sur ${pieces.length}`}>
          {pieces.map((p, i) => (
            <span
              key={p.id}
              className={styles.place}
              data-trouvee={possedes.has(p.id) || undefined}
              style={
                {
                  left: pourcent(p.colonne * CASE - MARGE),
                  top: pourcent(p.ligne * CASE - MARGE),
                  width: pourcent(CASE + 2 * MARGE),
                  '--rang': i,
                } as CSSProperties
              }
            >
              <ImagePiece piece={p} vide={!possedes.has(p.id)} />
            </span>
          ))}
        </div>
      </div>

      <div className={styles.fiche}>
        <h2 id={`titre-${puzzle.id}`}>{puzzle.nom}</h2>
        <p className={styles.compte}>
          <strong>{trouvees}</strong> / {pieces.length} pièces
        </p>
        <div
          className={styles.barre}
          role="progressbar"
          aria-label={`Progression : ${puzzle.nom}`}
          aria-valuemin={0}
          aria-valuemax={pieces.length}
          aria-valuenow={trouvees}
        >
          <span style={{ transform: `scaleX(${trouvees / pieces.length})` }} />
        </div>
        {doublons > 0 && (
          <p className={styles.note}>
            {pluriel(doublons, 'pièce en double', 'pièces en double')}, à recycler dans <Link to="/cartes">Mes cartes</Link>.
          </p>
        )}

        <h3>{termine ? 'Votre récompense' : 'À gagner : une carte spéciale'}</h3>
        <div className={styles.recompense} data-obtenue={termine || undefined}>
          <div className={styles.carte}>
            {termine ? (
              <CarteJeu carte={carte} onSelection={() => onAgrandir(carte)} />
            ) : (
              <div className={styles.mystere} aria-hidden="true">
                ?
              </div>
            )}
          </div>
          <div>
            <strong>{carte.nom}</strong>
            <p>{carte.description}</p>
            <p className={styles.note}>{carte.cout} ⚡ en combat ; elle prend la place de vos 2 objets.</p>
          </div>
        </div>
        {termine ? (
          <Link to="/jouer" className={styles.bouton}>
            L’emporter en combat
          </Link>
        ) : (
          <Link to="/marche" className={styles.bouton}>
            Trouver des pièces au Marché
          </Link>
        )}
      </div>
    </section>
  );
}
