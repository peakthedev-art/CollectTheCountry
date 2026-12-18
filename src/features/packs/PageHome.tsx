import { useEffect, useMemo, useState } from 'react';
import page from '@/shared/Page.module.css';
import { paysParId, TOTAL_PAYS, type RareteMutation } from '@/entities/pays';
import { definirPacks, enregistrerOuverture, obtenirDonnees } from '@/entities/joueur/store';
import { nombrePaysPossedes, paysPossedes } from '@/entities/joueur/collection';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { RESERVE_MAX } from '@/shared/packs';
import { duree, nombre } from '@/shared/format';
import { useEnLigne } from '@/shared/useEnLigne';
import { DEBUG_ACTIF, demanderDebugRemplir, demanderOuverture, ErreurJeu } from '@/entities/joueur/api';
import { preparerNouveauJoueur } from '@/entities/joueur/nouveauJoueur';
import { OuverturePack, type CarteTiree } from '@/entities/marche/OuverturePack';
import { Pack, SKIN_DEFAUT } from '@/entities/marche';
import { PanneauProbas } from './PanneauProbas';
import { probasDebug } from './probasDebug';
import { useReserve } from './useReserve';
import styles from './PageHome.module.css';

type Session = { numero: number; cartes: CarteTiree[] | null; mutation: RareteMutation | null };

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
  const { profil, packs, ouvertures, skinPack } = useJoueur();
  const skin = skinPack ?? SKIN_DEFAUT;
  const reserve = useReserve(packs);
  const possedes = useMemo(() => nombrePaysPossedes(paysPossedes(ouvertures)), [ouvertures]);
  const [session, setSession] = useState<Session | null>(null);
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
    if (!etat || (session && session.cartes === null)) return;
    setErreur(null);
    const numero = (session?.numero ?? 0) + 1;
    setSession({ numero, cartes: null, mutation: null });
    const avant = paysPossedes(obtenirDonnees().ouvertures);
    try {
      const r = await demanderOuverture(etat, DEBUG_ACTIF ? probasDebug() : undefined);
      // Enregistré avant tout affichage : une coupure ensuite ne fait rien perdre.
      enregistrerOuverture(r.ouverture, r.packs);
      const cartes = r.ouverture.cartes.map((id) => {
        const pays = paysParId(id);
        if (!pays) throw new Error(`Carte inconnue : ${id}`);
        const nouvelle = !avant.has(id);
        avant.add(id);
        return { pays, nouvelle };
      });
      setSession({ numero, cartes, mutation: r.mutation });
    } catch (e) {
      setSession(null);
      setErreur(messageErreur(e));
    }
  }

  async function remplirDebug() {
    setErreur(null);
    try {
      definirPacks((await demanderDebugRemplir()).packs);
    } catch (e) {
      setErreur(messageErreur(e));
    }
  }

  const disponibles = reserve?.reserve ?? 0;
  const ouvertureEnCours = session !== null && session.cartes === null;

  return (
    <>
      <h1 className={page.titre}>{profil.prenom ? `Bonjour ${profil.prenom} !` : 'Collect The Country'}</h1>
      <p className={page.intro}>
        Un pack de 3 cartes toutes les 10 minutes, {RESERVE_MAX} packs en réserve au plus. Collectionnez les{' '}
        {nombre(TOTAL_PAYS)} pays du monde.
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
              {reserve.prochain === null
                ? 'Réserve pleine : ouvrez un pack pour relancer le minuteur.'
                : `Prochain pack dans ${duree(reserve.prochain - reserve.maintenant)}`}
            </p>
            <button
              type="button"
              className={styles.ouvrir}
              onClick={() => void ouvrir()}
              disabled={disponibles < 1 || ouvertureEnCours || !enLigne}
            >
              Ouvrir un pack
            </button>
            {DEBUG_ACTIF && (
              <button type="button" className={styles.debug} onClick={() => void remplirDebug()}>
                Debug : remettre 5 packs
              </button>
            )}
            {DEBUG_ACTIF && <PanneauProbas />}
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

      <section className={page.encart} aria-labelledby="titre-progression">
        <h2 id="titre-progression">Collection</h2>
        <p className={styles.progression}>
          <strong>{nombre(possedes)}</strong> / {nombre(TOTAL_PAYS)} pays
        </p>
        <div
          className={styles.barre}
          role="progressbar"
          aria-label="Progression de la collection"
          aria-valuemin={0}
          aria-valuemax={TOTAL_PAYS}
          aria-valuenow={possedes}
        >
          <span style={{ transform: `scaleX(${possedes / TOTAL_PAYS})` }} />
        </div>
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
