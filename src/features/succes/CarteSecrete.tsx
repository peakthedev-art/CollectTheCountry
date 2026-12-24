import { useEffect, useState } from 'react';
import { RevelationSpeciale, specialeParId } from '@/entities/pays';
import { paliersObtenus, PALIERS } from '@/entities/marche';
import { demanderSecrete, messageErreur } from '@/entities/joueur/api';
import { aSuivi } from '@/entities/joueur/chemin';
import { enregistrerCarte, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { sonCarte } from '@/shared/sons';
import styles from './PageSucces.module.css';

const CARTE = specialeParId('S2')!;
const CHEMIN = ['/probabilites', '/a-propos'];

/**
 * Secret : tous les badges Nerd originel, et le chemin Probabilités → À propos → Succès, dévoilent une carte.
 * Le chemin est retenu à l'arrivée ; les badges, eux, peuvent être débloqués ensuite, sans quitter la page.
 */
export function CarteSecrete() {
  const { succes, ouvertures } = useJoueur();
  const [suivi] = useState(() => aSuivi(CHEMIN, '/succes'));
  const badges = paliersObtenus(succes, 'nerd');
  const obtenue = ouvertures.some((o) => o.cartes.includes(CARTE.id));
  const pret = suivi && badges >= PALIERS && !obtenue;
  const [essai, setEssai] = useState(0);
  const [visible, setVisible] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!pret) return;
    demanderSecrete('S2')
      .then(({ ouverture }) => {
        // Demandée deux fois de suite : la première réponse a déjà tout fait.
        if (obtenirDonnees().ouvertures.some((o) => o.id === ouverture.id)) return;
        setErreur(null);
        setVisible(true);
        enregistrerCarte(ouverture);
        if (obtenirDonnees().sons) sonCarte('ultime');
      })
      .catch((e: unknown) => {
        setErreur(messageErreur(e, 'Vous avez trouvé quelque chose… mais il faut une connexion pour le révéler.'));
      });
  }, [pret, essai]);

  if (visible) {
    return (
      <RevelationSpeciale
        carte={CARTE}
        texte={`Vous avez trouvé la carte secrète ! ${CARTE.description} Emportez-la en combat à la place de vos 2 objets.`}
        onFermer={() => setVisible(false)}
      />
    );
  }
  // Bon chemin, mais badges incomplets : le dire, sinon rien ne distingue ce cas d'une mauvaise piste.
  if (suivi && !obtenue && badges < PALIERS) {
    return (
      <p className={styles.gain} role="status">
        Quelque chose se cache ici… Il vous manque des badges Nerd originel : {badges} / {PALIERS}.
      </p>
    );
  }
  if (!erreur || !pret) return null;
  return (
    <p className={styles.erreur} role="alert">
      {erreur}{' '}
      <button type="button" className={styles.debloquer} onClick={() => setEssai((n) => n + 1)}>
        Réessayer
      </button>
    </p>
  );
}
