// 오프라인에서도 열리도록 앱 파일을 휴대폰에 저장해 둡니다.
// 앱을 고친 뒤에는 아래 VERSION 숫자를 올려야 새 버전이 받아집니다.
const VERSION = 'daramjwi-v47';
const FILES = ['./', 'default-data.json', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'acorn-bg.svg', 'acorn.png', 'squirrel.png', 'fonts/PoorStory-Regular.woff2', 'sq-walk.png', 'sq-math.png', 'sq-english.png', 'sq-climb.png', 'sq-cheer.png', 'sq-art.png', 'sq-piano.png', 'sq-play.png', 'sq-tv.png', 'sq-beach.png', 'sq-eat.png', 'sq-happy.png', 'sq-read.png', 'sq-sleep.png', 'sq-swim.png', 'sq-school.png', 'sq-home.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  // 인터넷이 되면 새 파일, 안 되면 저장해 둔 파일
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});
