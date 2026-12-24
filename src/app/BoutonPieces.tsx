import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RevelationSpeciale, specialeParId } from '@/entities/pays';
import { demanderSecrete, messageErreur } from '@/entities/joueur/api';
import { soldePieces } from '@/entities/joueur/collection';
import { enregistrerCarte, obtenirDonnees } from '@/entities/joueur/store';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { nombre } from '@/shared/format';
import { Piece } from '@/shared/Piece';
import { sonCarte } from '@/shared/sons';
import styles from './EnTete.module.css';

const CARTE = specialeParId('S4')!;

/** Ce que disent les pièces, clic après clic. Le clic suivant donne la carte secrète. */
const REPLIQUES = [
  'Tu fais quoi ?',
  'Tu crois que tu vas multiplier tes pièces ?',
  'Ce bouton sert à rien',
  'Tu m’écoutes ?',
  'J’ai pas l’impression…',
  'Si seulement tu n’étais pas une tête de mule',
  'En vrai ça commence à faire mal…',
  'Arrête de me taper !',
  'Sérieux stp',
  'Tu comprends pas quoi dans stop ?',
  'Tu veux que je te donne de l’argent pour arrêter ? Tu es fou !',
  'STP, je souffre…',
  'C’est bon, je te parle plus…',
  '…',
  '…',
  '…',
  '…',
  'Tu me fais encore mal là…',
  'C’est bon tu as gagné, au revoir',
] as const;

/** Durée d'affichage d'une réplique, en millisecondes. */
const DUREE_REPLIQUE = 4_000;

/** Pièces du joueur, dans l'en-tête. Secret : à force de cliquer dessus, elles cèdent et donnent la carte Banque. */
export function BoutonPieces() {
  const joueur = useJoueur();
  const pieces = soldePieces(joueur);
  const obtenue = joueur.ouvertures.some((o) => o.cartes.includes(CARTE.id));
  const [clics, setClics] = useState(0);
  const [bulle, setBulle] = useState<{ numero: number; texte: string } | null>(null);
  const [revelee, setRevelee] = useState(false);
  const enCours = useRef(false);

  useEffect(() => {
    if (!bulle) return;
    const minuteur = window.setTimeout(() => setBulle(null), DUREE_REPLIQUE);
    return () => {
      window.clearTimeout(minuteur);
    };
  }, [bulle]);

  const dire = (texte: string) => setBulle((b) => ({ numero: (b?.numero ?? 0) + 1, texte }));

  async function cliquer() {
    if (enCours.current) return;
    if (obtenue) {
      dire(REPLIQUES.at(-1)!);
      return;
    }
    const replique = REPLIQUES[clics];
    if (replique !== undefined) {
      setClics(clics + 1);
      dire(replique);
      return;
    }
    enCours.current = true;
    try {
      const { ouverture } = await demanderSecrete('S4');
      enregistrerCarte(ouverture);
      setBulle(null);
      setClics(0);
      setRevelee(true);
      if (obtenirDonnees().sons) sonCarte('ultime');
    } catch (e) {
      // Le compte est gardé : le prochain clic redemande la carte.
      dire(messageErreur(e, 'J’allais te donner quelque chose… mais il faut une connexion. Reclique plus tard.'));
    } finally {
      enCours.current = false;
    }
  }

  return (
    <div className={styles.zonePieces}>
      <button type="button" className={styles.pieces} onClick={() => void cliquer()}>
        {/* La clé relance la petite animation à chaque changement. */}
        <span key={pieces} className={styles.solde}>
          <span
            key={bulle?.numero ?? 0}
            className={bulle ? styles.secousse : undefined}
            style={{ '--force': `${2 + clics / 3}px` } as CSSProperties}
          >
            <Piece taille="1.25em" />
          </span>
          {nombre(pieces)}
        </span>
        <span className="visuellement-cache"> pièces</span>
      </button>
      <div role="status">
        {bulle && (
          <p key={bulle.numero} className={styles.bulle}>
            {bulle.texte}
          </p>
        )}
      </div>
      {revelee && (
        <RevelationSpeciale
          carte={CARTE}
          texte={`Vous avez fait craquer la banque ! ${CARTE.description} Emportez-la en combat à la place de vos 2 objets.`}
          onFermer={() => setRevelee(false)}
        />
      )}
    </div>
  );
}
