/*! © Noche de El Vítor — Todos los derechos reservados. Prohibida su copia o reutilización. nochedelvitor.es */
/* ¡Vítor! en vivo — trabajador de la app instalada.
   Guarda los archivos propios para que la app abra al instante y aguante cortes de cobertura.
   Los avisos, fotos y el mapa vienen siempre de la red (no se guardan aquí). */
const VERSION = 'vitor2026-12-11a';  // el año va delante: cada edición tiene su propia copia
const BASE = ['./', 'app.js', 'config.js', 'datos.js', 'patrimonio.js', 'gastronomia.js', 'fiesta.js',
  'manifest.webmanifest', 'lib/leaflet.js', 'lib/leaflet.css', 'lib/supabase.js', 'audio/campanas-horcajo.mp3', 'img/portada-estandarte.jpg', 'iconos/icono-192.png', 'iconos/icono-512.png', 'iconos/apple-touch-icon.png',
  'fuentes/big-shoulders-display-latin-800-normal.woff2', 'fuentes/atkinson-hyperlegible-latin-400-normal.woff2',
  'fuentes/atkinson-hyperlegible-latin-700-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(BASE).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.searchParams.has('nv')) return;   // comprobación de versión: siempre a la red, sin guardar
  // Supabase (por el intermediario /sb/) siempre a la red y sin guardar: si no, los avisos y posiciones se quedaban congelados
  if (u.pathname.includes('/sb/')) return;
  if (r.mode === 'navigate') {
    // La página: primero la red (para recibir actualizaciones); sin cobertura, la guardada
    const pag = u.pathname.includes('/moderador') ? 'moderador/index.html' : 'index.html';   // el acceso «Moderar» tiene su propia página
    // Con la plaza llena la red va a tirones: si en 5 s no llega la página, se sirve la guardada
    e.respondWith(conPlazo(fetch(r), 5000).then(res => {
      if (res.redirected) return Response.redirect(res.url, 302);   // Safari no acepta páginas «redirigidas» servidas por el trabajador
      if (res.ok) { const c = res.clone(); caches.open(VERSION).then(k => k.put(pag, c)); }
      return res;
    }).catch(() => caches.match(pag).then(g => g || caches.match('./')).then(g => g || new Response(
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="background:#141B3A;color:#F6F1E4;font:18px system-ui;padding:40px 24px">' +
      '<h2 style="color:#E8B547">Sin conexión</h2><p>No se ha podido cargar la app. Comprueba la cobertura y vuelve a intentarlo.</p><p><a style="color:#E8B547" href="./">Reintentar</a></p>',
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))));
    return;
  }
  // Archivos propios: llevan ?v=versión, así que si está guardada esa misma versión se sirve al instante
  // (no hace falta esperar a la red, que en la plaza va saturada). Si no, la red, y sin cobertura, la que haya.
  e.respondWith(caches.match(r).then(g => g || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(VERSION).then(k => k.put(r, c)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }))));
});
const conPlazo = (p, ms) => new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error('lenta')), ms); p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); ko(e); }); });

// Avisos con la app cerrada: salida, cada ermita, iglesia y sacristía
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { cuerpo: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || '¡Vítor!', {
    body: d.cuerpo || '', icon: 'iconos/icono-192.png', badge: 'iconos/icono-192.png',
    tag: 'vitor-' + (d.id || Date.now()), renotify: true,
    vibrate: String(d.url || '').includes('#campanas') ? [400, 200, 400, 200, 400, 500, 800, 300, 800] : [200, 100, 200], data: { url: d.url || './#mapa' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || './#mapa', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ls => {
    for (const c of ls) if (c.url.startsWith(self.registration.scope) && 'focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
