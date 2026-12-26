// Service worker : Album, Mes cartes et Profil restent consultables sans réseau.
// /api/ n'est jamais mis en cache : ouvrir un pack, exporter et importer demandent le serveur.
const VERSION = 'ctc-v4';
const COQUILLE = ['/', '/index.html', '/theme-initial.js', '/favicon.svg'];

self.addEventListener('install', (evenement) => {
  evenement.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(COQUILLE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evenement) => {
  evenement.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

function mettreEnCache(requete, reponse) {
  if (reponse.ok && reponse.type === 'basic') {
    const copie = reponse.clone();
    caches.open(VERSION).then((cache) => cache.put(requete, copie));
  }
  return reponse;
}

self.addEventListener('fetch', (evenement) => {
  const requete = evenement.request;
  const url = new URL(requete.url);
  if (requete.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  // Version en ligne : toujours demandée au serveur (voir src/entities/joueur/miseAJour.ts).
  if (url.pathname === '/version.json') return;

  // Pages : réseau d'abord, sans passer par le cache du navigateur (un onglet rouvert y reprendrait une ancienne version), sinon la coquille en cache.
  if (requete.mode === 'navigate') {
    evenement.respondWith(
      fetch(requete, { cache: 'no-cache' })
        .then((reponse) => mettreEnCache('/index.html', reponse))
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  // Fichiers versionnés (/fichiers/) et images : cache d'abord. Absents du cache, ils viennent du réseau sans passer
  // par le cache du navigateur, qui peut avoir gardé une erreur.
  evenement.respondWith(
    caches.match(requete).then((enCache) => enCache ?? fetch(requete, { cache: 'reload' }).then((reponse) => mettreEnCache(requete, reponse))),
  );
});
