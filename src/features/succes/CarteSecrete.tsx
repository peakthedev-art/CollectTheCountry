import { useEffect, useState } from 'react';
import { RevelationSpeciale, specialeParId } from '@/entities/pays';
import { paliersObtenus, PALIERS } from '@/entities/marche';
import { demanderSecrete, messageErreur } from '@/entities/joueur/api';
import { aSuivi } from '@/entities/joueur/chemin';
import { enregistrerCarte, obtenirDonnees } from '@/entities/joueur/store';
import { sonCarte } from '@/shared/sons';
import styles from './PageSucces.module.css';

const CARTE = specialeParId('S2')!;
const CHEMIN = ['/probabilites', '/a-propos'];

/** Secret : tous les badges Nerd originel, puis Probabilités → À propos → Succès, dévoilent une carte. */
function secretTrouve(): boolean {
  const { succes, ouvertures } = obtenirDonnees();
  return (
    aSuivi(CHEMIN, '/succes') &&
    paliersObtenus(succes, 'nerd') >= PALIERS &&
    !ouvertures.some((o) => o.cartes.includes(CARTE.id))
  );
}

export function CarteSecrete() {
  const [trouve] = useState(secretTrouve);
  const [essai, setEssai] = useState(0);
  const [visible, setVisible] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!trouve) return;
    let annule = false;
    demanderSecrete()
      .then(({ ouverture }) => {
        // Enregistrée avant l'animation : fermer l'onglet ne la fait pas perdre.
        enregistrerCarte(ouverture);
        if (annule) return;
        setErreur(null);
        setVisible(true);
        if (obtenirDonnees().sons) sonCarte('ultime');
      })
      .catch((e: unknown) => {
        if (!annule) setErreur(messageErreur(e, 'Vous avez trouvé quelque chose… mais il faut une connexion pour le révéler.'));
      });
    return () => {
      annule = true;
    };
  }, [trouve, essai]);

  if (visible) {
    return (
      <RevelationSpeciale
        carte={CARTE}
        texte={`Vous avez trouvé la carte secrète ! ${CARTE.description} Emportez-la en combat à la place de vos 2 objets.`}
        onFermer={() => setVisible(false)}
      />
    );
  }
  if (!erreur) return null;
  return (
    <p className={styles.erreur} role="alert">
      {erreur}{' '}
      <button type="button" className={styles.debloquer} onClick={() => setEssai((n) => n + 1)}>
        Réessayer
      </button>
    </p>
  );
}
