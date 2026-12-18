import page from '@/shared/Page.module.css';

export function PageAlbum() {
  return (
    <>
      <h1 className={page.titre}>Album</h1>
      <p className={page.intro}>Le livre de collection, rangé par continent : une case numérotée pour chaque pays.</p>
      <section className={page.encart}>
        <p>Le livre à feuilleter arrive avec le lot 4.</p>
      </section>
    </>
  );
}
