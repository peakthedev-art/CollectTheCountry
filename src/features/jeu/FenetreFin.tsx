import { useEffect, useRef, useState, type ReactNode } from 'react';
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
  retenu = false,
  pack,
  packEnPlus,
  children,
}: {
  gagne: boolean;
  icone: NomIcone;
  titre: string;
  onQuitter: () => void;
  /** Un pack gagné attend d'être ouvert : ni Échap ni le bouton retour ne ferment la fenêtre. */
  retenu?: boolean;
  /** Pack à ouvrir par-dessus, une fois ses cartes reçues. */
  pack: { article: ArticlePack | undefined; tirage: PackTire | null; ouvert: boolean };
  /** Second pack, qui s'ouvre une fois le premier refermé. */
  packEnPlus?: { article: ArticlePack | undefined; tirage: PackTire | null };
  children: ReactNode;
}) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const { skinPack } = useJoueur();
  const [second, setSecond] = useState(false);
  const affiche = second && packEnPlus ? packEnPlus : pack;
  const resteUnPack = !second && packEnPlus?.tirage && packEnPlus.article;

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
          if (!retenu) onQuitter();
        }}
        onClose={() => {
          // Android ferme de force au second retour : la fenêtre revient tant que la partie est affichée.
          const d = dialogue.current;
          if (d && !d.open) d.showModal();
        }}
      >
        <p className={styles.finIcone} aria-hidden="true">
          <Icone nom={icone} taille="1em" />
        </p>
        <h2 id="titre-fin">{titre}</h2>
        {children}
      </dialog>

      {pack.ouvert && affiche.tirage && affiche.article && (
        <OuverturePack
          key={second ? 'second' : 'premier'}
          cartes={affiche.tirage.cartes}
          mutation={affiche.tirage.mutation}
          nombreCartes={affiche.article.cartes}
          rarete={affiche.article.rarete}
          skin={skinPack ?? SKIN_DEFAUT}
          onFermer={resteUnPack ? () => setSecond(true) : onQuitter}
        />
      )}
    </>
  );
}
