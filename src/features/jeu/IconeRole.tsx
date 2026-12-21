/** Épée (attaque) ou bouclier (défense) : deux tons de la couleur du texte, pour rester nets même à 8 px. */
export function IconeRole({ role, className }: { role: 'attaque' | 'defense'; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      {role === 'attaque' ? (
        <>
          <path d="M22.5 1.5l-1 6L10.3 18.7l-5-5L16.5 2.5z" opacity=".6" />
          <path d="M22.5 1.5L7.8 16.2l-2.5-2.5L16.5 2.5z" />
          <path d="M3.2 11.8c1.3-1.3 2.5-.9 3.6.2l5.2 5.2c1.1 1.1 1.5 2.3.2 3.6l-1.4.5-3-3-2.3 2.3a2.6 2.6 0 1 1-2.1-2.1l2.3-2.3-3-3z" />
        </>
      ) : (
        <>
          <path d="M12 1c3 2.1 6.2 3 10 3v7.5c0 5.8-3.7 9.5-10 11.7C5.7 21 2 17.3 2 11.5V4c3.8 0 7-.9 10-3z" opacity=".5" />
          <path d="M12 1v22.2C5.7 21 2 17.3 2 11.5V4c3.8 0 7-.9 10-3z" />
        </>
      )}
    </svg>
  );
}
