import page from '@/shared/Page.module.css';

export function PageCartes() {
  return (
    <>
      <h1 className={page.titre}>Mes cartes</h1>
      <p className={page.intro}>Toutes vos cartes, doublons compris, de la plus récente à la plus ancienne.</p>
      <section className={page.encart}>
        <p>Aucune carte pour l’instant : ouvrez votre premier pack depuis l’accueil.</p>
      </section>
    </>
  );
}
