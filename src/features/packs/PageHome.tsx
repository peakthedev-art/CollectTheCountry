import page from '@/shared/Page.module.css';
import { TOTAL_PAYS } from '@/entities/pays';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { nombre } from '@/shared/format';
import styles from './PageHome.module.css';

export function PageHome() {
  const { profil } = useJoueur();
  return (
    <>
      <h1 className={page.titre}>{profil.prenom ? `Bonjour ${profil.prenom} !` : 'Collect The Country'}</h1>
      <p className={page.intro}>
        Un pack de 3 cartes toutes les 10 minutes, 5 packs en réserve au plus. Collectionnez les {nombre(TOTAL_PAYS)}{' '}
        pays du monde.
      </p>
      <section className={page.encart} aria-labelledby="titre-reserve">
        <h2 id="titre-reserve">Réserve de packs</h2>
        <p className={styles.bientot}>L’ouverture des packs arrive avec le lot 2.</p>
      </section>
      <section className={page.encart} aria-labelledby="titre-progression">
        <h2 id="titre-progression">Collection</h2>
        <p className={styles.progression}>
          <strong>0</strong> / {nombre(TOTAL_PAYS)} pays
        </p>
      </section>
    </>
  );
}
