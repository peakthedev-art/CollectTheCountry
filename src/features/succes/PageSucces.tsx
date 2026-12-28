import { useMemo, useState } from 'react';
import page from '@/shared/Page.module.css';
import { Icone } from '@/shared/Icone';
import { Piece } from '@/shared/Piece';
import { nombre } from '@/shared/format';
import { useEnLigne } from '@/shared/useEnLigne';
import type { RareteMutation } from '@/entities/pays';
import {
  articleParId,
  atteint,
  BADGES,
  CATEGORIES_SUCCES,
  cartesTirees,
  OuverturePack,
  paliersObtenus,
  PALIERS,
  SKIN_DEFAUT,
  type ArticlePack,
  type CategorieSucces,
  type CarteTiree,
  type Mesures,
} from '@/entities/marche';
import { demanderSucces, messageErreur } from '@/entities/joueur/api';
import { paysPossedes } from '@/entities/joueur/collection';
import { enregistrer, obtenirDonnees } from '@/entities/joueur/store';
import { mesuresJoueur } from '@/entities/joueur/succes';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { CarteSecrete } from './CarteSecrete';
import styles from './PageSucces.module.css';

type EtatBadge = 'obtenu' | 'pret' | 'prochain' | 'cache';
type Palier = CategorieSucces['paliers'][number];
type Ouverture = { article: ArticlePack; cartes: CarteTiree[]; mutation: RareteMutation | null };

const MESURES_OUI_NON = new Set<keyof Mesures>(['prenom', 'apropos', 'themes', 'decor']);

function libelleGain(p: Palier): string {
  if (p.gain.pack) return articleParId(p.gain.pack)?.nom ?? 'Pack';
  return `${nombre(p.gain.pieces)} pièces`;
}

function progression(p: Palier, mesures: Mesures): string {
  const valeur = mesures[p.mesure];
  if (MESURES_OUI_NON.has(p.mesure)) return valeur >= 1 ? 'Fait' : 'Pas encore fait';
  const suffixe = p.mesure === 'album' ? ' %' : '';
  return `${nombre(Math.min(valeur, p.seuil))}${suffixe} / ${nombre(p.seuil)}${suffixe}`;
}

/**
 * Succès : une carte par catégorie, 4 badges à débloquer dans l'ordre (Bronze, Argent, Doré, Diamant),
 * dont on voit le défi et la récompense en le touchant ; le serveur vérifie et signe chaque badge.
 */
export function PageSucces() {
  const joueur = useJoueur();
  const enLigne = useEnLigne();
  const mesures = useMemo(() => mesuresJoueur(joueur), [joueur]);
  const [choisi, setChoisi] = useState<{ categorie: string; palier: number } | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [erreur, setErreur] = useState<{ categorie: string; texte: string } | null>(null);
  const [gain, setGain] = useState<{ categorie: string; texte: string } | null>(null);
  const [ouverture, setOuverture] = useState<Ouverture | null>(null);

  const obtenusTotal = CATEGORIES_SUCCES.reduce((s, c) => s + paliersObtenus(joueur.succes, c.id), 0);

  function etatDe(c: CategorieSucces, palier: number): EtatBadge {
    const obtenus = paliersObtenus(joueur.succes, c.id);
    if (palier <= obtenus) return 'obtenu';
    if (palier > obtenus + 1) return 'cache';
    return atteint(c.paliers[palier - 1]!, mesures) ? 'pret' : 'prochain';
  }

  async function debloquer(c: CategorieSucces, palier: number) {
    const cle = `${c.id}-${palier}`;
    if (enCours) return;
    setErreur(null);
    setGain(null);
    setEnCours(cle);
    const avant = paysPossedes(obtenirDonnees().ouvertures);
    try {
      const r = await demanderSucces(c.id, palier);
      enregistrer('succes', r.succes, r.ouverture);
      const p = c.paliers[palier - 1]!;
      const article = p.gain.pack ? articleParId(p.gain.pack) : undefined;
      if (r.ouverture && article?.type === 'pack') {
        setOuverture({ article, cartes: cartesTirees(r.ouverture, avant), mutation: r.mutation });
      }
      setGain({ categorie: c.id, texte: `Badge ${BADGES[palier - 1]!.nom} débloqué : ${libelleGain(p)} !` });
    } catch (e) {
      setErreur({ categorie: c.id, texte: messageErreur(e, 'Connexion impossible : débloquer un badge demande le serveur.') });
    } finally {
      setEnCours(null);
    }
  }

  return (
    <>
      <h1 className={page.titre}>Succès</h1>
      <CarteSecrete />
      <p className={page.intro}>
        Quatre badges par catégorie, à débloquer dans l’ordre : Bronze, Argent, Doré puis Diamant. Touchez un badge pour
        voir son défi et sa récompense.
      </p>
      <p className={styles.total}>
        <Icone nom="medaille" /> <strong>{obtenusTotal}</strong> / {CATEGORIES_SUCCES.length * PALIERS} badges
      </p>

      <ul className={styles.categories}>
        {CATEGORIES_SUCCES.map((c) => {
          const obtenus = paliersObtenus(joueur.succes, c.id);
          const pret = BADGES.some((b) => etatDe(c, b.palier) === 'pret');
          const palierChoisi = choisi?.categorie === c.id ? choisi.palier : null;
          return (
            <li key={c.id} className={styles.categorie} data-ouverte={palierChoisi !== null || undefined} data-pret={pret || undefined}>
              <div className={styles.entete}>
                <span className={styles.icone} aria-hidden="true">
                  <Icone nom={c.icone} taille="1em" />
                </span>
                <span className={styles.nom}>
                  <strong>{c.nom}</strong>
                  <small>
                    {obtenus} / {PALIERS} badges
                    {pret && <span className={styles.aDebloquer}>1 à débloquer</span>}
                  </small>
                </span>
                <div className={styles.badges} role="group" aria-label={`Badges ${c.nom}`}>
                  {BADGES.map((b) => {
                    const etat = etatDe(c, b.palier);
                    const actif = palierChoisi === b.palier;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={styles.emplacement}
                        data-etat={etat}
                        aria-pressed={actif}
                        aria-label={`${c.nom}, badge ${b.nom} : ${
                          etat === 'obtenu' ? 'obtenu' : etat === 'pret' ? 'prêt à débloquer' : 'verrouillé'
                        }`}
                        onClick={() => setChoisi(actif ? null : { categorie: c.id, palier: b.palier })}
                      >
                        <span className={styles.badge} data-badge={b.id} data-etat={etat}>
                          <span className={styles.motif} aria-hidden="true">
                            <Icone nom={c.icone} taille="1em" />
                          </span>
                        </span>
                        <span className={styles.nomBadge}>{b.nom}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {palierChoisi !== null && (
                <Details
                  categorie={c}
                  palier={palierChoisi}
                  etat={etatDe(c, palierChoisi)}
                  mesures={mesures}
                  enCours={enCours}
                  enLigne={enLigne}
                  onDebloquer={() => void debloquer(c, palierChoisi)}
                />
              )}
              {gain?.categorie === c.id && (
                <p className={styles.gain} role="status">
                  {gain.texte}
                </p>
              )}
              {erreur?.categorie === c.id && (
                <p className={styles.erreur} role="alert">
                  {erreur.texte}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {ouverture && (
        <OuverturePack
          cartes={ouverture.cartes}
          mutation={ouverture.mutation}
          nombreCartes={ouverture.article.cartes}
          rarete={ouverture.article.rarete}
          continent={ouverture.article.continent === true}
          skin={joueur.skinPack ?? SKIN_DEFAUT}
          onFermer={() => setOuverture(null)}
        />
      )}
    </>
  );
}

/** Badge touché : son défi, où en est le joueur, sa récompense, et le bouton pour le débloquer. */
function Details({
  categorie,
  palier,
  etat,
  mesures,
  enCours,
  enLigne,
  onDebloquer,
}: {
  categorie: CategorieSucces;
  palier: number;
  etat: EtatBadge;
  mesures: Mesures;
  enCours: string | null;
  enLigne: boolean;
  onDebloquer: () => void;
}) {
  const badge = BADGES[palier - 1]!;
  const p = categorie.paliers[palier - 1]!;
  const statut =
    etat === 'obtenu'
      ? 'Obtenu ✓'
      : etat === 'cache'
        ? `Après le badge ${BADGES[palier - 2]!.nom}`
        : `${progression(p, mesures)}${categorie.depuis ? ` · compté depuis la version ${categorie.depuis}` : ''}`;
  return (
    <div className={styles.details} data-etat={etat}>
      <span className={styles.miniBadge} data-badge={badge.id} aria-hidden="true" />
      <span className={styles.objectif}>
        <strong>
          {badge.nom} · {p.objectif}
        </strong>
        <small>{statut}</small>
      </span>
      <span className={styles.recompense}>
        <small>Récompense</small>
        <strong>
          {p.gain.pack ? (
            libelleGain(p)
          ) : (
            <>
              {nombre(p.gain.pieces)} <Piece />
            </>
          )}
        </strong>
      </span>
      {etat === 'pret' && (
        <button type="button" className={styles.debloquer} onClick={onDebloquer} disabled={enCours !== null || !enLigne}>
          {enCours === `${categorie.id}-${palier}` ? 'Déblocage…' : 'Débloquer'}
        </button>
      )}
    </div>
  );
}
