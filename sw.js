// service worker: קדם-אחסון של כל קבצי המשחק — עובד אופליין לגמרי.
// בכל עדכון לאפליקציה יש להעלות את מספר הגרסה כאן:
const CACHE = 'math-adventure-v32';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/main.css',
  './js/app.js',
  './js/storage.js',
  './js/audio.js',
  './js/curriculum/index.js',
  './js/curriculum/noya.js',
  './js/curriculum/alin.js',
  './js/engine/generator.js',
  './js/engine/rewards.js',
  './js/engine/islandCatalog.js',
  './js/screens/profileSelect.js',
  './js/screens/levels.js',
  './js/screens/island.js',
  './js/screens/island-common.js',
  './js/screens/park.js',
  './js/screens/letters.js',
  './js/screens/letterGame.js',
  './js/screens/voiceStudio.js',
  './js/letters/data.js',
  './js/voice/voice.js',
  './js/voice/phrases.js',
  './js/screens/exercise.js',
  './js/screens/report.js',
  './js/screens/parent.js',
  './js/screens/parentReport.js',
  './js/ui/components.js',
  './js/ui/confetti.js',
  './js/ui/math-svg.js',
  './js/ui/stage3d.js',
  './js/ui/island-view.js',
  './js/ui/pet-view.js',
  './js/ui/letter-train.js',
  './js/ui/park-view.js',
  './js/ui/island-models.js',
  './js/vendor/three.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    // cache: 'reload' — עוקף את מטמון הדפדפן, שלא ייכנסו קבצים ישנים לגרסה חדשה
    caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(e.request).catch(() => {
        // אין רשת ואין במטמון — ניווט נופל חזרה למסך הראשי
        if (e.request.mode === 'navigate') return caches.match('./index.html');
        throw new Error('offline');
      });
    })
  );
});
