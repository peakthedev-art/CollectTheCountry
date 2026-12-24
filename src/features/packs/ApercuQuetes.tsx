import { Link } from 'react-router-dom';
import { Coche } from '@/shared/Marques';
import { Icone } from '@/shared/Icone';
import { nombre } from '@/shared/format';
import { useQuetes } from '@/entities/joueur/quetes';
import styles from './ApercuQuetes.module.css';

/** Les quêtes du jour en tout petit, au-dessus des packs ; tout mène à leur page. */
export function ApercuQuetes() {
  const quetes = useQuetes();
  return (
    <Link to="/quetes" className={styles.apercu}>
      <strong>Quêtes</strong>
      <ul>
        {quetes.map(({ quete, valeur, etat }) => (
          <li key={quete.id} data-etat={etat} title={quete.objectif}>
            <Icone nom={quete.icone} />
            <span className={styles.objectif}>{quete.objectif}</span>
            <span className={styles.compte}>
              {etat === 'recuperee' ? (
                <>
                  <Coche />
                  <span className="visuellement-cache">Récupérée</span>
                </>
              ) : etat === 'prete' ? (
                'À récupérer'
              ) : (
                `${nombre(valeur)}/${nombre(quete.seuil)}`
              )}
            </span>
          </li>
        ))}
      </ul>
    </Link>
  );
}
