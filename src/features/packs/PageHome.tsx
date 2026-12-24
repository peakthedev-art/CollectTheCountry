import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { TOTAL_CARTES, type RareteMutation } from '@/entities/pays';
import { enregistrerOuverture, obtenirDonnees } from '@/entities/joueur/store';
import { paysPossedes } from '@/entities/joueur/collection';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { RESERVE_MAX } from '@/shared/packs';
import { duree, nombre, pluriel } from '@/shared/format';
import { useEnLigne } from '@/shared/useEnLigne';
import { demanderOuverture, ErreurJeu } from '@/entities/joueur/api';
import { preparerNouveauJoueur } from '@/entities/joueur/nouveauJoueur';
import { cartesTirees, OuverturePack, Pack, SKIN_DEFAUT, type CarteTiree } from '@/entities/marche';
import { Icone } from '@/shared/Icone';
import { FIN_ROUTE, nomGainRoute, PALIERS_ROUTE, paliersARecuperer } from '@/entities/marche/route';
import { recordTrophees, tropheesJoueur } from '@/entities/marche/trophees';
import { useReserve } from './useReserve';
import styles from './PageHome.module.css';

/** Pack en cours d'ouverture ; `ouverture` : son identifiant, une fois tiré. */
type Session = { numero: number; ouverture: string | null; cartes: CarteTiree[] | null; mutation: RareteMutation | null };

function messageErreur(e: unknown): string {
  if (!(e instanceof ErreurJeu)) return 'Une erreur inattendue est survenue.';
  switch (e.code) {
    case 'reseau':
      return 'Connexion impossible : ouvrir un pack demande le serveur. Aucun pack n’a été perdu, réessayez.';
    case 'aucun-pack':
      return 'Pas encore de pack : le prochain arrive bientôt.';
    case 'signature':
      return 'L’état de vos packs a été modifié et n’est plus accepté par le serveur.';
    default:
      return e.message;
  }
}

export function PageHome() {
  const { profil, packs, ouvertures, skinPack, victoires, defaites, route } = useJoueur();
  const trophees = tropheesJoueur(victoires, defaites);
  const record = recordTrophees(victoires, defaites);
  const aRecuperer = paliersARecuperer(record, route).length;
  const prochain = PALIERS_ROUTE.find((p) => p.seuil > record);
  const skin = skinPack ?? SKIN_DEFAUT;
  const reserve = useReserve(packs);
  const [session, setSession] = useState<Session | null>(null);
  const demandeEnCours = useRef(false);
  // Le pack en cours d'ouverture ne compte qu'une fois refermé : pas de surprise gâchée.
  const cachee = session?.ouverture ?? null;
  const possedes = useMemo(
    () => paysPossedes(ouvertures.filter((o) => o.id !== cachee)).size,
    [ouvertures, cachee],
  );
  const [erreur, setErreur] = useState<string | null>(null);
  const [tentative, setTentative] = useState(0);
  const enLigne = useEnLigne();

  // Nouveau joueur : le serveur fournit la réserve de départ, signée à son heure.
  useEffect(() => {
    if (packs) return;
    preparerNouveauJoueur().catch((e: unknown) => {
      setErreur(messageErreur(e));
    });
  }, [packs, tentative]);

  async function ouvrir() {
    const etat = obtenirDonnees().packs;
    if (!etat || demandeEnCours.current) return;
    demandeEnCours.current = true;
    setErreur(null);
    const numero = (session?.numero ?? 0) + 1;
    setSession({ numero, ouverture: null, cartes: null, mutation: null });
    const avant = paysPossedes(obtenirDonnees().ouvertures);
    try {
      const r = await demanderOuverture(etat);
      // Enregistré avant tout affichage : une coupure ensuite ne fait rien perdre.
      if (!enregistrerOuverture(r.ouverture, r.packs, etat)) {
        setSession(null);
        return;
      }
      setSession({ numero, ouverture: r.ouverture.id, cartes: cartesTirees(r.ouverture, avant), mutation: r.mutation });
    } catch (e) {
      setSession(null);
      setErreur(messageErreur(e));
    } finally {
      demandeEnCours.current = false;
    }
  }

  const disponibles = reserve?.reserve ?? 0;
  const ouvertureEnCours = session !== null && session.cartes === null;

  return (
    <>
      <h1 className={page.titre}>{profil.prenom ? `Bonjour ${profil.prenom} !` : 'Collect The Country'}</h1>
      <p className={page.intro}>
        Un pack de 3 cartes toutes les 10 minutes, {RESERVE_MAX} packs en réserve au plus.
      </p>

      <section className={page.encart} aria-labelledby="titre-reserve">
        <div className={styles.enteteReserve}>
          <h2 id="titre-reserve">Réserve de packs</h2>
          {reserve && (
            <p className={styles.compte} aria-live="polite">
              <strong>{disponibles}</strong> / {RESERVE_MAX}
            </p>
          )}
        </div>

        {!enLigne && (
          <p className={styles.horsLigne} role="status">
            Hors ligne : ouvrir un pack demande une connexion. L’album, vos cartes et votre profil restent consultables.
          </p>
        )}

        {!reserve && !erreur && enLigne && <p className={styles.doux}>Préparation de votre réserve…</p>}

        {reserve && (
          <>
            <ul className={styles.packs} aria-label={`${disponibles} packs disponibles sur ${RESERVE_MAX}`}>
              {Array.from({ length: RESERVE_MAX }, (_, i) => (
                <li key={i}>
                  {i < disponibles ? (
                    <button
                      type="button"
                      className={styles.packBouton}
                      onClick={() => void ouvrir()}
                      disabled={ouvertureEnCours || !enLigne}
                      aria-label="Ouvrir un pack"
                    >
                      <Pack skin={skin} />
                    </button>
                  ) : (
                    <span className={styles.packVide} aria-hidden="true" />
                  )}
                </li>
              ))}
            </ul>
            <p className={styles.minuteur}>
              {reserve.attente === null
                ? 'Réserve pleine : ouvrez un pack pour relancer le minuteur.'
                : `Prochain pack dans ${duree(reserve.attente)}`}
            </p>
            <button
              type="button"
              className={styles.ouvrir}
              onClick={() => void ouvrir()}
              disabled={disponibles < 1 || ouvertureEnCours || !enLigne}
            >
              Ouvrir un pack
            </button>
          </>
        )}

        {erreur && (
          <div className={styles.erreur} role="alert">
            <p>{erreur}</p>
            {!packs && (
              <button
                type="button"
                className={styles.reessayer}
                onClick={() => {
                  setErreur(null);
                  setTentative((t) => t + 1);
                }}
              >
                Réessayer
              </button>
            )}
          </div>
        )}
      </section>

      <Link to="/trophees" className={styles.route} data-pret={aRecuperer > 0 || undefined}>
        <Icone nom="trophee" taille="2.6rem" />
        <span className={styles.texteRoute}>
          <strong>Route des trophées</strong>
          <span>
            {nombre(trophees)} {trophees > 1 ? 'trophées' : 'trophée'}
          </span>
          <small>
            {prochain
              ? `Prochain palier à ${nombre(prochain.seuil)} : ${nomGainRoute(prochain)}`
              : `Route terminée : ${nombre(FIN_ROUTE)} trophées atteints`}
          </small>
        </span>
        <span className={styles.actionRoute}>{aRecuperer > 0 ? `${pluriel(aRecuperer, 'récompense')} à récupérer` : 'Voir la route'}</span>
      </Link>

      <section className={page.encart} aria-labelledby="titre-progression">
        <h2 id="titre-progression">Collection</h2>
        <p className={styles.progression}>
          <strong>{nombre(possedes)}</strong> / {nombre(TOTAL_CARTES)} cartes
        </p>
        <div
          className={styles.barre}
          role="progressbar"
          aria-label="Progression de la collection"
          aria-valuemin={0}
          aria-valuemax={TOTAL_CARTES}
          aria-valuenow={possedes}
        >
          <span style={{ transform: `scaleX(${possedes / TOTAL_CARTES})` }} />
        </div>
      </section>

      <section className={page.encart} aria-labelledby="titre-jeu">
        <h2 id="titre-jeu">Le jeu</h2>
        <p>
          Collect The Country est un jeu de cartes à collectionner sur les pays du monde, gratuit et sans compte. Ouvrez
          des packs, rangez chaque pays dans l’<Link to="/album">album</Link> de son continent, puis{' '}
          <Link to="/jouer">composez un deck</Link> pour affronter le bot. Les doublons rapportent des pièces à dépenser au{' '}
          <Link to="/marche">marché</Link>, et toutes les <Link to="/probabilites">probabilités</Link> sont publiques.
        </p>
      </section>

      {session && (
        <OuverturePack
          key={session.numero}
          cartes={session.cartes}
          mutation={session.mutation}
          skin={skin}
          onFermer={() => setSession(null)}
          onSuivant={disponibles > 0 ? () => void ouvrir() : undefined}
        />
      )}
    </>
  );
}
