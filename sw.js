// Offline cache for the web app. tools/web.sh stamps VERSION (a hash of every file) and FILES:
// any change gives a new VERSION, so the phone fetches the new files and drops the old ones.
const VERSION = '83ce03caff5d';
const FILES = ["./","app.js","back_bit.wav","commands.json","cue.wav","full_left.wav","full_right.wav","fwd_bit.wav","give_way.wav","go.wav","icon-180.png","icon-192.png","icon-512.png","index.html","jam.wav","lane_left.wav","lane_right.wav","left_bit.wav","look_back.wav","manifest.webmanifest","not_here.wav","oncoming.wav","pedestrian.wav","prestart.wav","red_light.wav","right_bit.wav","sign.wav","signal.wav","soft_stop.wav","solid_line.wav","speed_20.wav","speed_40.wav","speed.wav","stalled.wav","stop_now.wav","stop_sign.wav","uturn_here.wav","wheel_straight.wav"];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // cache: 'reload' skips the HTTP cache, so a new version never caches yesterday's files.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
