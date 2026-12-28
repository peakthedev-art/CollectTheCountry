import { useContext, useEffect, useState, type AnimationEvent, type CSSProperties } from 'react';
import { effetTalent, estCapitale, estCarteObjet, RENFORT_CONTINENT, Silhouette, SkinCartes, SymboleObjet } from '@/entities/pays';
import { Icone } from '@/shared/Icone';
import { Embleme } from '@/shared/Logo';
import { pluriel } from '@/shared/format';
import { IconeRole } from './IconeRole';
import type { ApercuDefense, CarteEnJeu } from './moteur';
import styles from './Partie.module.css';

type Props = {
  carte: CarteEnJeu;
  /** Coût de pose affiché (cartes en main) ; plus bas que son coût normal s'il est réduit. */
  cout?: number;
  selectionnee?: boolean;
  ciblable?: boolean;
  /** Carte à choisir pour l'action en cours. */
  choisissable?: boolean;
  /** Carte détruite (cimetière). */
  detruite?: boolean;
  /** Effet du dernier coup sur la carte (clé = id du coup, pour rejouer l'animation). */
  effet?: { id: number; type: 'attaque' | 'soin'; valeur: number } | null;
  /** Animation jouée au montage (la clé du parent la relance). */
  anim?: 'pose' | 'attaque-haut' | 'attaque-bas' | 'touche' | 'soin' | 'revit' | 'detruite';
  /** Soin ou objet en préparation : défense avant et après, à la place des scores. */
  apercu?: ApercuDefense | null;
  onClick?: () => void;
  libelle?: string;
  /** Carte du joueur : elle porte son skin de cartes. */
  habillee?: boolean;
};

/** Durée d'affichage du chiffre d'un effet, en ms (voir .degats dans le CSS). */
const DUREE_EFFET = 1100;

/** Carte compacte du plateau : drapeau, nom, pouvoir, défense restante. */
export function CarteCombat({
  carte,
  cout,
  selectionnee,
  ciblable,
  choisissable,
  detruite,
  effet,
  anim,
  apercu,
  onClick,
  libelle,
  habillee = false,
}: Props) {
  const skin = useContext(SkinCartes);
  // Une animation d'action ne se joue qu'une fois : finie, on retire l'attribut pour qu'aucun changement
  // de style ne la relance. Une carte détruite (fantôme) disparaît alors pour de bon.
  const [finie, setFinie] = useState(false);
  // Le chiffre (+100, −45…) s'affiche une fois : devenir cliquable change l'élément et relancerait son animation.
  const [effetVu, setEffetVu] = useState<number | null>(null);
  const idEffet = effet?.id ?? null;
  useEffect(() => {
    if (idEffet === null) return;
    const minuteur = window.setTimeout(() => setEffetVu(idEffet), DUREE_EFFET);
    return () => {
      window.clearTimeout(minuteur);
    };
  }, [idEffet]);
  if (finie && anim === 'detruite') return null;
  const surFin = (e: AnimationEvent) => {
    if (e.target === e.currentTarget && !e.pseudoElement && anim) setFinie(true);
  };
  const contenu = (
    <>
      {cout !== undefined && (
        <span className={styles.cout} data-reduit={cout < carte.cout || undefined}>
          {cout} <Icone nom="eclair" taille="1.1em" />
        </span>
      )}
      {carte.usine && estCarteObjet(carte.paysId) ? (
        <SymboleObjet id={carte.paysId} className={styles.symboleUsine} />
      ) : estCapitale({ id: carte.paysId }) ? (
        <span className={`${styles.drapeau} ${styles.ville}`}>
          <img src={carte.image} alt="" />
          <Silhouette id={carte.paysId} />
        </span>
      ) : (
        <img src={carte.image} alt="" className={styles.drapeau} />
      )}
      {(carte.inoffensive > 0 || carte.bloquee > 0 || carte.gaz > 0 || carte.usine || (habillee && carte.piege)) && (
        <span className={styles.etats}>
          {carte.inoffensive > 0 && (
            <span data-etat="inoffensive" title={`Inoffensif : elle ne peut pas attaquer, encore ${pluriel(carte.inoffensive, 'tour')}`}>
              ✕ {carte.inoffensive}
            </span>
          )}
          {carte.bloquee > 0 && (
            <span data-etat="bloquee" title={`Bloqueur : elle ne peut ni changer de place ni être soignée, encore ${pluriel(carte.bloquee, 'tour')}`}>
              ✕ {carte.bloquee}
            </span>
          )}
          {carte.gaz > 0 && (
            <span data-etat="gaz" title={`Gaz lacrymogène : −${carte.gaz} de défense à chaque tour`}>
              −{carte.gaz}
            </span>
          )}
          {habillee && carte.piege && (
            <span data-etat="piege" title={`Retour à l’envoyeur : la prochaine attaque renvoie ${carte.piege.renvoi} % de ses dégâts`}>
              ↩
            </span>
          )}
          {carte.usine && (
            <span data-etat="usine" title={`Usine : encore ${pluriel(carte.usine.tours, 'tour')}`}>
              +{carte.usine.force} {carte.usine.type === 'eclairs' ? '⚡' : '🛡'} · {carte.usine.tours} t.
            </span>
          )}
        </span>
      )}
      {(carte.renfort || carte.rarete === 'continent') && (
        <span
          className={styles.bonus}
          title={
            carte.renfort
              ? `Renfort de sa carte continent : +${carte.renfort.pouvoir} d’attaque, +${carte.renfort.defense} de défense`
              : 'Renforce vos pays de ce continent tant qu’elle est sur le plateau'
          }
        >
          +{RENFORT_CONTINENT * 100} %
        </span>
      )}
      {carte.talent && (
        <span
          className={styles.talent}
          title={`Talent d’une Ultime : +${carte.talent.pourcent} % ${carte.talent.defense > 0 ? 'de défense' : 'd’attaque'}`}
        >
          ★ +{carte.talent.pourcent} %
        </span>
      )}
      {carte.etoiles > 0 && (
        <span className={styles.etoilesCarte} title={`Talent : ${effetTalent(carte.paysId, carte.etoiles)}`}>
          {'★'.repeat(carte.etoiles)}
        </span>
      )}
      <span className={styles.nomCarte}>{carte.nom}</span>
      {apercu && (
        <span className={styles.apercu} data-sens={apercu.apres > apercu.avant ? 'soin' : apercu.apres < apercu.avant ? 'perte' : undefined}>
          <span>
            <IconeRole role="defense" className={styles.icone} />
            {apercu.avant}
            {apercu.apres !== apercu.avant && <strong>→{apercu.apres}</strong>}
          </span>
          <small>sur {apercu.max}</small>
        </span>
      )}
      <span className={styles.stats} hidden={!!apercu}>
        {carte.rarete !== 'continent' && carte.rarete !== 'usine' && (
          <span className={styles.pouvoir} title="Pouvoir : dégâts de 50 % à 100 % de cette valeur">
            <IconeRole role="attaque" className={styles.icone} />
            {carte.pouvoir}
          </span>
        )}
        <span className={styles.defense} title="Défense restante">
          <IconeRole role="defense" className={styles.icone} />
          {carte.defense}
        </span>
      </span>
      {detruite && carte.revivee && <span className={styles.note}>Déjà revenue</span>}
      <span className={styles.vie} aria-hidden="true">
        <span style={{ '--vie': carte.defense / carte.defenseMax } as CSSProperties} />
      </span>
      {effet && effet.id !== effetVu && (
        <span key={effet.id} className={styles.degats} data-type={effet.type} aria-hidden="true">
          {effet.type === 'soin' ? '+' : '−'}
          {effet.valeur}
        </span>
      )}
    </>
  );
  const attributs = {
    className: styles.carte,
    'data-rarete': carte.rarete,
    'data-skin': (habillee && carte.rarete !== 'continent' && carte.rarete !== 'usine' && skin) || undefined,
    'data-etoiles': carte.etoiles || undefined,
    'data-selectionnee': selectionnee || undefined,
    'data-ciblable': ciblable || undefined,
    'data-choisissable': choisissable || undefined,
    'data-detruite': detruite || undefined,
    'data-anim': finie ? undefined : anim,
    onAnimationEnd: surFin,
  };
  return onClick ? (
    <button type="button" {...attributs} onClick={onClick} aria-label={`${libelle ?? carte.nom}${apercu ? `, défense ${apercu.avant}${apercu.apres !== apercu.avant ? `, ${apercu.apres} après` : ''}, sur ${apercu.max}` : ''}`}>
      {contenu}
    </button>
  ) : (
    <div {...attributs}>{contenu}</div>
  );
}

export function DosCarte() {
  return (
    <div className={styles.dos} aria-hidden="true">
      <Embleme />
    </div>
  );
}
