import { useEffect, useRef, type ReactNode } from 'react';
import { Icone } from '@/shared/Icone';
import type { NomIcone } from '@/shared/nomsIcones';
import { OuverturePack, SKIN_DEFAUT, type ArticlePack } from '@/entities/marche';
import { useJoueur } from '@/entities/joueur/useJoueur';
import type { PackTire } from './useRecompense';
import styles from './Partie.module.css';

/**
 * Fenêtre de fin de partie, ouverte une seule fois (la refermer à chaque changement rejouerait
 * son apparition). Le pack gagné s'ouvre par-dessus ; le fermer quitte la partie, sans remontrer le résultat.
 */
export function FenetreFin({
  gagne,
  icone,
  titre,
  onQuitter,
  pack,
  children,
}: {
  gagne: boolean;
  icone: NomIcone;
  titre: string;
  onQuitter: () => void;
  /** Pack à ouvrir par-dessus, une fois ses cartes reçues. */
  pack: { article: ArticlePack | undefined; tirage: PackTire | null; ouvert: boolean };
  children: ReactNode;
}) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const { skinPack } = useJoueur();

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  return (
    <>
      <dialog
        ref={dialogue}
        className={styles.fin}
        data-gagne={gagne}
        aria-labelledby="titre-fin"
        onCancel={(e) => {
          e.preventDefault();
          onQuitter();
        }}
      >
        <p className={styles.finIcone} aria-hidden="true">
          <Icone nom={icone} taille="1em" />
        </p>
        <h2 id="titre-fin">{titre}</h2>
        {children}
      </dialog>

      {pack.ouvert && pack.tirage && pack.article && (
        <OuverturePack
          cartes={pack.tirage.cartes}
          mutation={pack.tirage.mutation}
          nombreCartes={pack.article.cartes}
          rarete={pack.article.rarete}
          skin={skinPack ?? SKIN_DEFAUT}
          onFermer={onQuitter}
        />
      )}
    </>
  );
}
