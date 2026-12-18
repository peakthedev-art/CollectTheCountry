import { useEffect, useRef, type ReactNode } from 'react';
import styles from './Confirmation.module.css';

type Props = {
  titre: string;
  children: ReactNode;
  libelleConfirmer: string;
  danger?: boolean;
  onConfirmer: () => void;
  onAnnuler: () => void;
};

/** Fenêtre de confirmation accessible (dialog natif : focus piégé, Échap pour annuler). */
export function Confirmation({ titre, children, libelleConfirmer, danger = false, onConfirmer, onAnnuler }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
    return () => {
      d?.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogue}
      className={styles.dialogue}
      aria-labelledby="titre-confirmation"
      onCancel={(e) => {
        e.preventDefault();
        onAnnuler();
      }}
    >
      <h2 id="titre-confirmation">{titre}</h2>
      <div className={styles.texte}>{children}</div>
      <div className={styles.actions}>
        <button type="button" className={styles.annuler} onClick={onAnnuler} autoFocus>
          Annuler
        </button>
        <button type="button" className={danger ? styles.danger : styles.confirmer} onClick={onConfirmer}>
          {libelleConfirmer}
        </button>
      </div>
    </dialog>
  );
}
