import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import page from '@/shared/Page.module.css';
import { carteParId, CONTINENTS, type Carte, type Continent } from '@/entities/pays';
import { marquerAlbumVu, obtenirDonnees } from '@/entities/joueur/store';
import { cartesObtenues, paysPossedes, possessions } from '@/entities/joueur/collection';
import { useJoueur } from '@/entities/joueur/useJoueur';
import { useMediaQuery } from '@/shared/useMediaQuery';
import { CarteAgrandie } from '@/entities/joueur/CarteAgrandie';
import { AlbumPuzzle } from './AlbumPuzzle';
import { ChoixAlbum } from './ChoixAlbum';
import { Livre } from './Livre';
import { PageLivre } from './PageLivre';
import { construireVues, sectionDeVue, vueDeCarte, type PageAlbum, type Vue } from './pages';

/** Identité stable d'une vue, pour garder la position quand on passe de 1 à 2 pages. */
function cleDePage(p: PageAlbum): string | null {
  if (p.type === 'sommaire') return 'sommaire';
  if (p.type === 'intro') return `intro:${p.continent}`;
  if (p.type === 'introObjets' || p.type === 'objets' || p.type === 'introSpeciales' || p.type === 'speciales') return p.type;
  if (p.type === 'cases') return `cases:${p.continent}:${p.rang}`;
  return null;
}

/** Onglets du livre : la clé de la page où mène chacun, et la section qu'il couvre. */
const ONGLETS = [
  { cle: 'sommaire', nom: 'Sommaire', section: 'sommaire' as const },
  ...CONTINENTS.map((c) => ({ cle: `intro:${c.id}`, nom: c.nom, section: c.id })),
  { cle: 'introObjets', nom: 'Objets', section: 'objets' as const },
  { cle: 'introSpeciales', nom: 'Spéciales', section: 'speciales' as const },
].map((o) => ({ ...o, actif: (vue: Vue | undefined) => sectionDeVue(vue) === o.section }));

/** Cartes obtenues depuis la dernière visite de l'album (premier exemplaire seulement). */
function calculerNouveaux(): { nouveaux: Set<string>; derniere: string | null } {
  const { ouvertures, albumVu } = obtenirDonnees();
  const cartes = cartesObtenues(ouvertures);
  const nouveaux = new Set(
    cartes.filter((c) => !c.doublon && (albumVu === null || c.date > albumVu)).map((c) => c.paysId),
  );
  return { nouveaux, derniere: cartes.at(-1)?.date ?? albumVu };
}

/**
 * Chaque arrivée sur l'album (onglet, « Voir dans l'album ») est une nouvelle visite :
 * les cartes déjà vues perdent leur badge « Nouveau ».
 */
export function PageAlbum() {
  const { key } = useLocation();
  const [params] = useSearchParams();
  return params.get('livre') === 'puzzles' ? <AlbumPuzzle key={key} /> : <Album key={key} />;
}

function Album() {
  const { ouvertures, recyclages, ameliorations } = useJoueur();
  const double = useMediaQuery('(min-width: 900px)');
  const vues = useMemo(() => construireVues(double), [double]);
  const [params] = useSearchParams();
  const carteDemandee = params.get('carte');
  const carteValide = carteDemandee && carteParId(carteDemandee) ? carteDemandee : null;

  const [depart] = useState(() => {
    if (!carteValide) return null;
    const toutes = construireVues(double);
    return toutes[vueDeCarte(toutes, carteValide)]?.map(cleDePage).find((c) => c !== null) ?? 'sommaire';
  });
  const [pose, setPose] = useState<string | null>(carteValide);
  const [agrandie, setAgrandie] = useState<Carte | null>(null);
  const [{ nouveaux, derniere }, setNouveaux] = useState(calculerNouveaux);

  // Le reflet « Nouveau » dure jusqu'à la prochaine visite.
  useEffect(() => {
    marquerAlbumVu(derniere);
  }, [derniere]);

  const possedes = useMemo(() => paysPossedes(ouvertures), [ouvertures]);
  const infos = useMemo(() => possessions(ouvertures, recyclages, ameliorations), [ouvertures, recyclages, ameliorations]);

  const agrandir = useCallback((carte: Carte) => {
    setAgrandie(carte);
    // Une carte regardée de près n'est plus « Nouveau ».
    setNouveaux((n) => (n.nouveaux.has(carte.id) ? { ...n, nouveaux: new Set([...n.nouveaux].filter((id) => id !== carte.id)) } : n));
  }, []);
  const rendre = useCallback(
    (p: PageAlbum, aller: (cle: string) => void) => (
      <PageLivre
        page={p}
        possedes={possedes}
        nouveaux={nouveaux}
        pose={pose}
        onAgrandir={agrandir}
        onAllerContinent={(c: Continent) => aller(`intro:${c}`)}
        onAllerObjets={() => aller('introObjets')}
        onAllerSpeciales={() => aller('introSpeciales')}
      />
    ),
    [possedes, nouveaux, pose, agrandir],
  );

  return (
    <>
      <h1 className={page.titre}>Album</h1>
      <ChoixAlbum actif="cartes" />
      <Livre
        vues={vues}
        double={double}
        cle={cleDePage}
        depart={depart}
        onglets={ONGLETS}
        sousTitre="Atlas de collection"
        onTourner={() => setPose(null)}
        rendre={rendre}
      />
      {agrandie && <CarteAgrandie carte={agrandie} info={infos.get(agrandie.id)} onFermer={() => setAgrandie(null)} />}
    </>
  );
}
