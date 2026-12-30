// Only public fingerprinted photos in this release. No HTML, API or JavaScript storage.
const approved = new Map(Object.entries({
    "../assets/images/hero/forest-900.webp?vt=0889fc5701592090": "0889fc57015920901ec791a0cc764b2a3796f5fc03f0b43346986b3ce823f7f1",
    "../assets/images/hero/forest-1920.webp?vt=7528be3715022457": "7528be3715022457e92e900a7427c95ebdbfada4aa94f1076ec515e80ceba458",
    "../assets/images/hero/plant-1984.webp?vt=616db276f395f707": "616db276f395f707a7e9d7a7a6bfcb29e8512ce8102219994463ebcff5fc97e0",
    "../assets/images/hero/plant-960.webp?vt=4bb29e11cd6e1c40": "4bb29e11cd6e1c40951aeaa88c841c3eeac9600eb2c55fe58a3fcaca154f12f8",
    "../assets/images/hero/valley-1920.webp?vt=ae78e63be235871f": "ae78e63be235871fc7b7220b3235caf91304f0f166da97ecf4c287a859efde55",
    "../assets/images/hero/valley-900.webp?vt=21252c98500aa166": "21252c98500aa166ee5ce704ec7bc0349094a75b9d5c00ab6f99ca28e4b17b79",
    "../assets/images/hero/branch.webp?vt=a4077a5e91fe28c5": "a4077a5e91fe28c52c81cb397b140a7deb25881d04fcdb82cc9c99b38dfb0662",
    "../assets/images/stories/coast-480.webp?vt=ca70bdddf5167af8": "ca70bdddf5167af8af70a19f5f691addf0b2907d5408b54b5a83c78677104bcc",
    "../assets/images/stories/classroom-480.webp?vt=0f3a775250ebe069": "0f3a775250ebe06936d10461165dc2a52cdddce97e5b670806c96e7e181068fd",
    "../assets/images/stories/planting-480.webp?vt=3b0696217b128775": "3b0696217b12877572b8956364f0c0ee795a1328c35fd77252634d3192f57fa2",
    "../assets/images/stories/wildlife-480.webp?vt=edf81746a14e9db1": "edf81746a14e9db102078a749ea3d0d35ed684d2e1b3e060f4064268b2cb55ba",
    "../assets/images/stories/pantry-480.webp?vt=5457a77f772848cc": "5457a77f772848cc8afb829a3faae5bee898ff49d140229b17bb38b2eed1995d",
    "../assets/images/stories/planning-480.webp?vt=df3882e82026d4c2": "df3882e82026d4c2d7cc7a1c7eeb3f8d9633cade01accf1e10c55effdabb86ff",
    "../assets/images/stories/visit.webp?vt=687cf1e7a6656758": "687cf1e7a6656758b6b3f5a788ca51d20b3917bdee97c759053fca4880170dae",
    "../assets/images/stories/pantry.webp?vt=256589241c2a92b1": "256589241c2a92b1df8992e7d332c2a19f2fd6fc28b8b21cf32c1d9ddafd8fc3",
    "../assets/images/stories/planning.webp?vt=fe42cfe601541159": "fe42cfe601541159d3ab4a4097e8ba3fc26a9e7e9ec8fe405885e7bbb7e71f06",
    "../assets/images/stories/pond.webp?vt=703c776e7ac5fb88": "703c776e7ac5fb88741b4a2800e30bbab548b37f368e7aaa71abb3d3e7043b46"
}).map(([url, digest]) => [new URL(url, self.location.href).href, digest]));
const prefix = 'vt-photo-' + encodeURIComponent(self.registration.scope) + '-';
const name = prefix + '5186a922e57b6e4e';
const ttl = 7 * 86400000;
self.addEventListener('activate', e => e.waitUntil((async () => {
    try { for (const key of await caches.keys()) if (key.startsWith(prefix) && key !== name) await caches.delete(key) } catch { }
})()));
async function photo(request) {
    let cache;
    try {
        cache = await caches.open(name);
        const item = await cache.match(request.url);
        if (item && Date.now() - Number(item.headers.get('x-vt-time')) < ttl) return item;
        if (item) await cache.delete(request.url);
    } catch { }
    const res = await fetch(request.url, { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-cache' });
    if (cache && res.status === 200 && res.headers.get('content-type')?.startsWith('image/webp') &&
        !/private|no-store|no-cache/i.test(res.headers.get('cache-control') || '') && !res.headers.has('vary')) {
        try {
            const bytes = await res.clone().arrayBuffer();
            const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('');
            if (digest === approved.get(request.url)) await cache.put(request.url, new Response(bytes, { headers: { 'content-type': 'image/webp', 'x-vt-time': String(Date.now()) } }));
        } catch { }
    }
    return res;
}
self.addEventListener('fetch', event => {
    const r = event.request;
    if (r.method !== 'GET' || r.headers.has('authorization') || r.headers.has('range')) return;
    if (r.destination === 'image' && approved.has(r.url)) event.respondWith(photo(r));
    if (r.mode === 'navigate' && ['index.html', 'volunteers.html', 'community.html', 'quiz.html', 'global-phrases.html'].some(p => r.url === new URL(p, self.location.href).href)) {
        event.respondWith(fetch(r).catch(() => new Response(
            '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>VolunTree Offline</title><main style="font:18px system-ui;color:#194a39;margin:12% auto;padding:24px;max-width:440px"><h1>VolunTree</h1><p>Koneksi terputus. Sambungkan kembali untuk melihat informasi terbaru.</p><p>Offline. Reconnect for current listings.</p><a href="">Coba lagi / Retry</a></main>',
            { status: 503, headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' } })));
    }
});
