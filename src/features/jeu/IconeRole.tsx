/** Épée (attaque) ou bouclier (défense), pleins pour rester lisibles à 8 px, dans la couleur du texte. */
export function IconeRole({ role, className }: { role: 'attaque' | 'defense'; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      {role === 'attaque' ? (
        <path d="M15 1l-.6 4.2-6.7 6.7 1.3 1.3-1.3 1.3-2.2-2.2-2.3 2.3a1.2 1.2 0 0 1-1.8-1.8l2.3-2.3-2.2-2.2 1.3-1.3 1.3 1.3 6.7-6.7z" />
      ) : (
        <path d="M8 .8l6.2 2.2v4.6c0 3.7-2.5 6.3-6.2 7.7-3.7-1.4-6.2-4-6.2-7.7V3z" />
      )}
    </svg>
  );
}
