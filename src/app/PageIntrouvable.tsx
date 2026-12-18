import { Link } from 'react-router-dom';

export function PageIntrouvable() {
  return (
    <>
      <h1>Page introuvable</h1>
      <p>Cette page n’existe pas dans l’atlas.</p>
      <p>
        <Link to="/">Revenir à l’accueil</Link>
      </p>
    </>
  );
}
