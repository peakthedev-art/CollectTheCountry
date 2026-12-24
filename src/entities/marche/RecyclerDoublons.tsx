import { useMemo, useState } from 'react';
import { carteParId, prixCarte } from '@/entities/pays';
import { demanderRecyclage, messageErreur } from '@/entities/joueur/api';
import { doublonsDe, lotsDeRecyclage } from '@/entities/joueur/recyclage';
import { enregistrerRecyclages, obtenirDonnees } from '@/entities/joueur/store';
import { Piece } from '@/shared/Piece';
import { nombre, pluriel } from '@/shared/format';
import { sonPieces } from '@/shared/sons';
import styles from './OuverturePack.module.css';

/** Fin d'un pack : recycle d'un clic les doublons qu'il contenait, sauf les objets. `ouverture` : son identifiant. */
export function RecyclerDoublons({ ouverture }: { ouverture: string }) {
  const [etat, setEtat] = useState<'pret' | 'envoi' | 'fait'>('pret');
  const [erreur, setErreur] = useState<string | null>(null);
  // Relevés une fois, à l'affichage du bilan : après le recyclage, le gain reste affiché.
  const doublons = useMemo(() => doublonsDe(ouverture), [ouverture]);
  if (doublons.length === 0) return null;
  const prix = doublons.reduce((s, d) => {
    const carte = carteParId(d.paysId);
    return s + (carte ? prixCarte(carte) : 0);
  }, 0);

  async function recycler() {
    setEtat('envoi');
    setErreur(null);
    try {
      for (const lot of lotsDeRecyclage(doublons)) enregistrerRecyclages((await demanderRecyclage(lot)).recyclages);
      if (obtenirDonnees().sons) sonPieces();
      setEtat('fait');
    } catch (e) {
      setErreur(messageErreur(e, 'Connexion impossible : le recyclage demande le serveur.'));
      setEtat('pret');
    }
  }

  if (etat === 'fait') {
    return (
      <p className={styles.bilan} role="status">
        {pluriel(doublons.length, 'doublon recyclé', 'doublons recyclés')} : +{nombre(prix)} <Piece />
      </p>
    );
  }
  return (
    <div className={styles.recyclage}>
      <button type="button" className={styles.secondaire} onClick={() => void recycler()} disabled={etat === 'envoi'}>
        {etat === 'envoi' ? 'Recyclage…' : `Recycler ${doublons.length > 1 ? `les ${doublons.length} doublons` : 'le doublon'}`} · +
        {nombre(prix)}&nbsp;
        <Piece />
      </button>
      <small>Vous gardez un exemplaire de chaque carte, et tous vos objets. Vous pourrez aussi le faire plus tard dans « Mes cartes ».</small>
      {erreur && <p role="alert">{erreur}</p>}
    </div>
  );
}
