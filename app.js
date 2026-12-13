/*! © Noche de El Vítor — Todos los derechos reservados. Prohibida su copia o reutilización. nochedelvitor.es */
/* El Vitor en vivo — lógica de la app. Configuración en config.js, recorrido en datos.js. */
(function () {
'use strict';
const C = window.VITOR_CONFIG, D = window.VITOR_DATOS;
const LOCAL = !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY;   // sin servidor: datos solo en este navegador
const DEMO = LOCAL && C.SIMULACION !== false;           // simulación activada (datos inventados, reloj acelerado)
const K = DEMO ? 'demo_' : 'vitor_local_';
const MS = 60000;
let ahorro = false;   // modo ahorro de batería (pantalla más oscura, menos refrescos, sin animaciones)

/* ───────────── Geometría del recorrido ───────────── */
const rad = x => x * Math.PI / 180;
function dist(la1, lo1, la2, lo2) {
  const dp = rad(la2 - la1), dl = rad(lo2 - lo1);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(dl / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}
const RUTA = [];            // {lat, lon, s (metros desde la salida), t (tramo 0-6)}
const FIN_TRAMO = [];       // s al final de cada tramo
(function () {
  let s = 0, prev = null;
  D.tramos.forEach((tr, t) => {
    tr.c.forEach(([lat, lon]) => {
      if (prev) s += dist(prev[0], prev[1], lat, lon);
      RUTA.push({ lat, lon, s, t });
      prev = [lat, lon];
    });
    FIN_TRAMO.push(s);
  });
})();
const TOTAL = RUTA[RUTA.length - 1].s;
const LAT0 = RUTA[0].lat, KX = 111320 * Math.cos(rad(LAT0)), KY = 110540;
const xy = (lat, lon) => [(lon - RUTA[0].lon) * KX, (lat - LAT0) * KY];

/** Punto del recorrido más cercano a (lat, lon), buscando solo entre sMin y sMax. */
function proyectar(lat, lon, sMin, sMax) {
  const [px, py] = xy(lat, lon);
  let mejor = { d: Infinity, s: 0, lat: RUTA[0].lat, lon: RUTA[0].lon, t: 0 };
  for (let i = 0; i < RUTA.length - 1; i++) {
    const a = RUTA[i], b = RUTA[i + 1];
    if (b.s < sMin || a.s > sMax) continue;
    const [ax, ay] = xy(a.lat, a.lon), [bx, by] = xy(b.lat, b.lon);
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
    let u = l2 ? ((px - ax) * vx + (py - ay) * vy) / l2 : 0;
    u = Math.max(0, Math.min(1, u));
    const s = a.s + u * (b.s - a.s);
    if (s < sMin || s > sMax) continue;
    const d = Math.hypot(px - (ax + u * vx), py - (ay + u * vy));
    if (d < mejor.d) mejor = { d, s, lat: a.lat + u * (b.lat - a.lat), lon: a.lon + u * (b.lon - a.lon), t: a.t };
  }
  return mejor;
}
/** Coordenadas del recorrido desde la salida hasta s metros. */
function tramoHasta(s) {
  const out = [];
  for (let i = 0; i < RUTA.length; i++) {
    const a = RUTA[i];
    if (a.s <= s) { out.push([a.lat, a.lon]); continue; }
    const p = RUTA[i - 1];
    if (p && a.s > p.s) { const u = (s - p.s) / (a.s - p.s); out.push([p.lat + u * (a.lat - p.lat), p.lon + u * (a.lon - p.lon)]); }
    break;
  }
  return out;
}

const IGLESIA = D.puntos[0];
const ERMITAS = D.puntos.filter(p => p.e);
const CORTO = ['Niño del Remedio', 'San Sebastián', 'Santa Ana', 'El Carmen', 'El Rosario'];
const HITOS = [{ n: 'Iglesia', s: 0, p: IGLESIA }]
  .concat(ERMITAS.map((p, i) => ({ n: CORTO[i], s: FIN_TRAMO[i], p })))
  .concat([{ n: 'Llegada', s: TOTAL, p: IGLESIA }]);
function ermitaCerca(lat, lon) {
  let m = null;
  ERMITAS.forEach((p, i) => { const d = dist(lat, lon, p.lat, p.lon); if (!m || d < m.d) m = { d, i, p }; });
  return m;
}

/* ───────────── Reglas: confirmación y progreso ───────────── */
const TIPOS = {
  puerta:  { t: 'En la puerta de la sacristía', d: 'Ha salido tras la Salve y espera la entrega' },
  salida:  { t: 'Entregado al caballero', d: 'Va hacia la Puerta del Sol: empieza la procesión', pos: true },
  aqui:    { t: 'El estandarte está aquí', d: 'Está pasando por donde estoy', pos: true },
  acercan: { t: 'Se acerca', d: 'Se oyen los vítores o se le ve venir' },
  pasado:  { t: 'Ya ha pasado', d: 'Acaba de irse de esta calle', pos: true },
  parados: { t: 'Parado en la ermita', d: '', pos: true },
  salen:   { t: 'Sale de la ermita', d: 'Reanuda el recorrido', pos: true },
  sacristia: { t: 'Ya está en la sacristía', d: 'Ha terminado la procesión y han dejado el estandarte' }
};
const T_DIA = (() => { const d = new Date((window.VITOR_FIESTA && window.VITOR_FIESTA.inicio) || C.FIESTA_INICIO); d.setHours(0, 0, 0, 0); return d.getTime(); })();   // el día 7 a las 00:00
const T_INICIO = Date.parse((window.VITOR_FIESTA && window.VITOR_FIESTA.inicio) || C.FIESTA_INICIO), T_SALVE = Date.parse(C.SALVE), T_FIN = Date.parse(C.FIESTA_FIN);
// Modo espera hasta la próxima edición: portada solo con la cuenta atrás, sin campanas ni ayuda
const STANDBY = !!C.STANDBY && !DEMO_STANDBY() && Date.now() > T_FIN;
function DEMO_STANDBY() { try { return /[?&]demo\b/.test(location.search) || !!C.PRUEBAS; } catch (e) { return false; } }
if (STANDBY) document.documentElement.classList.add('standby');
const T_PROXIMA = Date.parse(C.PROXIMA_SALVE || '2027-12-07T20:00:00+01:00'), PROXIMA = C.PROXIMA_EDICION || 'Vítor 2027';
const llegado = () => !!estado && (estado.estado === 'llegada' || estado.estado === 'terminado');

/** Avisos que sitúan el estandarte («Se acerca» solo informa, nunca lo mueve). */
const POSICION = new Set(['salida', 'aqui', 'pasado', 'parados', 'salen']);
/**
 * Confirmación solo por número de avisos, sin personas de confianza.
 * En cada momento se miran los avisos de posición de los últimos VENTANA minutos (uno por móvil, el más reciente).
 * Un grupo de avisos a menos de RADIO metros confirma la posición del estandarte si:
 *   · reúne al menos CONFIRMAR_MIN_AVISOS móviles distintos, o
 *   · reúne al menos el CONFIRMAR_PORCENTAJE % de todos los avisos de la ventana (con un mínimo de CONFIRMAR_SUELO).
 * Si a la vez hay otro grupo casi igual de grande lejos de él, la posición queda «en duda» y no se mueve.
 * Además, el estandarte solo avanza por el recorrido, en orden y a velocidad de procesión.
 */
let FIABLES = new Set();
function analizar(avisos, ahora, hitos) {
  // Eventos confirmados por el moderador (o por el servidor): mandan sobre lo que digan los avisos
  const M = {}; (hitos || []).forEach(x => { if (x.creado <= ahora) M[x.clave] = x.creado; });
  const minT = (a, b) => a == null ? (b ?? null) : b == null ? a : Math.min(a, b);
  const A = avisos.slice().sort((a, b) => a.creado - b.creado);
  const W = C.VENTANA_CONFIRMAR_MIN * MS, R = C.RADIO_M;
  const confirmaciones = [], evaluado = new Map();
  let ini = 0, ultimaDuda = 0;
  A.forEach((a, i) => {
    a.n = 0; a.ok = false; a.duda = false;
    if (!POSICION.has(a.tipo)) return;
    while (A[ini].creado < a.creado - W) ini++;
    const porMovil = new Map();
    for (let k = ini; k <= i; k++) if (POSICION.has(A[k].tipo)) porMovil.set(A[k].dev, A[k]);
    const unicos = [...porMovil.values()], total = unicos.length;
    const grupo = unicos.filter(b => dist(a.lat, a.lon, b.lat, b.lon) <= R), n = grupo.length;
    a.n = n; a.total = total;
    const pasa = n >= C.CONFIRMAR_MIN_AVISOS || (n >= C.CONFIRMAR_SUELO && n * 100 >= total * C.CONFIRMAR_PORCENTAJE);
    if (!pasa) {
      // Aviso de un solo móvil: vale para hacer avanzar el estandarte poco a poco por el recorrido (ver «unico» más abajo),
      // nunca para marcar llegadas ni saltos. «Ya ha pasado» no cuenta: quien lo envía está detrás.
      // «Ya ha pasado» también vale: el estandarte está por lo menos ahí
      if (C.AVISO_UNICO !== false) confirmaciones.push({ tipo: a.tipo, n: 1, total, creado: a.creado, lat: a.lat, lon: a.lon, dev: a.dev, unico: true, fiable: FIABLES.has(a.dev) });
      return;
    }
    // No repetir el cálculo para la misma zona más de una vez cada 30 segundos
    const celda = Math.round(a.lat / 0.0009) + ':' + Math.round(a.lon / 0.0012);
    if (evaluado.has(celda) && a.creado - evaluado.get(celda) < 30000) { a.ok = true; return; }
    // ¿Hay a la vez otro grupo fuerte lejos de aquí? Entonces la posición está en duda.
    // Solo cuentan los avisos de los últimos minutos: los de antes son el sitio por donde ya pasó.
    const aLaVez = unicos.filter(b => a.creado - b.creado <= C.DUDA_MINUTOS * MS);
    let rival = 0;
    for (const b of aLaVez) {
      if (dist(a.lat, a.lon, b.lat, b.lon) <= 3 * R) continue;
      let m = 0; for (const c of aLaVez) if (dist(b.lat, b.lon, c.lat, c.lon) <= R) m++;
      if (m > rival) rival = m;
    }
    if (rival >= n * C.DUDA_PROPORCION) { a.duda = true; ultimaDuda = a.creado; return; }
    a.ok = true; evaluado.set(celda, a.creado);
    // «Ya ha pasado» cuenta para confirmar que hay gente en la zona, pero no para el centro:
    // quien lo envía está detrás del estandarte. Si en el grupo solo hay «Ya ha pasado», no se mueve.
    const centro = grupo.filter(b => b.tipo !== 'pasado');
    if (!centro.length) return;
    const cuenta = {}; centro.forEach(b => { cuenta[b.tipo] = (cuenta[b.tipo] || 0) + 1; });
    const tipo = Object.keys(cuenta).sort((x, y) => cuenta[y] - cuenta[x])[0];
    confirmaciones.push({ tipo, n, total, creado: a.creado,
      lat: centro.reduce((t, b) => t + b.lat, 0) / centro.length, lon: centro.reduce((t, b) => t + b.lon, 0) / centro.length });
  });
  const SALE_M = C.SALE_ERMITA_M || 50;   // metros pasada la ermita para darla por dejada atrás
  // Cuánto puede haber avanzado el estandarte desde la última posición buena: según la velocidad media real
  // de esta procesión (metros recorridos / minutos desde la salida, contando las paradas) con margen ×3
  // para los tramos en que anda seguido. Al principio, sin datos, 15 m/min. Nunca menos de 150 m.
  // Velocidad de referencia: la media de toda la procesión; en el tramo final —Cerrillo, Isabel la Católica, Santísimo,
  // Cuesta del Marqués y llegada a la iglesia—, donde va más despacio, se recalcula con la última media hora.
  const ZONA_LENTA_S = C.ZONA_LENTA_S || 6900;
  const avanceMax = t => {
    const minSal = salidaT != null ? (t - salidaT) / MS : 0;
    const mediaTot = minSal >= 60 && s > 200 ? s / minSal : 5;
    let media = mediaTot;
    const final = s >= ZONA_LENTA_S;
    if (final) {   // tramo final: puede durar más de tres horas (unos 650 m): media de la última media hora, como mínimo 3,5 m/min
      let sAntes = null; for (const x of traza) { if (x[0] <= t - 30 * MS) sAntes = x[1]; else break; }
      media = Math.max(sAntes != null ? (s - sAntes) / 30 : 0, C.MEDIA_FINAL_MIN || 3.5);
    }
    let vel = Math.min(C.VELOCIDAD_MAX_M_MIN || 120, Math.max(10, media * (C.MARGEN_VELOCIDAD || 3)));
    // Tramo final: tope de velocidad. En el último tramo (Isabel la Católica y Plaza del Cerrillo, hasta la
    // Puerta del Sol) la procesión va muy despacio: los avisos no pueden adelantarla más de ~2,5 m/min.
    if (final) vel = Math.min(vel, s >= FIN_TRAMO[5] - 30 ? (C.VEL_ULTIMO_TRAMO_MAX || 2.5) : (C.VEL_FINAL_MAX || 6));
    return Math.max(final ? (C.AVANCE_MIN_FINAL_M || 25) : (C.AVANCE_MIN_M || 150), (t - tPrev) / MS * vel);
  };
  // Llegada a una ermita: solo vale si antes ya había una posición buena muy cerca por el recorrido
  // (dentro de la vuelta o del último tramo, a menos de 250 m de la puerta). Así no se da por llegado
  // cuando el estandarte está al otro lado de una vuelta que pasa junto a la ermita.
  const PREVIA_M = C.LLEGADA_PREVIA_M || 250;
  const puedeLlegar = (i, sAntes) => sAntes >= FIN_TRAMO[i] - PREVIA_M;
  let pendiente = null;   // aviso de un solo móvil más allá de la siguiente ermita, a la espera de que otro lo corrobore
  let s = -1, ultimo = null, parada = null, salidaT = null, llegadaT = null, llegandoT = null, tPrev = 0;
  const traza = [];   // [hora, metros recorridos, ermita en la que está parado o -1]: sirve para el resumen
  // Salida en dos fases, como la entrega del día 8 pero al revés:
  // 1) en la puerta de la sacristía (tras la Salve)  2) entregado al caballero: empieza la procesión
  const libre = DEMO || C.PRUEBAS;
  const puertaT0 = confirmarFase(A, 'puerta', libre ? -Infinity : T_SALVE, ahora, C.PUERTA_MIN_AVISOS || 50, C.PUERTA_PORCENTAJE || 70, C.PUERTA_SOSTENIDA_MIN || 5);
  // A las 20:05 el estandarte pasa solo a «en la puerta de la sacristía», sin avisos
  const T_PUERTA_AUTO = Date.parse((window.VITOR_FIESTA && window.VITOR_FIESTA.puertaAuto) || '');
  const puertaAuto = !libre && T_PUERTA_AUTO && ahora >= T_PUERTA_AUTO ? T_PUERTA_AUTO : null;
  const puertaT = minT(minT(puertaT0, M.puerta), puertaAuto);
  const desdeSalida = puertaT != null ? puertaT + (libre ? 0 : (C.SALIDA_TRAS_MIN ?? 60) * MS) : (libre ? -Infinity : T_SALVE + (C.SALIDA_SIN_PUERTA_MIN ?? 90) * MS);
  // Posiciones respaldadas por la organización (p. ej. con el mapa oficial del Ayuntamiento)
  const oficiales = (hitos || []).filter(x => /^pos-/.test(x.clave) && x.lat != null && x.creado <= ahora).map(x => ({ tipo: 'aqui', lat: x.lat, lon: x.lon, creado: x.creado, n: 0, oficial: true, clave: x.clave }));
  const modErm = [1, 2, 3, 4, 5].filter(i => M['ermita' + i] != null).map(i => ({ i: i - 1, t: M['ermita' + i] }));
  const primeraMod = Math.min(...modErm.map(x => x.t), ...oficiales.map(x => x.creado), M.iglesia ?? Infinity, M.sacristia ?? Infinity);
  let entregaT = minT(confirmarFase(A, 'salida', desdeSalida, ahora, C.SALIDA_MIN_AVISOS || 30, C.SALIDA_PORCENTAJE || 70, C.SALIDA_SOSTENIDA_MIN || 3), M.salida);
  if (entregaT == null && primeraMod < Infinity) entregaT = primeraMod;   // si el moderador confirma una ermita, la procesión ya salió
  if (entregaT != null) { s = 0; salidaT = tPrev = entregaT; ultimo = { tipo: 'salida', lat: IGLESIA.lat, lon: IGLESIA.lon, creado: entregaT, n: C.SALIDA_MIN_AVISOS || 30 }; }
  // Ermitas confirmadas por el moderador: se tratan como paradas seguras, sin las comprobaciones de distancia
  oficiales.forEach(x => confirmaciones.push(x));
  modErm.forEach(x => confirmaciones.push({ tipo: 'parados', lat: ERMITAS[x.i].lat, lon: ERMITAS[x.i].lon, creado: x.t, n: 0, mod: x.i }));
  confirmaciones.sort((a, b) => a.creado - b.creado);
  confirmaciones.forEach(c => {
    if (s < 0 || c.creado < salidaT) return;
    const sA = s;
    if (c.mod != null) {
      if (!puedeLlegar(c.mod, sA)) return;   // confirmación demasiado pronto: aún no ha pasado por la vuelta previa
      s = Math.max(s, FIN_TRAMO[c.mod]); tPrev = c.creado; ultimo = c;
      if (!parada || parada.i !== c.mod) parada = { i: c.mod, desde: c.creado };
      traza.push([c.creado, s, c.mod]); return;
    }
    if (c.oficial) {   // manda sobre los avisos: puede corregir hacia atrás o hacia delante
      // El recorrido empieza y acaba en la iglesia: se busca primero cerca de donde iba (para no saltar al final
      // cuando la procesión acaba de salir) y solo si no encaja ahí, en todo el recorrido
      // Donde el recorrido pasa dos veces por la misma calle (vueltas junto a una ermita), manda la pasada más próxima
      // a donde iba: primero se busca muy cerca (300 m atrás, 600 m adelante), luego más lejos y por último en todo el recorrido
      let junto = s >= 0 ? proyectar(c.lat, c.lon, Math.max(0, s - 300), Math.min(TOTAL, s + 600)) : { d: Infinity };
      if (s >= ZONA_LENTA_S) {
        // Tramo final: las calles se cruzan (el Cerrillo se pisa dos veces). Se buscan las pasadas por las que de verdad
        // pasa el punto respaldado y se toma la primera que no quede por detrás de donde iba (la procesión no retrocede);
        // si todas quedan detrás, la más cercana por detrás. La posición del moderador siempre se acepta.
        const pas = [];
        for (let a = Math.max(0, s - 300); a < TOTAL; a += 40) { const p = proyectar(c.lat, c.lon, a, Math.min(TOTAL, a + 60)); if (p.d <= 60 && (!pas.length || p.s - pas[pas.length - 1].s > 40)) pas.push(p); else if (p.d <= 60 && p.d < pas[pas.length - 1].d) pas[pas.length - 1] = p; }
        const dmin = Math.min(...pas.map(p => p.d));
        const buenas = pas.filter(p => p.d <= dmin + 15);
        if (buenas.length) junto = buenas.find(p => p.s >= s - 100) || buenas[buenas.length - 1];
      }
      const cerca = junto.d <= 60 ? junto : proyectar(c.lat, c.lon, Math.max(0, s - 500), Math.min(TOTAL, s + 3000));
      const pr = cerca.d <= (C.DISTANCIA_RUTA_M || 150) ? cerca : proyectar(c.lat, c.lon, 0, TOTAL), e = ermitaCerca(c.lat, c.lon);
      if (e.d <= (C.CERCA_ERMITA_MOD_M || 50) && !puedeLlegar(e.i, sA)) {
        // Junto a la puerta pero sin haber pasado aún por la vuelta previa: es la pasada de antes de la vuelta
        // (el recorrido pasa por delante de la ermita, da la vuelta y luego llega). Se coloca ahí, sin llegada.
        const pq = proyectar(c.lat, c.lon, Math.max(0, sA - 300), FIN_TRAMO[e.i] - PREVIA_M);
        if (pq.d <= (C.DISTANCIA_RUTA_M || 150)) {
        s = pq.s; tPrev = c.creado; ultimo = c; parada = null;
        traza.push([c.creado, s, -1]); return;
        }   // si no encaja antes de la vuelta, se acepta igualmente donde marque (manda el moderador)
      }
      s = pr.s; tPrev = c.creado; ultimo = c;
      // Para darlo por llegado a una ermita, la posición respaldada tiene que estar en la misma puerta (50 m), no solo acercándose
      if (e.d <= (C.CERCA_ERMITA_MOD_M || 50)) { s = Math.max(s, FIN_TRAMO[e.i]); if (!parada || parada.i !== e.i) parada = { i: e.i, desde: c.creado }; } else parada = null;
      if (s >= TOTAL - 60 && llegandoT == null) llegandoT = c.creado;
      traza.push([c.creado, s, parada ? parada.i : -1]); return;
    }   // antes de la entrega al caballero no hay recorrido
    if (c.unico) {
      // Un solo móvil. Siempre pegado al recorrido (40 m), solo hacia delante y a velocidad de procesión.
      //  · Hasta la siguiente ermita avanza directamente; un «Está aquí»/«Parados» en su puerta (40 m) marca la llegada.
      //  · Más allá de la siguiente ermita queda pendiente: se acepta cuando otro móvil distinto lo corrobora
      //    (un aviso suyo, también por delante, en los 20 minutos siguientes). Así un solo móvil no puede hacer saltos.
      const RUTA1 = C.AVISO_UNICO_RUTA_M || 40, mins = (c.creado - tPrev) / MS;
      const pas = FIN_TRAMO.slice(0, 5).filter(f => s >= f - 60).length;
      const finSig = pas >= 5 ? TOTAL - 80 : FIN_TRAMO[pas];
      const alcance = avanceMax(c.creado);
      const pr1 = proyectar(c.lat, c.lon, s, Math.min(s + alcance, pas >= 4 ? TOTAL - 80 : FIN_TRAMO[pas + 1] + 100));
      if (pr1.d > RUTA1 || pr1.s <= s + 10) return;
      let nuevo = null, llegaA = -1;
      if (pr1.s <= finSig - 30) nuevo = pr1.s;
      else {
        const e = ermitaCerca(c.lat, c.lon);
        if (pas < 5 && e.i === pas && e.d <= (C.CERCA_ERMITA_AVISOS_M || 40) && c.tipo !== 'pasado' && puedeLlegar(pas, sA)) { nuevo = FIN_TRAMO[pas]; llegaA = pas; }
        else if (c.fiable) nuevo = pr1.s;   // móvil de segunda línea de confianza: no necesita que otro lo corrobore
        else if (pendiente && pendiente.dev !== c.dev && c.creado - pendiente.t <= 20 * MS && pr1.s >= pendiente.s - 150) nuevo = Math.min(pendiente.s, pr1.s);
        else { if (!pendiente || pendiente.dev !== c.dev || pr1.s > pendiente.s) pendiente = { s: pr1.s, dev: c.dev, t: c.creado }; return; }
      }
      s = Math.max(s, nuevo); tPrev = c.creado; ultimo = c; pendiente = null;
      if (llegaA >= 0) { if (!parada || parada.i !== llegaA) parada = { i: llegaA, desde: c.creado }; }
      else if (parada && s > FIN_TRAMO[parada.i] + SALE_M && dist(c.lat, c.lon, ERMITAS[parada.i].lat, ERMITAS[parada.i].lon) > SALE_M) parada = null;
      traza.push([c.creado, s, parada ? parada.i : -1]); return;
    }
    // Solo hacia delante, por el recorrido y a velocidad de procesión
    const maxAvance = avanceMax(c.creado);
    // Y sin saltarse ermitas: como mucho puede pasar la siguiente y llegar a la de después
    const pasadas = FIN_TRAMO.slice(0, 5).filter(f => s >= f - 60).length;
    const tope = pasadas >= 4 ? TOTAL : FIN_TRAMO[pasadas + 1] + 100;
    const pr = proyectar(c.lat, c.lon, Math.max(0, s - 200), Math.min(s + maxAvance, tope));
    if (pr.d > C.DISTANCIA_RUTA_M) return;
    if (pr.s > s) s = pr.s;
    tPrev = c.creado; ultimo = c;
    if (c.tipo === 'parados') {
      const e = ermitaCerca(c.lat, c.lon);
      // La parada solo vale en la ermita que toca, en orden; estar parado en ella significa haber llegado
      if (e.d <= C.CERCA_HITO_M && (e.i === pasadas || e.i === pasadas - 1) && s <= FIN_TRAMO[e.i] + SALE_M && puedeLlegar(e.i, sA)) {
        s = Math.max(s, FIN_TRAMO[e.i]);
        if (!parada || parada.i !== e.i) parada = { i: e.i, desde: c.creado };
      }
    } else if (c.tipo === 'aqui') {
      // Varios «Está aquí» en la misma puerta de la ermita que toca: también es que ha llegado (allí suelen parar unos minutos)
      const e = ermitaCerca(c.lat, c.lon);
      if (e.d <= (C.CERCA_ERMITA_AVISOS_M || 40) && (e.i === pasadas || e.i === pasadas - 1) && s <= FIN_TRAMO[e.i] + SALE_M && puedeLlegar(e.i, sA)) {
        s = Math.max(s, FIN_TRAMO[e.i]);
        if (!parada || parada.i !== e.i) parada = { i: e.i, desde: c.creado };
      } else if (parada && dist(c.lat, c.lon, ERMITAS[parada.i].lat, ERMITAS[parada.i].lon) > 150) parada = null;
    } else if (c.tipo === 'salen') parada = null;
    else if (parada && dist(c.lat, c.lon, ERMITAS[parada.i].lat, ERMITAS[parada.i].lon) > 150) parada = null;
    // Ha salido de la ermita: avisos confirmados que ya avanzan por el recorrido (a paso de procesión) más allá de la puerta
    if (parada && s > FIN_TRAMO[parada.i] + SALE_M && dist(c.lat, c.lon, ERMITAS[parada.i].lat, ERMITAS[parada.i].lon) > SALE_M) parada = null;
    if (s >= TOTAL - 60 && llegandoT == null) llegandoT = c.creado;
    traza.push([c.creado, s, parada ? parada.i : -1]);
  });
  // Llegada reforzada: no basta con que la procesión alcance el final del recorrido.
  // Los dos últimos pasos (llegada a la iglesia y sacristía) solo los confirma el moderador, nunca los avisos
  if (llegandoT != null && C.LLEGADA_POR_AVISOS) llegadaT = confirmarLlegada(A, llegandoT, ahora);
  llegadaT = minT(llegadaT, M.iglesia ?? (M.sacristia != null ? M.sacristia : null));
  if (llegadaT != null) { if (s < 0) { s = 0; salidaT = salidaT ?? llegadaT; } s = TOTAL; parada = null; if (llegandoT == null) llegandoT = llegadaT; }
  // Segunda fase: en la sacristía (fin de la procesión)
  const sacristiaT = minT(llegadaT != null && C.LLEGADA_POR_AVISOS ? confirmarSacristia(A, llegadaT, ahora) : null, M.sacristia);
  const duda = ultimaDuda > (ultimo ? ultimo.creado : 0) && ahora - ultimaDuda <= W;
  const enFecha = C.PRUEBAS || DEMO || ahora >= T_INICIO;
  // iglesia = ya en la Puerta del Sol, dando la vuelta al templo; llegada = en la sacristía (procesión terminada)
  let estado = s < 0 ? (puertaT != null ? 'puerta' : enFecha ? 'esperando' : 'antes') : sacristiaT != null ? 'llegada' : llegadaT != null ? 'iglesia' : 'recorrido';
  if (!C.PRUEBAS && !DEMO && ahora > T_FIN && estado !== 'llegada') estado = 'terminado';
  let hito = 0;
  // Una ermita cuenta como alcanzada solo al llegar a ella (o si hay parada confirmada allí), no al acercarse
  HITOS.forEach((h, i) => { if (s >= h.s - 5) hito = i; });
  if (parada) { const ip = HITOS.findIndex(h => h.s === FIN_TRAMO[parada.i]); if (ip > hito) hito = ip; }
  if (s < 0) hito = -1;
  const recientes = A.filter(a => ahora - a.creado <= C.CADUCA_MIN * MS);
  return { estado, s, hito, parada, ultimo, salidaT, puertaT, desdeSalida, llegadaT, llegandoT, sacristiaT, recientes, duda, traza };
}
/** ¿Se cumple en el instante t la condición reforzada de llegada a la Puerta del Sol? */
function llegadaEn(A, t) {
  const W = C.VENTANA_CONFIRMAR_MIN * MS, porMovil = new Map();
  for (const a of A) { if (a.creado > t) break; if (a.creado >= t - W && POSICION.has(a.tipo)) porMovil.set(a.dev, a); }
  let n = 0, total = 0;
  porMovil.forEach(a => { total++; if (dist(a.lat, a.lon, IGLESIA.lat, IGLESIA.lon) <= C.RADIO_M) n++; });
  return n >= (C.LLEGADA_MIN_AVISOS || 50) && n * 100 >= total * (C.LLEGADA_PORCENTAJE || 70);
}
/** Fases junto a la iglesia (puerta de la sacristía, entrega al caballero, sacristía): avisos de ese tipo,
    hechos junto a la iglesia, que sean mayoría entre los de allí y en número suficiente. */
const FASE_TIPOS = new Set(['puerta', 'sacristia']);
function faseEn(A, t, tipo, minimo, pct) {
  const W = C.VENTANA_CONFIRMAR_MIN * MS, porMovil = new Map();
  for (const a of A) {
    if (a.creado > t) break;
    if (a.creado >= t - W && (FASE_TIPOS.has(a.tipo) || POSICION.has(a.tipo)) && dist(a.lat, a.lon, IGLESIA.lat, IGLESIA.lon) <= C.CERCA_HITO_M) porMovil.set(a.dev, a);
  }
  let n = 0, total = 0;
  porMovil.forEach(a => { total++; if (a.tipo === tipo) n++; });
  return n >= minimo && n * 100 >= total * pct;
}
/** Primer momento desde «desde» en que la fase se cumple ahora y también «sost» minutos antes. */
function confirmarFase(A, tipo, desde, ahora, minimo, pct, sostMin) {
  const SOST = sostMin * MS; let visto = -Infinity;
  for (const a of A) {
    if (a.tipo !== tipo || a.creado < desde || a.creado > ahora || a.creado - visto < 20000) continue;
    if (dist(a.lat, a.lon, IGLESIA.lat, IGLESIA.lon) > C.CERCA_HITO_M) continue;
    visto = a.creado;
    if (faseEn(A, a.creado, tipo, minimo, pct) && faseEn(A, a.creado - SOST, tipo, minimo, pct)) return a.creado;
  }
  return null;
}
function confirmarSacristia(A, llegadaT, ahora) {
  return confirmarFase(A, 'sacristia', llegadaT + (C.SACRISTIA_TRAS_MIN ?? 30) * MS, ahora, C.SACRISTIA_MIN_AVISOS || 30, C.SACRISTIA_PORCENTAJE || 70, C.SACRISTIA_SOSTENIDA_MIN || 3);
}
/** Primer momento, desde que la procesión alcanzó el final, en que la llegada se cumple de forma sostenida. */
function confirmarLlegada(A, desde, ahora) {
  const SOST = (C.LLEGADA_SOSTENIDA_MIN || 5) * MS, minimo = (DEMO || C.PRUEBAS) ? 0 : Date.parse(C.LLEGADA_DESDE || 0);
  let visto = -Infinity;
  for (const a of A) {
    if (a.creado < desde || a.creado < minimo || !POSICION.has(a.tipo) || a.creado > ahora) continue;
    if (a.creado - visto < 20000 || dist(a.lat, a.lon, IGLESIA.lat, IGLESIA.lon) > C.RADIO_M) continue;
    visto = a.creado;   // como mucho una comprobación cada 20 segundos
    if (llegadaEn(A, a.creado) && llegadaEn(A, a.creado - SOST)) return a.creado;
  }
  return null;
}

window.VITOR_CORE = { dist, proyectar, tramoHasta, analizar, RUTA, TOTAL, HITOS, ERMITAS, FIN_TRAMO };
window.VITOR_HORARIO = function (l, ahora) { return estadoLocal(l, ahora); };
if (typeof document === 'undefined') return;

/* ───────────── Utilidades de interfaz ───────────── */
const $ = s => document.querySelector(s);
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const k in (props || {})) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(k => { if (k != null) e.append(k); });
  return e;
}
const hora = t => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const dura = ms => { const m = Math.max(0, Math.round(ms / MS)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
const hace = t => { const m = Math.round((Date.now() - t) / MS); return m < 1 ? 'ahora mismo' : 'hace ' + dura(Date.now() - t); };
// Todo lo que se guarda en el móvil lleva el año delante, para que cada edición tenga sus propios datos.
const PREFIJO = 'v' + (C.EDICION || 2026) + ':';
const guarda = {
  get(k, d) { try { const v = localStorage.getItem(PREFIJO + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(PREFIJO + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  quitar(k) { try { localStorage.removeItem(PREFIJO + k); } catch (e) { /* nada */ } }
};
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
let DEV = guarda.get('vitor_dev');
if (!DEV) { DEV = uuid(); guarda.set('vitor_dev', DEV); }
let tostadaT;
function tostada(msg, mal) {
  const t = $('#tostada'); t.textContent = msg; t.className = 'tostada ver' + (mal ? ' mal' : '');
  clearTimeout(tostadaT); tostadaT = setTimeout(() => { t.className = 'tostada'; }, 4500);
}
function cargaScript(src) {
  return new Promise((ok, ko) => { const s = h('script', { src }); s.onload = ok; s.onerror = () => ko(new Error('No carga ' + src)); document.head.append(s); });
}
const PAT = window.VITOR_PATRIMONIO || {};
// Las webs municipales bloquean o sirven muy despacio sus imágenes cuando las pide otra web,
// así que se piden a través de un servicio de caché de imágenes (wsrv.nl), que además las reduce.
const viaProxy = (u, ancho) => C.IMAGENES_PROXY ? C.IMAGENES_PROXY + encodeURIComponent(u.replace(/^https?:\/\//, '')) + (ancho ? '&w=' + ancho : '') : u;
const imgUrl = (u, ancho) => C.IMAGENES_LOCALES ? 'img/' + decodeURIComponent(u.split('/').pop()) : viaProxy(u, ancho);
const panelUrl = n => C.IMAGENES_LOCALES ? 'img/' + n : viaProxy(C.PANELES_BASE + encodeURI(n));
const panelEnlace = n => C.PANELES_BASE + encodeURI(n);
function miniatura(p, px) {
  const propia = (C.MINIATURAS && C.MINIATURAS[p.n]) || (PAT[p.n] && imgUrl(PAT[p.n].fotos[0], 240));
  const d = h('div', { class: 'mini' + (p.e ? ' erm' : '') });
  d.style.width = d.style.height = px + 'px';
  if (propia) { d.style.backgroundImage = 'url("' + propia + '")'; d.style.backgroundSize = 'cover'; d.style.backgroundPosition = 'center'; }
  else { d.style.backgroundImage = 'url("' + panelUrl(p.img) + '")'; d.style.backgroundSize = '222% auto'; d.style.backgroundPosition = '9% 6.5%'; }
  return d;
}
const ico = (d, w) => '<svg viewBox="0 0 24 24" width="' + (w || 24) + '" height="' + (w || 24) + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const SVG = {
  herradura: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M6.5 20.5V12a5.5 5.5 0 0 1 11 0v8.5"/></svg>',
  camara: ico('<rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.5"/>', 15),
  salida: ico('<path d="M6 21V4"/><path d="M6 4h11l-2.5 4L17 12H6"/>'),
  puerta: ico('<path d="M5 21V4h14v17"/><path d="M3 21h18"/><circle cx="15" cy="13" r="1" fill="currentColor"/>'),
  aqui: ico('<path d="M6.5 20.5V12a5.5 5.5 0 0 1 11 0v8.5" stroke-width="3"/>'),
  acercan: ico('<path d="M3 12h12M10 6l6 6-6 6"/><path d="M20 5v14"/>'),
  pasado: ico('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  parados: ico('<path d="M12 3v4M10 5h4M5 21v-8l7-5 7 5v8zM10 21v-4h4v4"/>'),
  salen: ico('<path d="M3 21v-7l5-4 5 4v7zM15 13h6M18 10l3 3-3 3"/>'),
  foto: ico('<rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/>'),
  sacristia: ico('<path d="M4 21V10l8-6 8 6v11z"/><path d="M9.5 21v-6h5v6"/><path d="M12 7.5v4M10 9.5h4"/>')
};
const km = m => (Math.max(0, m) / 1000).toFixed(1).replace('.', ',') + ' km';

/* ───────────── Datos: Supabase o demostración ───────────── */
let sb = null;
const api = LOCAL ? {
  async todo() { return { avisos: guarda.get(K + 'avisos', []), fotos: await this.fotos(), hitos: await this.hitos() }; },
  async hitos() { return guarda.get(K + 'hitos', []); },
  async confirmarEvento(clave) { const l = guarda.get(K + 'hitos', []); if (!l.some(x => x.clave === clave)) l.push({ clave, nombre: clave, creado: Date.now() }); guarda.set(K + 'hitos', l); },
  async anularEvento(clave) { guarda.set(K + 'hitos', guarda.get(K + 'hitos', []).filter(x => x.clave !== clave)); },
  async respaldarPosicion(lat, lon) { const l = guarda.get(K + 'hitos', []), clave = 'pos-' + Date.now(); l.push({ clave, nombre: 'Posición respaldada por la organización', lat, lon, creado: Date.now() }); guarda.set(K + 'hitos', l); return clave; },
  async anularPosicion(clave) { return this.anularEvento(clave); },
  async avisoManual(titulo, cuerpo) { const l = guarda.get(K + 'manuales', []); l.unshift({ titulo, cuerpo, creado: Date.now() }); guarda.set(K + 'manuales', l.slice(0, 5)); },
  async ultimasNotificaciones() { return guarda.get(K + 'manuales', []); },
  async avisos() { return guarda.get(K + 'avisos', []); },
  async aviso(a) {
    const l = guarda.get(K + 'avisos', []);
    const multitud = DEMO && $('#demoX3').checked ? C.CONFIRMAR_MIN_AVISOS : 1;
    // En la demostración el reloj avanza 12 minutos por aviso, para poder recorrer la ruta en un rato
    if (multitud > 1) l.forEach(x => { x.creado -= 12 * MS; });
    for (let k = 0; k < multitud; k++) l.push({ id: uuid(), tipo: a.tipo, lat: a.lat + (k ? (Math.random() - .5) * 0.0005 : 0), lon: a.lon + (k ? (Math.random() - .5) * 0.0006 : 0), dev: k ? DEV + '-gente' + k : DEV, creado: Date.now() });
    guarda.set(K + 'avisos', l);
  },
  async fotos() { const mg = guarda.get(K + 'megusta', {}); return guarda.get(K + 'fotos', []).filter(f => f.estado === 'publicada').map(f => (f.megusta = mg[f.id] || 0, f)); },
  async megusta(id) {
    const mg = guarda.get(K + 'megusta', {}), dado = !misMeGusta.has(id);
    mg[id] = Math.max(0, (mg[id] || 0) + (dado ? 1 : -1)); guarda.set(K + 'megusta', mg);
    return { dado, total: mg[id] };
  },
  async subirFoto(f) {
    const aUrl = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
    const l = guarda.get(K + 'fotos', []), id = f.id || uuid();
    l.unshift({ id, lat: f.lat, lon: f.lon, creado: f.tomada || Date.now(), estado: f.estado, device: DEV, autor: f.autor || null, url: await aUrl(f.mini), mini: await aUrl(f.mini) });
    if (!guarda.set(K + 'fotos', l)) throw new Error('El navegador no tiene más espacio en este navegador.');
    return id;
  },
  async denunciar(id) { const l = guarda.get(K + 'fotos', []); l.forEach(f => { if (f.id === id) f.estado = 'pendiente'; }); guarda.set(K + 'fotos', l); },
  async sesion() { return DEMO; },
  async entrar() { if (!DEMO) throw new Error('Sin servidor'); return true; },
  async salir() {},
  async pendientes() { return guarda.get(K + 'fotos', []).filter(f => f.estado === 'pendiente'); },
  async fotosMod(filtro, desde) { let l = guarda.get(K + 'fotos', []); if (filtro === 'general') l = l.filter(f => !f.pena); else if (filtro !== 'todas') l = l.filter(f => f.pena === filtro); return l.slice(desde, desde + 40); },
  async quitarAutor(f) { const l = guarda.get(K + 'fotos', []); l.forEach(x => { if (x.id === f.id) x.autor = null; }); guarda.set(K + 'fotos', l); },
  async aprobar(f) { const l = guarda.get(K + 'fotos', []); l.forEach(x => { if (x.id === f.id) x.estado = 'publicada'; }); guarda.set(K + 'fotos', l); },
  async retirar(f) { guarda.set(K + 'fotos', guarda.get(K + 'fotos', []).filter(x => x.id !== f.id)); },
  async bloquear() {},
  // Peñas en la demostración (en el navegador; los códigos se guardan en claro)
  async penas() { const fo = guarda.get(K + 'fotos', []), mg = guarda.get(K + 'megusta', {}); return guarda.get(K + 'penas', []).filter(p => p.estado === 'aprobada').map(p => { const suyas = fo.filter(f => f.pena === p.id && f.estado === 'publicada'); return { id: p.id, nombre: p.nombre, logo: p.logo, fotos: suyas.length, megusta: suyas.reduce((a, f) => a + (mg[f.id] || 0), 0) }; }); },
  async fotosPena(id) { return (await this.fotos()).filter(f => f.pena === id); },
  async aUrl(b) { return new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); },
  async solicitarPena(x) { const l = guarda.get(K + 'penas', []); if (l.some(p => p.nombre.toLowerCase() === x.nombre.toLowerCase() && p.estado !== 'rechazada')) throw new Error('Ya existe una peña con ese nombre'); l.push({ id: uuid(), nombre: x.nombre, contacto: x.contacto, logo: null, logo_nuevo: x.logo ? await this.aUrl(x.logo) : null, estado: 'pendiente', creado: Date.now(), token: x.token }); guarda.set(K + 'penas', l); return l[l.length - 1].id; },
  async recogerCodigoPena(id, token) { const l = guarda.get(K + 'penas', []), p = l.find(x => x.id === id); if (!p || p.estado !== 'aprobada' || p.token !== token || p.recogido === p.codigo) return null; p.recogido = p.codigo; guarda.set(K + 'penas', l); return p.codigo; },
  async estadoSolicitudPena(id) { const p = guarda.get(K + 'penas', []).find(x => x.id === id); return p ? p.estado : null; },
  async comprobarPena(id, c) { return guarda.get(K + 'penas', []).some(p => p.id === id && p.estado === 'aprobada' && p.codigo === c); },
  async comprobarMiembro(id, c) { return guarda.get(K + 'penas', []).some(p => p.id === id && p.estado === 'aprobada' && p.miembros && p.miembros === c); },
  async enlaceMiembros(id, c) { if (!(await this.comprobarPena(id, c))) throw new Error('Código de peña no válido'); const m = 'M' + Math.random().toString(36).slice(2, 10).toUpperCase(); const l = guarda.get(K + 'penas', []); l.forEach(p => { if (p.id === id) p.miembros = m; }); guarda.set(K + 'penas', l); return m; },
  async subirFotoPena(f) {
    if (!(await this.comprobarPena(f.pena, f.codigo)) && !(await this.comprobarMiembro(f.pena, f.codigo))) throw new Error('Código de peña no válido');
    const l = guarda.get(K + 'fotos', []); if (l.filter(x => x.pena === f.pena).length >= 100) throw new Error('El álbum ya tiene 100 fotos: borra alguna para subir más');
    const nid = uuid();
    l.unshift({ id: nid, lat: f.lat, lon: f.lon, creado: Date.now(), estado: f.estado, device: DEV, autor: f.autor || null, pena: f.pena, url: await this.aUrl(f.mini), mini: await this.aUrl(f.mini) });
    if (!guarda.set(K + 'fotos', l)) throw new Error('El navegador no tiene más espacio.');
    return nid;
  },
  async borrarFotoPena(foto, pena, c) { if (!(await this.comprobarPena(pena, c))) throw new Error('Código de peña no válido'); guarda.set(K + 'fotos', guarda.get(K + 'fotos', []).filter(x => !(x.id === foto && x.pena === pena))); },
  async cuantasPena(id) { return guarda.get(K + 'fotos', []).filter(x => x.pena === id).length; },
  async cambiarLogo(pena, c, blob, ok) { if (!(await this.comprobarPena(pena, c))) throw new Error('Código de peña no válido'); const u = await this.aUrl(blob); const l = guarda.get(K + 'penas', []); l.forEach(p => { if (p.id === pena) { if (ok) { p.logo = u; p.logo_nuevo = null; } else p.logo_nuevo = u; } }); guarda.set(K + 'penas', l); },
  async penasTodas() { return guarda.get(K + 'penas', []).filter(p => p.estado !== 'rechazada'); },
  async codigoPena(id) { const c = Math.random().toString(36).slice(2, 10).toUpperCase(); const l = guarda.get(K + 'penas', []); l.forEach(p => { if (p.id === id) { p.estado = 'aprobada'; p.codigo = c; if (p.logo_nuevo) { p.logo = p.logo_nuevo; p.logo_nuevo = null; } } }); guarda.set(K + 'penas', l); return c; },
  async rechazarPena(id) { const l = guarda.get(K + 'penas', []); l.forEach(p => { if (p.id === id) p.estado = 'rechazada'; }); guarda.set(K + 'penas', l); },
  async borrarPena(id) { guarda.set(K + 'penas', guarda.get(K + 'penas', []).filter(p => p.id !== id)); guarda.set(K + 'fotos', guarda.get(K + 'fotos', []).filter(f => f.pena !== id)); },
  async logoPena(id, publicar) { const l = guarda.get(K + 'penas', []); l.forEach(p => { if (p.id === id) { if (publicar) p.logo = p.logo_nuevo; p.logo_nuevo = null; } }); guarda.set(K + 'penas', l); }
} : {
  base: C.SUPABASE_URL.replace(/\/$/, '') + '/storage/v1/object/public/fotos/',
  conUrl(f) { f.creado = Date.parse(f.creado); f.url = this.base + f.id + '.jpg'; f.mini = this.base + f.id + '_m.jpg'; return f; },
  // Avisos: el móvil guarda los que ya tiene y solo pide los nuevos (por número de aviso).
  // Así cada actualización trae unos pocos bytes en vez de todo el historial.
  // Todo el historial de la edición, para el resumen (se pide de 1000 en 1000)
  async todo() {
    const avisos = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await sb.from('avisos_publicos').select('id,tipo,lat,lon,dev,creado').order('id').range(desde, desde + 999);
      if (error) throw error;
      data.forEach(a => { a.creado = Date.parse(a.creado); avisos.push(a); });
      if (data.length < 1000) break;
    }
    const { data: fo, error: e2 } = await sb.from('fotos_publicas').select('id,lat,lon,creado,megusta,autor').order('megusta', { ascending: false }).limit(1000);
    if (e2) throw e2;
    const { data: hi } = await sb.from('hitos').select('*');
    return { avisos, fotos: fo.map(f => this.conUrl(f)), hitos: (hi || []).map(x => ({ ...x, creado: Date.parse(x.creado) })) };
  },
  async hitos() { const { data, error } = await sb.from('hitos').select('*'); if (error) throw error; return data.map(x => ({ ...x, creado: Date.parse(x.creado) })); },
  // Móviles de segunda línea de confianza (los que han avisado bien toda la noche, valorados por la organización)
  async fiables() { const { data, error } = await sb.from('fiables_publicos').select('dev'); if (error) throw error; return data.map(x => x.dev); },
  async confirmarEvento(clave) { const { error } = await sb.rpc('confirmar_evento', { p_clave: clave }); if (error) throw error; },
  async anularEvento(clave) { const { error } = await sb.rpc('anular_evento', { p_clave: clave }); if (error) throw error; },
  async respaldarPosicion(lat, lon) { const { data, error } = await sb.rpc('respaldar_posicion', { p_lat: lat, p_lon: lon }); if (error) throw error; return data; },
  async anularPosicion(clave) { const { error } = await sb.rpc('anular_posicion', { p_clave: clave }); if (error) throw error; },
  async avisoManual(titulo, cuerpo) { const { error } = await sb.rpc('aviso_manual', { p_titulo: titulo, p_cuerpo: cuerpo }); if (error) throw error; },
  async ultimasNotificaciones() { const { data, error } = await sb.from('push_cola').select('titulo,cuerpo,creado').order('creado', { ascending: false }).limit(5); if (error) throw error; return data.map(x => ({ ...x, creado: Date.parse(x.creado) })); },
  async guardarArchivo(json) {
    const { error } = await sb.storage.from('archivo').upload(ARCHIVO_ACTUAL + '.json', new Blob([JSON.stringify(json)], { type: 'application/json' }), { upsert: true, contentType: 'application/json', cacheControl: '300' });
    if (error) throw error;
  },
  cache: null,
  async avisos() {
    const HIST = 36 * 60 * MS, ahora = Date.now();
    if (!this.cache) this.cache = new Map((guarda.get('vitor_av', []) || []).map(a => [a.id, a]));
    let max = 0; this.cache.forEach(a => { if (a.id > max) max = a.id; });
    // pequeño margen hacia atrás por si algún aviso se confirmó tarde en el servidor
    let q = sb.from('avisos_publicos').select('id,tipo,lat,lon,dev,creado').order('id').limit(2000);
    q = max ? q.gt('id', max - 5) : q.gte('creado', new Date(ahora - HIST).toISOString());
    const { data, error } = await q;
    if (error) throw error;
    let nuevos = 0;
    data.forEach(a => { if (!this.cache.has(a.id)) nuevos++; a.creado = Date.parse(a.creado); this.cache.set(a.id, a); });
    this.cache.forEach((a, id) => { if (a.creado < ahora - HIST) this.cache.delete(id); });
    this.nuevos = nuevos;
    const l = [...this.cache.values()];
    if (nuevos) guarda.set('vitor_av', l.slice(-6000));
    return l;
  },
  async aviso(a) {
    const { error } = await sb.from('avisos').insert({ tipo: a.tipo, lat: a.lat, lon: a.lon, precision_m: Math.round(a.acc || 0), device: DEV });
    if (error) throw error;
  },
  // Fotos: la lista se pide como mucho cada FOTOS_REFRESCO_S (o al momento si tú subes o denuncias una).
  fotosCache: null, fotosHora: 0,
  async fotos(forzar) {
    if (!forzar && this.fotosCache && Date.now() - this.fotosHora < (C.FOTOS_REFRESCO_S || 120) * 1000) return this.fotosCache;
    const { data, error } = await sb.from('fotos_publicas').select('id,lat,lon,creado,megusta,autor,pena').order('creado', { ascending: false }).limit(1000);
    if (error) throw error;
    this.fotosCache = data.map(f => this.conUrl(f)); this.fotosHora = Date.now();
    return this.fotosCache;
  },
  async subirFoto(f) {
    const id = f.id || uuid(), op = { contentType: 'image/jpeg', cacheControl: '31536000' };
    const yaEsta = e => e && (String(e.statusCode) === '409' || /already exists|Duplicate/i.test(e.message || ''));   // reintento de una foto que ya llegó
    let r = await sb.storage.from('fotos').upload(id + '.jpg', await aBytes(f.blob), op); if (r.error && !yaEsta(r.error)) throw r.error;
    r = await sb.storage.from('fotos').upload(id + '_m.jpg', await aBytes(f.mini), op); if (r.error && !yaEsta(r.error)) throw r.error;
    const fila = { id, lat: f.lat, lon: f.lon, device: DEV, estado: f.estado, autor: f.autor || null };
    if (f.tomada) fila.creado = new Date(f.tomada).toISOString();
    r = await sb.from('fotos').insert(fila); if (r.error && r.error.code !== '23505') throw r.error;
    this.fotosHora = 0; return id;
  },
  async megusta(id) {
    const { data, error } = await sb.rpc('alternar_megusta', { p_foto: id, p_device: DEV });
    if (error) throw error;
    return data;
  },
  async denunciar(id) { const { error } = await sb.from('denuncias').insert({ foto: id, device: DEV }); if (error && error.code !== '23505') throw error; this.fotosHora = 0; },
  async sesion() { const { data } = await sb.auth.getSession(); return !!data.session; },
  async entrar(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; return true; },
  async salir() { await sb.auth.signOut(); },
  async pendientes() { const { data, error } = await sb.from('fotos').select('*').eq('estado', 'pendiente').order('creado'); if (error) throw error; return data.map(f => this.conUrl(f)); },
  // Moderador: todas las fotos (publicadas y retenidas), por peña o generales, de 40 en 40
  async fotosMod(filtro, desde) {
    let q = sb.from('fotos').select('*').order('creado', { ascending: false }).range(desde, desde + 39);
    if (filtro === 'general') q = q.is('pena', null); else if (filtro !== 'todas') q = q.eq('pena', filtro);
    const { data, error } = await q; if (error) throw error; return data.map(f => this.conUrl(f));
  },
  async aprobar(f) { const { error } = await sb.from('fotos').update({ estado: 'publicada', revisada: true }).eq('id', f.id); if (error) throw error; },
  async quitarAutor(f) { const { error } = await sb.from('fotos').update({ autor: null }).eq('id', f.id); if (error) throw error; },
  async retirar(f) {
    await sb.storage.from('fotos').remove([f.id + '.jpg', f.id + '_m.jpg']);
    const { error } = await sb.from('fotos').delete().eq('id', f.id); if (error) throw error;
  },
  async bloquear(f) { const { error } = await sb.from('bloqueados').insert({ device: f.device }); if (error && error.code !== '23505') throw error; },
  // ───── Peñas ─────
  logoUrl(path) { return path ? this.base + path : null; },
  async penas() {
    const { data, error } = await sb.from('penas_publicas').select('id,nombre,logo,fotos,megusta');
    if (error) throw error;
    return data.map(p => ({ ...p, logo: this.logoUrl(p.logo), fotos: Number(p.fotos), megusta: Number(p.megusta) }));
  },
  async fotosPena(id) {
    const { data, error } = await sb.from('fotos_publicas').select('id,lat,lon,creado,megusta,autor,pena').eq('pena', id).order('creado', { ascending: false }).limit(200);
    if (error) throw error; return data.map(f => this.conUrl(f));
  },
  async subirLogo(blob) {
    // Algunos móviles pierden el contenido del Blob al volver del selector de archivos: se envían los bytes ya leídos
    const datos = await aBytes(blob);
    const path = 'penas/' + uuid() + '.jpg'; const r = await sb.storage.from('fotos').upload(path, datos, { contentType: 'image/jpeg', cacheControl: '31536000' }); if (r.error) throw r.error; return path;
  },
  async solicitarPena(x) {
    let logo = null;
    if (x.logo) { try { logo = await this.subirLogo(x.logo); } catch (e) { x.sinLogo = true; } }   // la solicitud sale igual; el logotipo se pone luego desde el álbum
    const { data, error } = await sb.rpc('solicitar_pena', { p_nombre: x.nombre, p_contacto: x.contacto, p_logo: logo, p_device: DEV, p_token: x.token }); if (error) throw error;
    return data;
  },
  async recogerCodigoPena(id, token) { const { data, error } = await sb.rpc('recoger_codigo_pena', { p_pena: id, p_token: token }); if (error) throw error; return data || null; },
  async estadoSolicitudPena(id) { const { data, error } = await sb.rpc('estado_solicitud_pena', { p_pena: id }); if (error) throw error; return data; },
  async comprobarPena(id, c) { const { data, error } = await sb.rpc('comprobar_pena', { p_pena: id, p_codigo: c }); if (error) throw error; return !!data; },
  async comprobarMiembro(id, c) { const { data, error } = await sb.rpc('comprobar_miembro_pena', { p_pena: id, p_codigo: c }); if (error) throw error; return !!data; },
  async enlaceMiembros(id, c) { const { data, error } = await sb.rpc('enlace_miembros_pena', { p_pena: id, p_codigo: c }); if (error) throw error; return data; },
  async subirFotoPena(f) {
    const id = uuid(), op = { contentType: 'image/jpeg', cacheControl: '31536000' };
    let r = await sb.storage.from('fotos').upload(id + '.jpg', await aBytes(f.blob), op); if (r.error) throw r.error;
    r = await sb.storage.from('fotos').upload(id + '_m.jpg', await aBytes(f.mini), op); if (r.error) throw r.error;
    r = await sb.rpc('subir_foto_pena', { p_id: id, p_lat: f.lat, p_lon: f.lon, p_device: DEV, p_pena: f.pena, p_codigo: f.codigo, p_estado: f.estado, p_autor: f.autor || '' }); if (r.error) throw r.error;
    this.fotosHora = 0; return id;
  },
  async borrarFotoPena(foto, pena, c) { const { error } = await sb.rpc('borrar_foto_pena', { p_foto: foto, p_pena: pena, p_codigo: c }); if (error) throw error; this.fotosHora = 0; },
  async cuantasPena(id) { const { data } = await sb.from('penas_publicas').select('fotos').eq('id', id).maybeSingle(); return data ? Number(data.fotos) : 0; },
  async cambiarLogo(pena, c, blob, ok) { const path = await this.subirLogo(blob); const { error } = await sb.rpc('cambiar_logo_pena', { p_pena: pena, p_codigo: c, p_logo: path, p_ok: ok }); if (error) throw error; },
  async penasTodas() { const { data, error } = await sb.from('penas').select('id,nombre,contacto,logo,logo_nuevo,estado,creado').neq('estado', 'rechazada').order('creado'); if (error) throw error; return data.map(p => ({ ...p, logo: this.logoUrl(p.logo), logo_nuevo: this.logoUrl(p.logo_nuevo) })); },
  async codigoPena(id) { const { data, error } = await sb.rpc('codigo_pena', { p_pena: id }); if (error) throw error; return data; },
  async rechazarPena(id) { const { error } = await sb.from('penas').update({ estado: 'rechazada' }).eq('id', id); if (error) throw error; },
  async borrarPena(id) { const { error } = await sb.from('penas').delete().eq('id', id); if (error) throw error; },
  async logoPena(id, publicar) {
    const { data } = await sb.from('penas').select('logo_nuevo').eq('id', id).single();
    const cambio = publicar ? { logo: data.logo_nuevo, logo_nuevo: null } : { logo_nuevo: null };
    const { error } = await sb.from('penas').update(cambio).eq('id', id); if (error) throw error;
  }
};

/* ───────────── Posición del móvil ───────────── */
let simulada = null, miPos = null;
function posicion() {
  if (DEMO && simulada) return Promise.resolve({ lat: simulada[0], lon: simulada[1], acc: 5 });
  return new Promise((ok, ko) => {
    if (!navigator.geolocation) return ko(new Error('Este navegador no da la ubicación.'));
    navigator.geolocation.getCurrentPosition(
      p => ok({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }),
      e => ko(new Error(e.code === 1 ? 'Necesito permiso de ubicación para enviar avisos.' : 'No consigo tu ubicación. Sal a cielo abierto y reinténtalo.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 });
  });
}
// Para el álbum de la peña basta saber que estás en Horcajo: si el GPS fino tarda, se acepta la ubicación aproximada (wifi/antenas)
// Fotos de peña subidas sin ubicación: se guardan en la esquina del recinto permitido y no se pintan en el mapa
const SIN_LUGAR = { lat: 39.830, lon: -3.012, acc: 0 };
const sinLugar = f => Math.abs(f.lat - SIN_LUGAR.lat) < 1e-7 && Math.abs(f.lon - SIN_LUGAR.lon) < 1e-7;
// GPS guardado por la cámara dentro de un JPEG (EXIF). Devuelve { lat, lon } o null. Solo lee el principio del archivo.
async function gpsDeFoto(archivo) {
  const v = new DataView(await archivo.slice(0, 262144).arrayBuffer());
  if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return null;
  let o = 2;
  while (o + 4 <= v.byteLength) {
    const marca = v.getUint16(o), largo = v.getUint16(o + 2);
    if ((marca & 0xFF00) !== 0xFF00) return null;
    if (marca === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return leerGps(v, o + 10);   // «Exif»
    if (marca === 0xFFDA) return null;   // empieza la imagen: no hay EXIF
    o += 2 + largo;
  }
  return null;
}
function leerGps(v, t) {
  const le = v.getUint16(t) === 0x4949, u16 = x => v.getUint16(t + x, le), u32 = x => v.getUint32(t + x, le);
  const entrada = (ifd, etiqueta) => { const n = u16(ifd); for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (u16(e) === etiqueta) return e; } return null; };
  const e0 = entrada(u32(4), 0x8825); if (e0 == null) return null;
  const g = u32(e0 + 8);
  const grados = etq => { const e = entrada(g, etq); if (e == null) return null; const d = u32(e + 8); let r = 0;
    for (let i = 0; i < 3; i++) { const num = u32(d + i * 8), den = u32(d + i * 8 + 4); r += den ? num / den / Math.pow(60, i) : 0; } return r; };
  const ref = etq => { const e = entrada(g, etq); return e == null ? '' : String.fromCharCode(v.getUint8(t + e + 8)); };
  let lat = grados(2), lon = grados(4);
  if (lat == null || lon == null || (!lat && !lon)) return null;
  if (ref(1) === 'S') lat = -lat; if (ref(3) === 'W') lon = -lon;
  return { lat, lon, acc: 30 };
}
function posicionAproximada() {
  return posicion().catch(e => {
    if (/permiso/.test(e.message) || !navigator.geolocation) throw e;
    return new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(
      p => ok({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }),
      () => ko(new Error('No consigo tu ubicación. Activa la ubicación del móvil, acércate a una ventana o sal a la calle y reinténtalo.')),
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 600000 }));
  });
}
function fueraDeFechas() {
  if (llegado()) return 'El estandarte ya está en la sacristía: los avisos están cerrados. Puedes seguir subiendo fotos.';
  if (!DEMO && !C.PRUEBAS && Date.now() < T_INICIO) return 'Las fotos se abren el 7 de diciembre a las 20:00, con la Salve. Los avisos, cuando el caballero recibe el estandarte.';
  if (!DEMO && !C.PRUEBAS && Date.now() > T_FIN) return 'Los avisos se cerraron el 9 de diciembre a la 01:00. ¡Hasta el año que viene!';
  return null;
}
/** Fotos: mientras el estandarte va por la calle, cerca del recorrido; tras la llegada, en cualquier punto del pueblo
    (procesión del 8 y fuegos artificiales), hasta el cierre de la fiesta. */
function validarFotoZona(p) {
  if (!llegado()) return validarZona(p);
  if (!DEMO && !C.PRUEBAS && Date.now() > T_FIN) return 'Las fotos se cerraron el 9 de diciembre a la 01:00.';
  if (p.acc > C.PRECISION_MAX_M) return 'La ubicación es poco precisa (' + Math.round(p.acc) + ' m). Espera unos segundos y reinténtalo.';
  if (p.lat < 39.830 || p.lat > 39.856 || p.lon < -3.012 || p.lon > -2.985) return 'Estás fuera de Horcajo de Santiago.' + (DEMO ? ' En la demostración, toca el mapa para colocarte.' : '');
  return null;
}
function validarZona(p) {
  const f = fueraDeFechas(); if (f) return f;
  if (p.acc > C.PRECISION_MAX_M) return 'La ubicación es poco precisa (' + Math.round(p.acc) + ' m). Espera unos segundos y reinténtalo.';
  if (proyectar(p.lat, p.lon, 0, TOTAL).d > C.DISTANCIA_RUTA_M) return 'Estás lejos del recorrido.' + (DEMO ? ' En la demostración, toca el mapa para colocarte.' : '');
  return null;
}

/* ───────────── Mapa ───────────── */
const MARCAS_LOCALES = new Map();
const comoLlegar = l => l.lat != null ? 'https://www.google.com/maps/dir/?api=1&destination=' + l.lat + ',' + l.lon : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l.nombre + ', ' + l.direccion + ', Horcajo de Santiago');
let mapa, capaHecho, capaAvisos, capaFotos, marcaEst, marcaYo, estado = null, fotos = [], seguir = true, ultimaS = null;
const ESTANDARTE_SVG = '<svg viewBox="0 0 48 64" width="56" height="75" aria-hidden="true"><path d="M24 6v55" stroke="#F6F1E4" stroke-width="3.2" stroke-linecap="round"/><path d="M9 11h30" stroke="#E8B547" stroke-width="3.2" stroke-linecap="round"/><circle cx="24" cy="5" r="3.4" fill="#E8B547"/><path d="M11.5 12.5h25v25L24 45 11.5 37.5z" fill="#E8B547" stroke="#8A5E10" stroke-width="1.4"/><path d="M14.5 15.5h19v20.2L24 41.4l-9.5-5.7z" fill="#2B5DA8"/><circle cx="24" cy="25" r="5.2" fill="#F6F1E4"/><path d="M20.9 28.3v-6.6l3.1 4 3.1-4v6.6" fill="none" stroke="#2B5DA8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function posEstandarte(e) { return e.s > 0 ? tramoHasta(e.s).pop() : [IGLESIA.lat, IGLESIA.lon]; }
function verEstandarte(zoom) {
  const destino = (!estado || estado.s < 0 || estado.estado === 'llegada' || estado.estado === 'iglesia' || estado.estado === 'puerta') ? [IGLESIA.lat, IGLESIA.lon] : posEstandarte(estado);
  const z = zoom || Math.max(mapa.getZoom(), 17);
  // Centra el estandarte en el hueco libre entre la barra de arriba y la tarjeta de abajo
  const arriba = ($('.capaSuperior') || {}).offsetHeight || 0, abajo = ($('#tarjeta') || {}).offsetHeight || 0;
  const pt = mapa.project(destino, z).add([0, (abajo - arriba) / 2]);
  mapa.setView(mapa.unproject(pt, z), z);
}
function iniciarMapa() {
  mapa = L.map('mapa', { zoomControl: false, attributionControl: true });
  L.tileLayer(C.MAPA_TESELAS || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 21, maxNativeZoom: C.MAPA_ZOOM_NATIVO || 19, className: 'teselas', attribution: C.MAPA_ATRIBUCION || '© OpenStreetMap' }).addTo(mapa);
  const todo = RUTA.map(p => [p.lat, p.lon]);
  L.polyline(todo, { color: '#141B3A', weight: 9, opacity: .7, interactive: false }).addTo(mapa);
  L.polyline(todo, { color: '#8EC5FF', weight: 3.5, dashArray: '1 9', interactive: false }).addTo(mapa);
  capaHecho = L.polyline([], { color: '#E8B547', weight: 7, className: 'ruta-hecha', interactive: false }).addTo(mapa);
  mapa.fitBounds(L.latLngBounds(todo), { paddingTopLeft: [10, 150], paddingBottomRight: [10, 200] });
  mapa.on('dragstart', () => { seguir = false; });
  // La iglesia y las ermitas se ven siempre; el resto de puntos, solo al acercar el mapa.
  const menores = L.layerGroup();
  D.puntos.forEach(p => {
    const mayor = p.e || p === IGLESIA, px = mayor ? 46 : 30;
    if (!mayor && C.MAPA_PUNTOS_RUTA === false) return;   // sin los puntos de la ruta: solo iglesia, ermitas y bares
    const ic = L.divIcon({ className: 'ic', html: miniatura(p, px).outerHTML, iconSize: [px, px], iconAnchor: [px / 2, px / 2] });
    L.marker([p.lat, p.lon], { icon: ic, title: p.n, zIndexOffset: mayor ? 500 : 0 }).addTo(mayor ? mapa : menores).on('click', () => fichaPunto(p));
  });
  const verMenores = () => { if (mapa.getZoom() >= 17) menores.addTo(mapa); else menores.remove(); };
  mapa.on('zoomend', verMenores); verMenores();
  mapa.on('zoomend', pintarFotosMapa);
  // Bares y restaurantes
  const pinComer = L.divIcon({ className: 'ic', html: '<div class="pinComer">' + ico('<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 1-3 3.5-3 7h3v11"/>', 16) + '</div>', iconSize: [30, 30], iconAnchor: [15, 15] });
  (C.MAPA_BARES === false ? [] : window.VITOR_LOCALES || []).forEach(l => {
    if (l.lat == null) return;
    const m = L.marker([l.lat, l.lon], { icon: pinComer, title: l.nombre, zIndexOffset: 300 }).addTo(mapa);
    m.bindPopup(() => {
      const e = estadoLocal(l, new Date());
      return h('div', { class: 'popLocal' }, h('strong', {}, l.nombre, l.nuevo ? h('span', { class: 'nuevo', text: 'Recién abierto' }) : null), h('span', { text: l.tipo }), h('span', { class: 'estadoLocal ' + e.clase, text: e.txt }),
        h('a', { href: comoLlegar(l), target: '_blank', rel: 'noopener', text: 'Cómo llegar' }));
    });
    MARCAS_LOCALES.set(l.nombre, m);
  });
  capaAvisos = L.layerGroup().addTo(mapa);
  capaFotos = L.layerGroup().addTo(mapa);
  mapa.on('click', e => {
    if (!DEMO) return;
    simulada = [e.latlng.lat, e.latlng.lng];
    pintaYo({ lat: simulada[0], lon: simulada[1] });
    tostada('Posición simulada colocada. Ya puedes enviar avisos.');
  });
}
function pintaYo(p) {
  miPos = p;
  if (!marcaYo) marcaYo = L.marker([p.lat, p.lon], { icon: L.divIcon({ className: 'ic', html: '<div class="yo"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), zIndexOffset: 900, interactive: false }).addTo(mapa);
  else marcaYo.setLatLng([p.lat, p.lon]);
}
function pintarMapa() {
  const e = estado;
  capaHecho.setLatLngs(e.s > 0 ? tramoHasta(e.s) : []);
  capaAvisos.clearLayers();
  if (marcaEst) { marcaEst.remove(); marcaEst = null; }
  const enCalle = e.s >= 0 && e.estado !== 'llegada' && e.estado !== 'terminado' && e.estado !== 'iglesia';
  if (enCalle) {
    const c = posEstandarte(e), cuando = e.ultimo ? hace(e.ultimo.creado) : '';
    marcaEst = L.marker(c, { icon: L.divIcon({ className: 'ic', html: '<div class="estandarte">' + (cuando ? '<span class="cuando">' + cuando + '</span>' : '') + ESTANDARTE_SVG + '<span class="halo"></span></div>', iconSize: [64, 84], iconAnchor: [32, 81] }), zIndexOffset: 1000, title: 'Estandarte: última posición confirmada', keyboard: true }).addTo(mapa);
    marcaEst.on('click', () => { seguir = true; verEstandarte(18); });
    if (seguir && e.s !== ultimaS) verEstandarte();
    ultimaS = e.s;
  } else if (e.estado === 'llegada' || e.estado === 'terminado' || e.estado === 'iglesia' || e.estado === 'puerta') {
    // En la iglesia (vuelta al templo) o ya en la sacristía: el estandarte queda fijo en la Puerta del Sol
    marcaEst = L.marker([IGLESIA.lat, IGLESIA.lon], { icon: L.divIcon({ className: 'ic', html: '<div class="estandarte">' + '<span class="cuando">' + (e.estado === 'iglesia' ? 'En la iglesia' : e.estado === 'puerta' ? 'Puerta de la sacristía' : 'En la sacristía') + '</span>' + ESTANDARTE_SVG + '</div>', iconSize: [64, 84], iconAnchor: [32, 81] }), zIndexOffset: 1000, title: 'Estandarte: en la iglesia hasta el ' + PROXIMA, keyboard: true }).addTo(mapa);
    marcaEst.on('click', () => { seguir = true; verEstandarte(18); });
    if (seguir && ultimaS !== 'iglesia') { ultimaS = 'iglesia'; requestAnimationFrame(() => verEstandarte(17)); }
  }
  // Avisos sueltos sin confirmar, agrupados por zona (los que ya forman parte de una confirmación no se dibujan)
  const confirmados = e.recientes.filter(a => a.ok);
  const sueltos = e.recientes.filter(a => !a.ok && !confirmados.some(c => dist(a.lat, a.lon, c.lat, c.lon) <= C.RADIO_M * 1.5));
  const zonas = [];
  sueltos.forEach(a => {
    const z = zonas.find(z => z.tipo === (a.tipo === 'acercan' ? 'acercan' : 'pos') && dist(a.lat, a.lon, z.lat, z.lon) <= C.RADIO_M);
    if (z) { z.devs.add(a.dev); z.ult = Math.max(z.ult, a.creado); z.duda = z.duda || a.duda; }
    else zonas.push({ tipo: a.tipo === 'acercan' ? 'acercan' : 'pos', t: a.tipo, lat: a.lat, lon: a.lon, devs: new Set([a.dev]), ult: a.creado, duda: a.duda });
  });
  zonas.forEach(z => {
    const n = z.devs.size;
    const txt = (z.tipo === 'acercan' ? 'Se acerca: ' + n + (n === 1 ? ' aviso' : ' avisos') + ' (informativo)' : z.duda ? 'Posición en duda: ' + n + ' avisos aquí y otros en otro sitio' : n + (n === 1 ? ' aviso' : ' avisos') + ' sin confirmar en esta zona') + '. Último ' + hace(z.ult) + '.';
    L.marker([z.lat, z.lon], { icon: L.divIcon({ className: 'ic', html: '<div class="zonaAviso' + (z.tipo === 'acercan' ? ' acercan' : '') + '">' + n + '</div>', iconSize: [28, 28], iconAnchor: [14, 14] }), zIndexOffset: 150 })
      .bindPopup(txt).addTo(capaAvisos);
  });
  pintarFotosMapa();
}

/* Fotos en el mapa agrupadas por zona: las que caen a menos de ~56 px en pantalla forman una burbuja con la
   miniatura de la más votada y el número. Al acercar el mapa se separan; al tocar una burbuja se abre la tira. */
const ESC = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function pintarFotosMapa() {
  if (!mapa || !capaFotos) return;
  capaFotos.clearLayers();
  const z = mapa.getZoom(), grupos = [], R = 56;
  fotos.filter(f => !sinLugar(f)).slice(0, 400).forEach(f => {
    const pt = mapa.project([f.lat, f.lon], z);
    const g = grupos.find(g => Math.abs(g.x - pt.x) < R && Math.abs(g.y - pt.y) < R);
    if (g) { g.fotos.push(f); g.x = (g.x * (g.fotos.length - 1) + pt.x) / g.fotos.length; g.y = (g.y * (g.fotos.length - 1) + pt.y) / g.fotos.length; }
    else grupos.push({ x: pt.x, y: pt.y, fotos: [f] });
  });
  grupos.forEach(g => {
    const top = g.fotos.reduce((a, b) => (b.megusta || 0) > (a.megusta || 0) ? b : a), n = g.fotos.length;
    const pos = n === 1 ? [top.lat, top.lon] : mapa.unproject([g.x, g.y], z);
    const html = '<div class="pinfoto' + (n > 1 ? ' grupo' : '') + '"><img src="' + ESC(top.mini || top.url) + '" alt="" loading="lazy">' + (n > 1 ? '<span class="cuenta">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</div>';
    const tam = n > 1 ? 48 : 36;
    L.marker(pos, { icon: L.divIcon({ className: 'ic', html, iconSize: [tam, tam], iconAnchor: [Math.round(tam * 0.15), Math.round(tam * 0.85)] }), zIndexOffset: 600 + n,   // asoma arriba a la derecha del punto: no tapa del todo la ermita y se puede tocar
      title: n > 1 ? n + ' fotos en esta zona' : 'Foto en ' + lugarDe(top), keyboard: true })
      .addTo(capaFotos).on('click', () => n > 1 ? verZonaFotos(g.fotos) : verFoto(top));
  });
}
function verZonaFotos(lista) {
  const orden = lista.slice().sort((a, b) => (b.megusta || 0) - (a.megusta || 0) || b.creado - a.creado);
  $('#zonaTitulo').textContent = lugarDe(orden[0]).replace(/^Cerca de /, '');
  $('#zonaNota').textContent = orden.length + ' fotos en esta zona. Acerca el mapa para verlas por separado.';
  const tira = $('#zonaTira'); tira.replaceChildren();
  orden.forEach(f => tira.append(h('button', { type: 'button', class: 'zonaFoto', 'aria-label': 'Ver foto de ' + autorDe(f) + ', ' + hora(f.creado), onclick: () => verFoto(f) },
    h('img', { src: f.mini || f.url, alt: '', loading: 'lazy' }), chipMeGusta(f))));
  $('#zonaAcercar').onclick = () => { cerrarHojas(); mapa.fitBounds(L.latLngBounds(orden.map(f => [f.lat, f.lon])).pad(0.3), { maxZoom: 19 }); };
  abrir('#hojaZona');
}

/* ───────────── Cabecera, progreso y tarjeta ───────────── */
const nombreHito = i => i === 0 ? 'la iglesia' : i === HITOS.length - 1 ? 'la Puerta del Sol' : HITOS[i].n;
function distanciaTxt() {
  if (!miPos || !estado || estado.s < 0) return '';
  const [la, lo] = posEstandarte(estado), d = dist(miPos.lat, miPos.lon, la, lo);
  return d < 60 ? 'Lo tienes al lado.' : 'A ' + (d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km') + ' de ti.';
}
function llevame() {
  const [la, lo] = posEstandarte(estado);
  return h('a', { class: 'boton', href: 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=' + la + ',' + lo, target: '_blank', rel: 'noopener' }, 'Llévame');
}
const pill = (etq, valor) => h('span', { class: 'pill' }, etq ? etq + ' ' : '', h('b', { text: valor }));
function pintarEstado() {
  const e = estado, ahora = Date.now();
  const nombres = { antes: 'Próximamente', esperando: 'Esperando la salida', puerta: 'En la puerta', recorrido: 'En la calle', iglesia: 'En la iglesia', llegada: 'En la sacristía', terminado: 'Avisos cerrados' };
  document.querySelectorAll('.chipEstado').forEach(chip => {
    chip.replaceChildren(h('span', { class: 'punto' }), nombres[e.estado]);
    chip.className = 'chip chipEstado ' + e.estado;
  });

  // Cordón: iglesia, cinco ermitas y llegada
  const barra = $('#progreso'); barra.replaceChildren();
  HITOS.forEach((hi, i) => {
    if (i) barra.append(h('span', { class: 'linea' + (e.hito >= i ? ' hecho' : '') }));
    const paso = e.hito >= i, aqui = e.hito === i && e.estado === 'recorrido';
    barra.append(h('button', { type: 'button', class: 'hito' + (paso ? ' hecho' : '') + (aqui ? ' aqui' : ''), title: hi.n,
      'aria-label': hi.n + (aqui ? ', posición actual' : paso ? ', ya visitado' : ', pendiente'), onclick: () => fichaPunto(hi.p) }, miniatura(hi.p, 38)));
  });
  const sigI = Math.min(HITOS.length - 1, e.hito + 1), sig = HITOS[sigI];
  const cap = $('#progresoTxt'); cap.replaceChildren();
  if (e.estado === 'recorrido' && e.parada) cap.append('En ', h('b', { text: CORTO[e.parada.i] }), '. Después, ' + nombreHito(e.parada.i + 2) + '.');
  else if (e.estado === 'recorrido') cap.append('Entre ' + nombreHito(e.hito) + ' y ', h('b', { text: nombreHito(sigI) }), '.');
  else if (e.estado === 'puerta') cap.append(h('b', { text: 'En la puerta de la sacristía.' }), ' Después, entrega al caballero en la Puerta del Sol.');
  else if (e.estado === 'iglesia') cap.append(h('b', { text: 'En la iglesia.' }), ' Se va acercando a la Puerta del Sol.');
  else if (e.estado === 'llegada') cap.append(h('b', { text: 'Recorrido completo.' }), ' Siete tramos y cinco ermitas.');
  else cap.append('Salida desde la Iglesia Parroquial, cinco ermitas y ' + km(TOTAL) + ' por delante.');

  // Tarjeta
  const tit = $('#tTitulo'), sub = $('#tSub'), stats = $('#tStats'), bots = $('#tBotones'), linea = $('#tLinea');
  stats.replaceChildren(); bots.replaceChildren(); sub.textContent = ''; linea.replaceChildren();
  const tc = $('#tCuenta'); tc.replaceChildren(); tc.hidden = true;
  const cuentaVisible = () => { tc.append(h('p', { class: 'etq', text: 'Faltan para la Salve del ' + PROXIMA + ':' }), cuentaAtras(T_PROXIMA, 'la Salve del ' + PROXIMA)); tc.hidden = false; };
  const boton = (txt, tipo, cls) => h('button', { type: 'button', class: cls || '', text: txt, onclick: () => enviarAviso(tipo) });
  if (e.estado === 'terminado') {
    tit.textContent = 'El Vítor 2026 ha terminado';
    linea.append('El estandarte descansa en la iglesia hasta el ' + PROXIMA + '.');
    cuentaVisible();
    sub.textContent = 'Las fotos de este año siguen en la galería. ¡Hasta el año que viene!';
    } else if (e.estado === 'antes') {
    tit.textContent = 'Falta poco para el Vítor';
    linea.append('Faltan ', h('b', { text: dura(Math.max(0, T_SALVE - ahora)).replace(/^(\d+) h/, (m, x) => x >= 48 ? Math.floor(x / 24) + ' días y ' + (x % 24) + ' h' : m) }), ' para la Salve.');
    const ms = Math.max(0, T_SALVE - ahora), d = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5), mm = Math.floor(ms % 36e5 / MS);
    const caja = (n, u) => h('div', {}, h('b', { text: String(n) }), h('span', { text: u }));
    stats.append(h('div', { class: 'cuenta', role: 'timer', 'aria-label': 'Faltan ' + d + ' días, ' + hh + ' horas y ' + mm + ' minutos para la Salve' },
      caja(d, d === 1 ? 'día' : 'días'), caja(hh, hh === 1 ? 'hora' : 'horas'), caja(mm, 'min')));
    sub.textContent = 'Para el canto de la Salve, el 7 de diciembre a las 20:00. Las fotos se abren a esa hora y los avisos, cuando el caballero recibe el estandarte.';
  } else if (e.estado === 'esperando') {
    tit.textContent = 'Esperando el estandarte';
    linea.append('Tras la Salve sale a la puerta de la sacristía.');
    if (!DEMO && !C.PRUEBAS && ahora > T_SALVE) stats.append(pill('La Salve empezó hace', dura(ahora - T_SALVE)));
    sub.textContent = 'A las 20:05 sale a la puerta de la sacristía. Los avisos se abren en cuanto el caballero reciba el estandarte. Mientras, puedes hacer fotos de la Salve.';
  } else if (e.estado === 'puerta') {
    tit.textContent = 'En la puerta de la sacristía';
    linea.append('Desde las ', h('b', { text: hora(e.puertaT) }), ' (' + hace(e.puertaT) + '). Suele estar unas dos horas; después va a la Puerta del Sol y se entrega al caballero portador.');
    stats.append(pill('En la puerta desde', hora(e.puertaT)));
    const falta = e.desdeSalida - ahora;
    sub.textContent = 'Cuando el caballero reciba el estandarte, la organización lo confirmará y se abrirán los avisos para seguirlo entre todos.' + (falta > 0 && !DEMO && !C.PRUEBAS ? '' : '');
  } else if (e.estado === 'iglesia') {
    tit.textContent = 'En la iglesia';
    linea.append('Llegó a la iglesia ', h('b', { text: hace(e.llegadaT) }), ' y se va acercando a la Puerta del Sol (suele durar una hora).');
    stats.append(pill('Llegada a las', hora(e.llegadaT)));
    if (e.salidaT) stats.append(pill('Recorrido', dura(e.llegadaT - e.salidaT)));
    const falta = e.llegadaT + (C.SACRISTIA_TRAS_MIN ?? 30) * MS - ahora;
    void falta;
    sub.textContent = 'Cuando la organización confirme que el estandarte ya está en la sacristía, terminará la procesión y se cerrarán los avisos.';
    bots.append(boton('Sigue acercándose', 'aqui'));
  } else if (e.estado === 'llegada') {
    tit.textContent = 'En la sacristía';
    linea.append('La procesión ha terminado' + (e.salidaT ? ' tras ' + dura(e.sacristiaT - e.salidaT) : '') + '. El estandarte descansa en la sacristía hasta el ' + PROXIMA + '.');
    stats.append(pill('Llegada a la iglesia', hora(e.llegadaT)), pill('En la sacristía', hora(e.sacristiaT)));
    if (e.salidaT) stats.append(pill('Duración', dura(e.sacristiaT - e.salidaT)));
    cuentaVisible();
    sub.textContent = STANDBY ? 'Los avisos y la subida de fotos están cerrados hasta el ' + PROXIMA + '. Las fotos de la gente siguen en el mapa y en la galería.' : 'Los avisos están cerrados. Puedes seguir subiendo fotos de la procesión del 8 y de los fuegos artificiales hasta la 01:00.';
    if (ahora < T_FIN) bots.append(botonFotoFinal());
  } else if (e.llegandoT != null) {
    tit.textContent = 'Llegando a la Puerta del Sol';
    linea.append('Visto ', h('b', { text: hace(e.ultimo.creado) }), '. La llegada se confirma cuando la mayoría de los avisos vienen de la iglesia durante unos minutos.');
    stats.append(pill('Último aviso', hace(e.ultimo.creado)));
    sub.textContent = 'Al confirmarse la llegada se cierran los avisos y quedan abiertas las fotos de la procesión y los fuegos.';
    bots.append(llevame(), boton('Ya está en la iglesia', 'aqui'));
  } else if (e.parada) {
    tit.textContent = 'En ' + CORTO[e.parada.i];
    if (e.duda) linea.append(h('b', { text: 'Posición en duda: hay avisos en dos sitios. ' }));
    linea.append('Parado desde hace ', h('b', { text: dura(ahora - e.parada.desde) }), '. ', distanciaTxt());
    stats.append(pill('Llevan', dura(ahora - e.parada.desde)), pill('Último aviso', hace(e.ultimo.creado)));
    if (e.ultimo.oficial) {
      stats.append(pill('Lo confirma', C.AYTO_MAPA_URL ? 'la posición oficial del Ayuntamiento' : 'la organización'));
      if (C.AYTO_MAPA_URL) linea.append(' ', h('a', { href: C.AYTO_MAPA_URL, target: '_blank', rel: 'noopener', text: 'Ver el mapa oficial del Ayuntamiento' }));
    }
    else if (e.ultimo.n >= 2) stats.append(pill('Lo confirman', e.ultimo.n + ' personas'));
    bots.append(llevame(), boton('Sigue ahí', 'parados'), boton('Ya ha salido', 'salen'));
  } else {
    tit.textContent = e.s < 60 ? '¡El portador ya tiene el estandarte!' : 'Camino de ' + nombreHito(sigI);
    if (e.duda) linea.append(h('b', { text: 'Posición en duda: hay avisos en dos sitios. ' }));
    linea.append('Visto ', h('b', { text: hace(e.ultimo.creado) }), '. ', distanciaTxt());
    const tramo = (RUTA.find(p => p.s >= e.s) || RUTA[RUTA.length - 1]).t + 1;
    stats.append(pill('Tramo', tramo + ' de 7'), pill('Último aviso', hace(e.ultimo.creado)));
    if (e.ultimo.oficial) {
      stats.append(pill('Lo confirma', C.AYTO_MAPA_URL ? 'la posición oficial del Ayuntamiento' : 'la organización'));
      if (C.AYTO_MAPA_URL) linea.append(' ', h('a', { href: C.AYTO_MAPA_URL, target: '_blank', rel: 'noopener', text: 'Ver el mapa oficial del Ayuntamiento' }));
    }
    else if (e.ultimo.n >= 2) stats.append(pill('Lo confirman', e.ultimo.n + ' personas'));
    sub.textContent = 'Suelen llegar a la Puerta del Sol sobre las 19:00 del día 8.';
    bots.append(llevame(), boton('Está aquí', 'aqui'), boton('Ya ha pasado', 'pasado'));
  }
  sub.hidden = !sub.textContent;
  const kmBox = $('#tKm'); kmBox.hidden = e.s < 0;
  if (e.s >= 0) {
    const pc = Math.round(e.s / TOTAL * 100);
    $('#tKmFill').style.width = pc + '%';
    $('#tKmBarra').setAttribute('aria-valuenow', pc);
    $('#tKmTxt').textContent = km(e.s) + ' de ' + km(TOTAL);
  }
}

/* ───────────── Avisos ───────────── */
// Antes de que el caballero reciba el estandarte no se recogen avisos (la entrega la confirma la organización)
const antesDeEntrega = () => !DEMO && !llegado() && !!estado && estado.s < 0;
/** Toque de atención: pitido doble y vibración (mensajes por avisos erróneos). */
function pitidoAviso() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), t0 = ac.currentTime + 0.05;
    [0, 0.28].forEach(d => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = 1000;
      g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.25, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.2);
      o.connect(g).connect(ac.destination); o.start(t0 + d); o.stop(t0 + d + 0.22);
    });
    setTimeout(() => ac.close(), 1200);
  } catch (e) { /* sin sonido */ }
  try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* nada */ }
}
function avisoAtencion(titulo, texto) {
  if (!$('#hojaMensaje')) return tostada(texto, true);
  $('#mensajeTit').textContent = titulo; $('#mensajeTxt').textContent = texto;
  abrir('#hojaMensaje'); pitidoAviso();
  $('#mensajeOk').onclick = () => cerrarHojas();
}
/** ¿Este aviso no cuadra con la posición del estandarte? (por detrás, o mucho más adelante) */
function avisoErroneo(tipo, p) {
  try {
    if (!estado || !(estado.s >= 0) || tipo === 'pasado' || tipo === 'salida') return null;
    const s = estado.s;
    const cerca = proyectar(p.lat, p.lon, Math.max(0, s - 150), Math.min(TOTAL, s + 800));
    if (cerca.d <= 60) return null;
    const atras = s > 150 ? proyectar(p.lat, p.lon, 0, s - 150) : { d: Infinity };
    const delante = s + 800 < TOTAL ? proyectar(p.lat, p.lon, s + 800, TOTAL) : { d: Infinity };
    if (atras.d <= 60 && atras.d <= delante.d) return 'El estandarte ya pasó por aquí y ahora va más adelante. Los avisos «Está aquí», «Parados» o «Ya salen» son solo para cuando el estandarte está a tu lado en ese momento. Si no lo estás viendo, mira el mapa y pulsa ⟳ para saber por dónde va.';
    // Por delante no se avisa: si la posición del mapa se ha quedado atrasada, el aviso puede ser bueno
  } catch (e) { /* nada */ }
  return null;
}
async function enviarAviso(tipo) {
  if (llegado()) return tostada('El estandarte ya está en la sacristía: los avisos están cerrados.', true);
  if (antesDeEntrega()) return tostada('Los avisos se abren cuando el caballero reciba el estandarte.', true);
  const ult = guarda.get('vitor_ult', 0), falta = C.ESPERA_ENTRE_AVISOS_S * 1000 - (Date.now() - ult);
  if (!DEMO && falta > 0) return tostada('Espera ' + Math.ceil(falta / 1000) + ' s antes de enviar otro aviso.', true);
  let p;
  try { tostada('Buscando tu posición…'); p = await posicion(); } catch (e) { return tostada(e.message, true); }
  pintaYo(p);
  let mal = validarZona(p);
  if (!mal && tipo === 'salida' && dist(p.lat, p.lon, IGLESIA.lat, IGLESIA.lon) > C.CERCA_HITO_M) mal = 'Este aviso solo se puede enviar junto a la iglesia.';
  if (!mal && (tipo === 'parados' || tipo === 'salen') && ermitaCerca(p.lat, p.lon).d > C.CERCA_HITO_M) mal = 'Este aviso solo se puede enviar junto a una ermita.';
  if (mal) return tostada(mal, true);
  try {
    await conTiempo(api.aviso({ tipo, lat: p.lat, lon: p.lon, acc: p.acc }), 20);
    guarda.set('vitor_ult', Date.now());
    cerrarHojas();
    const erroneo = avisoErroneo(tipo, p);
    if (erroneo) {
      // Tres avisos erróneos (contando los mensajes de la organización) bloquean los avisos de este móvil
      let n = 0; try { if (!DEMO && typeof sb !== 'undefined' && sb) { const r = await sb.rpc('marcar_erroneo', { p_device: DEV }); n = r && r.data || 0; } } catch (e) { /* sin red */ }
      const extra = n >= 3 ? ' Es la tercera vez: tus avisos han quedado bloqueados. Puedes seguir viendo el mapa y subiendo fotos.'
        : n === 2 ? ' Es la segunda vez: a la tercera, tus avisos quedarán bloqueados.' : ' Si se repite tres veces, tus avisos quedarán bloqueados.';
      avisoAtencion(n >= 3 ? 'Avisos bloqueados' : '¿Seguro que está aquí?', erroneo + extra);
    }
    else tostada('Aviso enviado. Se confirma cuando más vecinos avisan desde la misma zona.');
    refrescar();
  } catch (e) {
    if (!esErrorRed(e)) return tostada('No se pudo enviar: ' + (e.message || 'error') + '.', true);
    guarda.set('vitor_ult', Date.now()); cerrarHojas();
    guarda.set('vitor_aviso_cola', { tipo, lat: p.lat, lon: p.lon, acc: p.acc, t: Date.now() });
    tostada('Sin cobertura: la app reintentará tu aviso sola durante 3 minutos. No hace falta repetirlo.', true);
    reintentarAviso();
  }
}
/* ───────────── Sin cobertura: avisos y fotos que esperan ───────────── */
// ¿El fallo es de la red (y merece reintento) o es un «no» del servidor (bloqueado, fuera de horario…)?
function esErrorRed(e) {
  if (navigator.onLine === false) return true;
  const m = String((e && (e.message || e.error || e)) || '');
  if (/bloquead|solo se admiten|cerrad|ya está en la sacristía|ya se entregó|aún no ha llegado|no válid/i.test(m)) return false;
  return /fetch|network|\bred\b|conexi|timeout|tiempo|Load failed|aborted|Failed|502|503|504|Demasiadas|Espera un minuto/i.test(m) || (e && Number(e.statusCode || e.status) >= 500);
}
function conTiempo(promesa, s) { return Promise.race([promesa, new Promise((_, ko) => setTimeout(() => ko(new Error('tiempo agotado')), s * 1000))]); }
let reintentandoAviso = null;
function reintentarAviso() {
  if (reintentandoAviso) return;
  const paso = async () => {
    const a = guarda.get('vitor_aviso_cola', null);
    if (!a || Date.now() - a.t > 3 * 60 * 1000 || llegado()) { guarda.set('vitor_aviso_cola', null); reintentandoAviso = null; return; }
    try {
      await conTiempo(api.aviso(a), 20);
      guarda.set('vitor_aviso_cola', null); reintentandoAviso = null;
      tostada('Ya hay cobertura: tu aviso se ha enviado.'); refrescar(); return;
    } catch (e) { if (!esErrorRed(e)) { guarda.set('vitor_aviso_cola', null); reintentandoAviso = null; return; } }
    reintentandoAviso = setTimeout(paso, 15000);
  };
  reintentandoAviso = setTimeout(paso, 10000);
}
// Fotos en cola: se guardan en el propio móvil (IndexedDB) y se suben solas al volver la cobertura
const COLA_MAX = 15, COLA_HORAS = 6;
function colaDB() {
  return new Promise((ok, ko) => { const r = indexedDB.open('vitor-cola', 1); r.onupgradeneeded = () => r.result.createObjectStore('fotos', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
}
async function colaOp(modo, fn) { const db = await colaDB(); return new Promise((ok, ko) => { const tx = db.transaction('fotos', modo); const st = tx.objectStore('fotos'); const r = fn(st); tx.oncomplete = () => ok(r && r.result); tx.onerror = () => ko(tx.error); }); }
const colaLista = () => colaOp('readonly', st => st.getAll()).catch(() => []);
const colaPoner = f => colaOp('readwrite', st => st.put(f));
const colaQuitar = id => colaOp('readwrite', st => st.delete(id)).catch(() => {});
async function encolarFoto(f) {
  const l = await colaLista();
  if (l.length >= COLA_MAX) throw new Error('ya hay ' + COLA_MAX + ' fotos esperando cobertura');
  await colaPoner(f); pintarCola();
}
async function pintarCola() {
  const n = (await colaLista()).length, e = $('#colaFotos'); if (!e) return;
  e.hidden = !n; e.textContent = n === 1 ? '📶 1 foto esperando cobertura · se subirá sola' : '📶 ' + n + ' fotos esperando cobertura · se subirán solas';
}
let subiendoCola = false;
async function subirCola() {
  if (subiendoCola || !window.indexedDB || navigator.onLine === false) return;
  subiendoCola = true; let bien = 0;
  try {
    for (const f of (await colaLista()).sort((a, b) => a.tomada - b.tomada)) {
      if (Date.now() - f.tomada > COLA_HORAS * 3600 * 1000) { await colaQuitar(f.id); continue; }
      try { apuntarMia(await conTiempo(api.subirFoto(f), 60)); await colaQuitar(f.id); bien++; }
      catch (e) { if (!esErrorRed(e)) { await colaQuitar(f.id); tostada('Una foto en espera no se pudo subir: ' + (e.message || 'error'), true); } else break; }
    }
  } finally { subiendoCola = false; pintarCola(); }
  if (bien) { tostada(bien === 1 ? 'Ya hay cobertura: se ha subido la foto que esperaba.' : 'Ya hay cobertura: se han subido ' + bien + ' fotos que esperaban.'); refrescar(); }
}
function vigilarCola() {
  pintarCola(); subirCola();
  if (guarda.get('vitor_aviso_cola', null)) reintentarAviso();
  window.addEventListener('online', () => { subirCola(); if (guarda.get('vitor_aviso_cola', null)) reintentarAviso(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) subirCola(); });
  setInterval(subirCola, 30000);
}
// Red lenta o ahorro de datos (o fotos ya esperando): fotos más ligeras, la mitad de peso
async function redLenta() {
  const c = navigator.connection || {};
  if (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || '') || (c.downlink && c.downlink < 1.5)) return true;
  return window.indexedDB ? (await colaLista()).length > 0 : false;
}
async function abrirAvisar() {
  const caja = $('#listaAvisos'); caja.replaceChildren(h('p', { class: 'nota', text: 'Buscando tu posición…' }));
  abrir('#hojaAvisar');
  let p = null, err = fueraDeFechas();
  if (!err) { try { p = await posicion(); pintaYo(p); err = validarZona(p); } catch (e) { err = e.message; } }
  caja.replaceChildren();
  if (llegado()) {
    caja.append(h('p', { class: 'nota', text: 'El estandarte ya está en la sacristía y los avisos están cerrados. Hasta la 01:00 puedes subir fotos de la procesión del 8 y de los fuegos artificiales.' }));
    const icf = h('span', { class: 'icono' }); icf.innerHTML = SVG.foto;
    if (Date.now() < T_FIN || DEMO || C.PRUEBAS) caja.append(h('button', { type: 'button', class: 'aviso principal', onclick: () => { cerrarHojas(); $('#conCaballos').checked = false; pedirFoto(); } }, icf, h('span', { class: 'txt' }, h('strong', { text: 'Hacer una foto' }), h('span', { text: 'Procesión, fuegos… queda clavada en el mapa' }))));
    return;
  }
  if (err) caja.append(h('p', { class: 'nota mal', text: err }));
  if (antesDeEntrega()) {
    caja.append(h('p', { class: 'nota', text: 'Los avisos se abren en cuanto el caballero reciba el estandarte: la organización lo confirmará y te llegará una notificación. Mientras, puedes hacer fotos.' }));
    const icf0 = h('span', { class: 'icono' }); icf0.innerHTML = SVG.foto;
    caja.append(h('button', { type: 'button', class: 'aviso principal', disabled: !!err, onclick: () => { cerrarHojas(); $('#conCaballos').checked = false; pedirFoto(); } }, icf0, h('span', { class: 'txt' }, h('strong', { text: 'Hacer una foto' }), h('span', { text: 'Salve, puerta de la sacristía… queda en el mapa' }))));
    return;
  }
  const cercaIgl = p && dist(p.lat, p.lon, IGLESIA.lat, IGLESIA.lon) <= C.CERCA_HITO_M;
  const erm = p ? ermitaCerca(p.lat, p.lon) : null, cercaErm = erm && erm.d <= C.CERCA_HITO_M;
  const enIglesia = estado && estado.estado === 'iglesia';
  if (enIglesia) caja.append(h('p', { class: 'nota', text: 'El estandarte está en la iglesia y se va acercando a la Puerta del Sol.' + (cercaIgl ? '' : ' Acércate a la iglesia para avisar.') }));
  Object.keys(TIPOS).forEach(k => {
    if (enIglesia && k !== 'aqui' && k !== 'sacristia') return;
    if (k === 'sacristia') return;   // la sacristía solo la confirma el moderador
    const antesDeSalir = estado && estado.s < 0;
    if (antesDeSalir && cercaIgl && k !== 'puerta' && k !== 'salida') return;   // junto a la iglesia antes de salir: solo las dos fases
    if (k === 'puerta' && !(cercaIgl && antesDeSalir)) return;
    if (k === 'salida' && !(cercaIgl && antesDeSalir)) return;
    if ((k === 'parados' || k === 'salen') && !cercaErm) return;
    const t = TIPOS[k];
    const prin = (k === 'salida' && estado && estado.estado === 'puerta') || (k === 'puerta' && estado && estado.estado !== 'puerta') || k === 'sacristia' || (k === 'aqui' && !enIglesia && !(cercaIgl && estado && estado.s < 0)), ic = h('span', { class: 'icono' }); ic.innerHTML = SVG[k];
    caja.append(h('button', { type: 'button', class: 'aviso' + (prin ? ' principal' : ''), disabled: !!err, onclick: () => enviarAviso(k) },
      ic, h('span', { class: 'txt' }, h('strong', { text: t.t }), h('span', { text: k === 'parados' ? 'Estás junto a ' + CORTO[erm.i] : t.d }))));
  });
  const icf = h('span', { class: 'icono' }); icf.innerHTML = SVG.foto;
  caja.append(h('button', { type: 'button', class: 'aviso', onclick: () => { cerrarHojas(); $('#conCaballos').checked = true; pedirFoto(); } }, icf, h('span', { class: 'txt' }, h('strong', { text: 'Foto del estandarte' }), h('span', { text: 'Queda clavada en el mapa' }))));
}

/* ───────────── Fotos ───────────── */
let filtroModelo = null;
function cargarFiltro() {
  if (!filtroModelo) filtroModelo = (async () => {
    for (const s of C.FILTRO_SCRIPTS) await cargaScript(s);
    return window.nsfwjs.load('MobileNetV2');
  })();
  filtroModelo.catch(() => { filtroModelo = null; });
  return filtroModelo;
}
async function pasaFiltro(lienzo) {
  try {
    const espera = new Promise((_, ko) => setTimeout(() => ko(new Error('tiempo')), C.FILTRO_ESPERA_S * 1000));
    const modelo = await Promise.race([cargarFiltro(), espera]);
    const pr = {}; (await modelo.classify(lienzo)).forEach(x => { pr[x.className] = x.probability; });
    return (pr.Porn || 0) + (pr.Hentai || 0) < C.FILTRO_UMBRAL_EXPLICITO && (pr.Sexy || 0) < C.FILTRO_UMBRAL_SUGERENTE;
  } catch (e) { return false; } // si el filtro no está disponible, decide el moderador
}
// Bytes de una imagen para el almacén: algunos móviles pierden el contenido del Blob y el servidor responde «No content provided»
async function aBytes(b) { const d = b && b.size ? new Uint8Array(await b.arrayBuffer()) : null; if (!d || !d.length) throw new Error('la imagen llegó vacía; vuelve a elegirla'); return d; }
function reducir(img, lado, calidad) {
  const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
  const c = h('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(b => ok({ blob: b, lienzo: c }), 'image/jpeg', calidad));
}
// El almacén admite como máximo 500 KB por foto: si sale más pesada (escenas con mucho detalle), se baja la calidad y luego el tamaño
const FOTO_MAX_BYTES = 450000;
async function reducirAjustado(img, lado, calidad) {
  let r = await reducir(img, lado, calidad), q = calidad, l = lado;
  while (r.blob && r.blob.size > FOTO_MAX_BYTES && l >= 640) {
    if (q > 0.5) q = Math.round((q - 0.1) * 100) / 100; else { l = Math.round(l * 0.85); q = calidad; }
    r = await reducir(img, l, q);
  }
  if (!r.blob) throw new Error('No se pudo procesar la imagen');
  return r;
}
// En muchos Xiaomi (MIUI/HyperOS) Chrome no consigue abrir la app de cámara desde la web: allí se usa la cámara
// integrada en la propia app (vídeo en directo y botón de disparo). Sigue sin poder elegirse una foto de la galería.
const ES_XIAOMI = /xiaomi|redmi|poco|miui|hyperos|\bmi \d|\bM2\d{3}/i.test(navigator.userAgent);
function usarCamaraApp() { return ES_XIAOMI || !!guarda.get('vitor_camara_app'); }
function pedirFoto(forzarApp) {
  if (!guarda.get('vitor_legal')) return abrir('#hojaLegal');
  if ((forzarApp || usarCamaraApp()) && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) return camaraIntegrada();
  $('#camara').value = ''; $('#camara').click();
  if (!/android/i.test(navigator.userAgent)) return;   // en iPhone la cámara se abre encima sin ocultar la página
  // Si en 6 s no se ha abierto la cámara del móvil (la app nunca pasa a segundo plano), se ofrece la de la app
  let salio = false; const marca = () => { if (document.hidden) salio = true; };
  document.addEventListener('visibilitychange', marca);
  setTimeout(() => {
    document.removeEventListener('visibilitychange', marca);
    if (!salio && !document.hidden && !$('#camara').files.length && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      guarda.set('vitor_camara_app', 1);
      tostada('Tu móvil no ha abierto la cámara: usamos la cámara de la app.');
      camaraIntegrada();
    }
  }, 6000);
}
async function camaraIntegrada() {
  let flujo;
  try { flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }); }
  catch (e) { return tostada('No se puede usar la cámara: da permiso de cámara a Chrome (Ajustes → Aplicaciones → Chrome → Permisos).', true); }
  const v = h('video', { class: 'camVideo', autoplay: '', muted: '', playsinline: '' }); v.srcObject = flujo; v.muted = true;
  const cerrar = () => { flujo.getTracks().forEach(x => x.stop()); capa.remove(); };
  const disparo = h('button', { type: 'button', class: 'camDisparo', 'aria-label': 'Hacer la foto' });
  const capa = h('div', { class: 'camCapa', role: 'dialog', 'aria-label': 'Cámara' }, v,
    h('div', { class: 'camBarra' }, h('button', { type: 'button', class: 'camCancelar', text: 'Cancelar', onclick: cerrar }), disparo, h('span', { class: 'camHueco' })));
  document.body.append(capa);
  try { await v.play(); } catch (e) { /* algunos móviles empiezan solos */ }
  disparo.onclick = async () => {
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    if (!c.width) return tostada('La cámara aún no está lista, prueba otra vez.', true);
    c.getContext('2d').drawImage(v, 0, 0);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
    cerrar();
    if (b) procesarFoto(b);
  };
}
async function fotoElegida(ev) {
  const archivo = ev.target.files[0]; if (!archivo) return;
  return procesarFoto(archivo);
}
async function procesarFoto(archivo) {
  const conCaballos = $('#conCaballos').checked;
  try {
    tostada('Preparando la foto…');
    const p = await posicion(); pintaYo(p);
    const mal = validarFotoZona(p); if (mal) return tostada(mal, true);
    const img = new Image(); img.src = URL.createObjectURL(archivo); await img.decode();
    const ligera = await redLenta();
    const grande = await reducirAjustado(img, ligera ? 1024 : C.FOTO_LADO_MAX, ligera ? 0.62 : C.FOTO_CALIDAD), mini = await reducir(img, C.MINIATURA_LADO, 0.6);
    URL.revokeObjectURL(img.src);
    tostada('Revisando la foto…');
    const ok = await pasaFiltro(mini.lienzo);
    const foto = { id: uuid(), tomada: Date.now(), blob: grande.blob, mini: mini.blob, lat: p.lat, lon: p.lon, estado: ok ? 'publicada' : 'pendiente', autor: miAlias() || null };
    tostada('Subiendo…');
    try { apuntarMia(await conTiempo(api.subirFoto(foto), 60)); }
    catch (e) {
      if (!esErrorRed(e) || !window.indexedDB) throw e;
      try { await encolarFoto(foto); } catch (e2) { throw new Error('sin cobertura y ' + e2.message); }
      if (conCaballos && !llegado() && !antesDeEntrega()) { guarda.set('vitor_aviso_cola', { tipo: 'aqui', lat: p.lat, lon: p.lon, acc: p.acc, t: Date.now() }); reintentarAviso(); }
      return tostada('Sin cobertura: la foto queda guardada en tu móvil y se subirá sola en cuanto haya conexión, con su hora y su sitio.', true);
    }
    if (conCaballos && !llegado() && !antesDeEntrega()) { try { await api.aviso({ tipo: 'aqui', lat: p.lat, lon: p.lon, acc: p.acc }); } catch (e) { /* la foto ya está subida */ } }
    tostada(ok ? 'Foto publicada. ¡Gracias!' : 'Foto recibida. Queda pendiente de revisión.');
    refrescar();
  } catch (e) { tostada('No se pudo subir la foto: ' + (e.message || 'sin conexión'), true); }
}
// Calle y número aproximado de cada foto del Vítor 2026 (Catastro, parcela más cercana al punto de la foto).
// Clave: primeros 8 caracteres del id de la foto → índice de calle y número.
const CALLES_2026 = 'Calle El Romero|Calle del Carmen|Calle Santa Ana|Paseo Ángela Rosa de Silva|Carretera de Pozorrubio|Calle del Agua|Calle Alonso de Céspedes|Calle Cerrillo Tomás|Calle María Teresa de Silva|Plaza del Cerrillo|Calle Cantarranas|Carretera de Cabezamesada|Calle Mártires|Calle San Sebastián|Calle Santísimo|Calle Agrupación Protección Civil|Plaza de la Inmaculada|Calle Real|Plaza de España|Avenida Castilla-La Mancha|Calle Melchor Cano|Calle Corral|Calle Ocaña|Calle Saturno|Calle Las Cruces|Calle Ramón y Cajal|Calle del Pozo|Calle Isabel la Católica|Calle Huertas'.split('|');
const DIRS_2026 = new Map('e4423178:0,3;8dc0c571:1,1;45c3360a:2,10;d8b8ed51:0,3;3b4858a9:3,4;6131b6fd:4,25;11f8f220:5,3;b5f0887c:6,9;1626fb45:0,3;f89b6162:0,3;d2466c16:2,10;9f75d713:7,3;b39c579c:7,3;c4cde1c2:5,2;335aed23:8,10;d9c34ed7:9,3;1a2fd4ea:10,18;321454f1:10,17;81e879f2:10,40;e7da5004:11,20;49a62706:12,6;1e9d5a92:13,36;2efcc9b3:11,28;08c89ebc:10,5;04efc671:12,3;ec5ca71c:4,31;d5b66895:9,4;44bc4c71:14,2;22a7a07d:1,1;fbef74b6:8,12;9fe87aa1:6,29;c784279b:14,2;b230b030:10,12;310fdf1c:1,17;9ce898bd:15,23;58ccd263:16,1;d3f68c7f:3,32;889b42cb:11,28;86188bd4:11,9;1ec9cc06:17,76;b6b47c78:1,15;04b0194e:6,2;3df6ac9e:18,6;2cf1ffec:9,3;6e340ad0:1,17;2396f954:10,54;31cd995f:14,2;943a4b2f:4,2;30f64102:11,7;560b6968:7,3;83e7b9a5:1,34;fa546540:9,3;c8af117b:9,3;639220c0:9,3;3731a8bb:9,3;bccfebf9:16,1;2824ff02:1,13;f3c08fb8:1,17;0ea3063b:1,19;186ac472:1,13;f583fea5:10,47;fd8e27c3:16,1;2acdb448:19,2;6932de6e:10,8;02878093:9,3;d8ab6a3e:20,47;d2dda751:5,19;72254393:9,4;99a63d4c:10,8;52d4b27e:10,19;8f64ed3f:17,76;3bca0799:10,19;54528052:9,2;74b922de:10,14;06351015:21,2;ad413965:22,31;7b0dddcd:10,63;6094e594:23,6;1407ecb9:10,46;2fa51525:5,19;e905cc78:10,61;325c6f29:10,57;27e76e65:10,57;88f920ae:10,18;4ab2656e:10,63;d89eb440:13,9;804df834:10,59;690a8753:24,19;ba4beb4e:25,6;51c62d70:15,25;5fbfe66a:10,83;ab00736b:6,11;6861ed66:9,3;5a2710de:9,3;adbd94d3:11,8;e3f05847:11,28;3203db1b:21,2;e8baf46d:6,2;b926300a:13,9;cb7d83f1:0,3;e49701c8:9,3;1e367d32:13,7;3575702a:26,10;e09c8a38:2,12;e739fbbf:4,8;656f65ae:6,2;5dee839f:20,1;f9ba89d4:20,7;6335bdfc:20,60;a502f13b:11,7;d91aca1b:3,5;165e7f42:21,2;8b229ecd:6,9;420d2e93:24,18;0108d21c:4,2;8a7bf440:9,3;4228eea6:27,7;177f7f1f:24,35;a9da968d:5,19;873b4883:24,17;21425240:9,3;850a5127:24,8;4277e2c1:1,22;c84a0003:19,11;daf721ba:18,2;e64f2c92:27,5;c36482c2:14,22;bb6f6442:25,1;f57d91e8:9,3;792c443d:9,3;712f7c3e:9,3;0764e53b:28,1;00bae1fa:14,45;031da07a:1,5;38d87454:14,19;df811845:18,6;3fa939dd:18,1;2a8e942e:14,35;785b1341:14,41;14cb7052:4,4;fd9fcccc:6,31;cb2272a0:6,31'.split(';').map(x => { const [k, v] = x.split(':'), [c, n] = v.split(','); return [k, CALLES_2026[+c] + ', ' + n]; }));
function lugarDe(f) {
  if (sinLugar(f)) return 'Horcajo de Santiago';
  let m = null; D.puntos.forEach(p => { const d = dist(f.lat, f.lon, p.lat, p.lon); if (!m || d < m.d) m = { d, p }; });
  if (m.d < 30) return m.p.n;                                   // en la misma ermita, iglesia o lugar señalado
  const dir = DIRS_2026.get(String(f.id || '').slice(0, 8));
  return dir || (m.d < 60 ? '' : 'Cerca de ') + m.p.n;
}
/** Cuenta atrás en cajas (días, horas, minutos) hasta una fecha. */
function cuentaAtras(destino, para) {
  const ms = Math.max(0, destino - Date.now()), d = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5), mm = Math.floor(ms % 36e5 / MS);
  const caja = (n, u) => h('div', {}, h('b', { text: String(n) }), h('span', { text: u }));
  return h('div', { class: 'cuenta', role: 'timer', 'aria-label': 'Faltan ' + d + ' días, ' + hh + ' horas y ' + mm + ' minutos para ' + para },
    caja(d, d === 1 ? 'día' : 'días'), caja(hh, hh === 1 ? 'hora' : 'horas'), caja(mm, 'min'));
}
function botonFotoFinal() {
  return h('button', { type: 'button', class: 'principal', text: 'Hacer una foto', onclick: () => { location.hash = '#fotos'; $('#conCaballos').checked = false; pedirFoto(); } });
}

/* ───── Nombre o apodo de quien hace las fotos ───── */
const MALSONANTES = ['puta', 'puto', 'polla', 'coño', 'cabron', 'cabrón', 'gilipoll', 'maricon', 'maricón', 'mierda', 'follar', 'joder', 'zorra', 'subnormal', 'hijoputa', 'nazi'];
function limpiarAlias(v) {
  v = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 20);
  if (!v) return { ok: true, v: '' };
  if (v.length < 2) return { ok: false, msg: 'El nombre debe tener al menos 2 letras.' };
  if (!/^[A-Za-zÀ-ÿñÑªº0-9 ._'-]+$/.test(v)) return { ok: false, msg: 'Usa solo letras, números, espacios y . _ - \'' };
  const n = v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (MALSONANTES.some(m => n.includes(m.normalize('NFD').replace(/[\u0300-\u036f]/g, '')))) return { ok: false, msg: 'Elige otro nombre, por favor.' };
  return { ok: true, v };
}
const miAlias = () => guarda.get('alias', '');
const autorDe = f => f.autor || 'Anónimo';

/* ───── Fotos: galería, «me gusta» y ranking ───── */
const misMeGusta = new Set(guarda.get('megusta_mios', []));
let ordenFotos = 'recientes', filtroAutor = null;
const CORAZON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2.1 0 3.6 1.1 5 2.9 1.4-1.8 2.9-2.9 5-2.9 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>';
function chipMeGusta(f) {
  const c = h('span', { class: 'mg' + (misMeGusta.has(f.id) ? ' mio' : '') }); c.innerHTML = CORAZON; c.append(String(f.megusta || 0));
  c.setAttribute('aria-label', (f.megusta || 0) + ' me gusta'); return c;
}
function filtrarAutor(nombre) { filtroAutor = nombre; location.hash = '#fotos'; pintarGaleria(); const r = $('#rejilla'); if (r) r.scrollIntoView({ block: 'nearest' }); }
function pintarGaleria() {
  const g = $('#rejilla'); g.replaceChildren();
  document.querySelectorAll('#ordenFotos button').forEach(b => b.setAttribute('aria-pressed', b.dataset.o === ordenFotos));
  g.classList.toggle('ranking', ordenFotos === 'gustadas');
  const chip = $('#filtroAutor'); chip.replaceChildren(); chip.hidden = !filtroAutor;
  if (filtroAutor) {
    const suyas = fotos.filter(f => autorDe(f) === filtroAutor), total = suyas.reduce((a, f) => a + (f.megusta || 0), 0);
    chip.append(h('span', {}, 'Fotos de ', h('b', { text: filtroAutor }), ' · ' + suyas.length + (suyas.length === 1 ? ' foto' : ' fotos') + ' · ' + total + ' ♥'),
      h('button', { type: 'button', 'aria-label': 'Quitar el filtro', text: '×', onclick: () => { filtroAutor = null; pintarGaleria(); } }));
  }
  if (!fotos.length) return g.append(h('p', { class: 'vacio', text: 'Aún no hay fotos. La primera que se haga en el recorrido aparecerá aquí y en el mapa.' }));
  let lista = filtroAutor ? fotos.filter(f => autorDe(f) === filtroAutor) : fotos;
  if (ordenFotos === 'gustadas') {
    // Fotógrafos con más «me gusta» (suma de todas sus fotos)
    if (!filtroAutor) {
      const por = new Map();
      fotos.forEach(f => { if (!f.autor) return; const a = por.get(f.autor) || { n: 0, mg: 0 }; a.n++; a.mg += f.megusta || 0; por.set(f.autor, a); });
      const top = [...por].filter(([, a]) => a.mg > 0).sort((x, y) => y[1].mg - x[1].mg || y[1].n - x[1].n).slice(0, 5);
      if (top.length) g.append(h('div', { class: 'fotografos' }, h('h3', { text: 'Fotógrafos del Vítor' }),
        h('ol', {}, top.map(([nom, a], i) => h('li', {}, h('button', { type: 'button', onclick: () => filtrarAutor(nom) },
          h('span', { class: 'pos p' + (i + 1), text: (i + 1) + 'º' }), h('strong', { text: nom }), h('span', { class: 'datos', text: a.n + (a.n === 1 ? ' foto · ' : ' fotos · ') + a.mg + ' ♥' })))))));
    }
    lista = lista.filter(f => f.megusta > 0).sort((a, b) => b.megusta - a.megusta || a.creado - b.creado).slice(0, 20);
    if (!lista.length) return g.append(h('p', { class: 'vacio', text: 'Todavía ninguna foto tiene «me gusta». Abre una y pulsa el corazón.' }));
  }
  if (!lista.length) return g.append(h('p', { class: 'vacio', text: 'No hay fotos de esta persona.' }));
  lista.forEach((f, i) => {
    const b = h('button', { type: 'button', class: 'foto', onclick: () => verFoto(f) },
      h('img', { src: f.mini, alt: 'Foto de ' + autorDe(f) + ' en ' + lugarDe(f), loading: 'lazy' }),
      chipMeGusta(f),
      h('span', { class: 'pie' }, h('strong', { text: f.pena && nombrePena(f.pena) ? nombrePena(f.pena) : lugarDe(f) }), h('span', { text: autorDe(f) + ' · ' + hace(f.creado) })));
    if (ordenFotos === 'gustadas') b.prepend(h('span', { class: 'puesto p' + (i + 1), text: (i + 1) + 'º' }));
    g.append(b);
  });
}
function pintarBotonMeGusta(f) {
  const b = $('#fotoMeGusta'), mio = misMeGusta.has(f.id);
  b.classList.toggle('mio', mio); b.setAttribute('aria-pressed', mio);
  b.innerHTML = CORAZON.replace('width="18" height="18"', 'width="24" height="24"');
  b.append(h('span', { text: mio ? 'Te gusta' : 'Me gusta' }), h('span', { class: 'cuenta', text: String(f.megusta || 0) }));
}
async function darMeGusta(f) {
  const b = $('#fotoMeGusta'); if (b.disabled) return; b.disabled = true;
  try {
    const r = await api.megusta(f.id);
    f.megusta = r.total; if (r.dado) misMeGusta.add(f.id); else misMeGusta.delete(f.id);
    guarda.set('megusta_mios', [...misMeGusta].slice(-500));
    pintarBotonMeGusta(f); if (r.dado) { b.classList.remove('late'); void b.offsetWidth; b.classList.add('late'); }
    if (!$('#vista-fotos').hidden) pintarGaleria();
  } catch (e) { tostada(/Demasiados/.test(e.message) ? 'Espera un poco antes de seguir dando «me gusta».' : 'No se pudo guardar el «me gusta». Revisa la conexión.', true); }
  b.disabled = false;
}
function verFoto(f) {
  $('#fotoGrande').src = f.url; $('#fotoGrande').alt = 'Foto en ' + lugarDe(f);
  $('#fotoPie').textContent = lugarDe(f) + ' · ' + hora(f.creado);
  const au = $('#fotoAutor'); au.replaceChildren(h('span', {}, 'Foto de ', h('b', { text: autorDe(f) })));
  if (f.autor) au.append(h('button', { type: 'button', class: 'enlace', text: 'Ver sus fotos', onclick: () => { cerrarHojas(); filtrarAutor(f.autor); } }));
  if (f.pena && nombrePena(f.pena)) au.append(h('a', { class: 'enlace', href: '#pena-' + f.pena, onclick: () => cerrarHojas(), text: 'Álbum de ' + nombrePena(f.pena) }));
  pintarBotonMeGusta(f);
  $('#fotoMeGusta').onclick = () => darMeGusta(f);
  $('#fotoCompartir').onclick = () => compartirFoto(f);
  $('#fotoMapa').hidden = sinLugar(f);
  $('#fotoMapa').onclick = () => { cerrarHojas(); location.hash = '#mapa'; mapa.setView([f.lat, f.lon], 18); };
  $('#fotoDenuncia').onclick = async () => {
    try { await api.denunciar(f.id); cerrarHojas(); tostada('Denuncia enviada. Gracias por avisar.'); refrescar(); }
    catch (e) { tostada('No se pudo enviar la denuncia.', true); }
  };
  abrir('#hojaFoto');
}
function fichaPunto(p) {
  const f = PAT[p.n], hoja = $('#hojaPunto');
  hoja.classList.toggle('rica', !!f);
  $('#puntoNombre').textContent = f ? f.titulo : (p.e ? '' : 'Punto ' + p.k + ': ') + p.n;
  $('#puntoTramo').textContent = (p.e ? 'Parada del estandarte. ' : 'Punto ' + p.k + ' de la ruta. ') + D.tramos[p.t - 1].n;
  const heroe = $('#puntoHeroe');
  if (f) { heroe.style.backgroundImage = 'url("' + imgUrl(f.fotos[0], 1000) + '")'; $('#puntoMini').replaceChildren(); }
  else { heroe.style.backgroundImage = ''; $('#puntoMini').replaceChildren(miniatura(p, 92)); }
  $('#puntoResumen').textContent = f ? f.resumen : '';
  const datos = $('#puntoDatos'); datos.replaceChildren();
  if (f) f.datos.forEach(([k, v]) => datos.append(h('dt', { text: k }), h('dd', { text: v })));
  const secs = $('#puntoSecciones'); secs.replaceChildren();
  if (f) f.secciones.forEach(([t, txt], i) => secs.append(h('details', { open: i === 0 }, h('summary', { text: t }), h('p', { text: txt }))));
  const fotosP = $('#puntoFotos'); fotosP.replaceChildren();
  if (f) f.fotos.slice(1).forEach((u, i) => fotosP.append(h('button', { type: 'button', class: 'miniFoto', 'aria-label': 'Ampliar foto ' + (i + 2) + ' de ' + f.titulo, onclick: () => visor(imgUrl(u), f.titulo) }, h('img', { src: imgUrl(u), alt: '', loading: 'lazy' }))));
  $('#puntoWeb').hidden = !f;
  if (f) $('#puntoWeb').href = f.web;
  $('#puntoPanel').href = panelEnlace(p.img.replace(/-\d+x\d+(\.jpg)$/, '$1'));
  $('#puntoPanel').textContent = f ? 'Panel de la ruta' : 'Leer su historia';
  $('#puntoPanel').className = f ? 'boton sec' : 'boton';
  $('#puntoAqui').hidden = !DEMO;
  $('#puntoAqui').onclick = () => { simulada = [p.lat, p.lon]; pintaYo({ lat: p.lat, lon: p.lon }); cerrarHojas(); tostada('Posición simulada: ' + p.n + '.'); };
  abrir('#hojaPunto');
  hoja.scrollTop = 0;
}
function visor(src, alt) {
  const v = $('#visor'); $('#visorImg').src = src; $('#visorImg').alt = alt;
  v.hidden = false; $('#visorCerrar').focus();
}

/* ───────────── Portada ───────────── */
const PORTADA_FOTO = (window.VITOR_PROXY || (x => x))('https://elvitor.com/wp-content/themes/tierra-de-vitor/assets/img/fiesta-inmaculada-concepcion-vitor-horcajo-santiago-5.jpg');
/* Fotos que se van alternando en la portada. Solo entran en el pase las que cargan bien;
   para añadir más, basta con poner su dirección aquí (o la ruta de un archivo de la carpeta img/). */
const PORTADA_FOTOS = [PORTADA_FOTO, 'img/portada-estandarte.jpg', 'img/portada-iglesia-luces.jpg']
  .concat([1, 2, 3, 4, 6, 7, 8].map(n => PORTADA_FOTO.replace('-5.jpg', '-' + n + '.jpg')));
const pase = { listas: [], i: 0, capa: 0, reloj: null, empezado: false };
function pasePortada() {
  if (pase.empezado) return; pase.empezado = true;
  // Portada: dos fotos entre la niebla (la principal y la de las manos alzadas), que se cruzan despacio con un movimiento lento.
  const capas = [$('#portadaFondo'), $('#portadaFondo2')], quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mostrar = url => {
    const c = capas[pase.capa], otra = capas[1 - pase.capa];
    c.style.backgroundImage = 'url("' + url + '")';
    c.classList.remove('lenta'); void c.offsetWidth;
    if (!quieto) c.classList.add('lenta');
    c.classList.add('activa'); otra.classList.remove('activa');
    pase.capa = 1 - pase.capa;
  };
  const siguiente = () => {
    if (document.hidden || !document.body.classList.contains('en-inicio') || pase.listas.length < 2) return;
    pase.i = (pase.i + 1) % pase.listas.length; mostrar(pase.listas[pase.i]);
  };
  // La foto principal del Vítor siempre abre el pase; las demás se añaden en su orden según van cargando.
  const orden = new Map(); let visto = false;
  const arrancar = () => { if (!visto && pase.listas.length) { visto = true; mostrar(pase.listas[0]); } };
  PORTADA_FOTOS.forEach((f, n) => {
    const url = imgUrl(f, 1400), im = new Image();
    im.onload = () => {
      if (im.naturalWidth < 500) return;
      orden.set(url, n); pase.listas.push(url); pase.listas.sort((a, b) => orden.get(a) - orden.get(b));
      if (n === 0) arrancar();
    };
    im.src = url;
  });
  setTimeout(arrancar, 2500);   // si la principal tarda, empieza con la que haya
  pase.reloj = setInterval(() => { if (!ahorro) siguiente(); }, 13000);
}
/* Contador grande de la portada: cada dígito cambia con una cortina que baja */
let reloj = null;
function relojSalve() {
  if (reloj) { reloj.pinta(); return reloj; }
  const UNI = [['d', 'días'], ['h', 'horas'], ['m', 'min'], ['s', 'seg']];
  const META = STANDBY ? T_PROXIMA : T_SALVE, ND = STANDBY ? 3 : 2;
  const caras = {}, el = h('div', { class: 'reloj', role: 'timer' });
  UNI.forEach(([k, t]) => {
    const digs = (k === 'd' ? [...Array(ND).keys()] : [0, 1]).map(() => { const d = h('span', { class: 'dig' }, h('span', { class: 'cara', text: '0' })); d.valor = '0'; return d; });
    caras[k] = digs;
    el.append(h('div', { class: 'relojU' }, h('div', { class: 'relojD' }, ...digs), h('span', { class: 'relojT', text: t })));
  });
  const poner = (d, v) => {
    if (d.valor === v) return; d.valor = v;
    const vieja = d.lastElementChild, nueva = h('span', { class: 'cara entra', text: v });
    if (ahorro || matchMedia('(prefers-reduced-motion: reduce)').matches) { d.replaceChildren(nueva); return; }
    vieja.classList.add('sale'); d.append(nueva);
    setTimeout(() => { if (vieja.parentNode) vieja.remove(); }, 650);
  };
  const pinta = () => {
    const ms = Math.max(0, META - Date.now());
    const v = { d: Math.min(ND === 3 ? 999 : 99, Math.floor(ms / 864e5)), h: Math.floor(ms % 864e5 / 36e5), m: Math.floor(ms % 36e5 / MS), s: Math.floor(ms % MS / 1000) };
    UNI.forEach(([k]) => { const n = caras[k].length, t = String(v[k]).padStart(n, '0'); caras[k].forEach((d, i) => poner(d, t[i])); });
    el.setAttribute('aria-label', 'Faltan ' + v.d + ' días, ' + v.h + ' horas, ' + v.m + ' minutos y ' + v.s + ' segundos para la Salve' + (STANDBY ? ' del ' + PROXIMA : ''));
  };
  pinta();
  setInterval(() => { if (el.isConnected && !document.hidden) pinta(); }, 1000);
  reloj = { el, pinta };
  return reloj;
}
let campanasAuto = false;
/* Vídeo de portada (La Fiesta → portadaVideo en fiesta.js): la primera vez que se abre la app, sin sonido,
   con «Activar sonido» y «Saltar»; al terminar entra el pase de fotos de siempre. */
const pv = { estado: 'no', jugador: null, reloj: null };   // no · viendo · hecho
function videoPortadaToca() {
  const V = window.VITOR_FIESTA && window.VITOR_FIESTA.portadaVideo;
  if (!V || pv.estado !== 'no') return false;
  if (V.soloEnsayo && !/\/ensayo(\/|$)/.test(location.pathname)) return false;
  if (V.hasta && Date.now() >= Date.parse(V.hasta)) return false;
  if (guarda.get('portada_video_visto') === V.id) return false;
  if (navigator.connection && navigator.connection.saveData) return false;
  return true;
}
function terminarVideoPortada() {
  if (pv.estado !== 'viendo') return;
  pv.estado = 'hecho'; clearInterval(pv.reloj);
  const V = window.VITOR_FIESTA.portadaVideo; guarda.set('portada_video_visto', V.id);
  try { pv.jugador && pv.jugador.pauseVideo && pv.jugador.pauseVideo(); } catch (e) { /* nada */ }
  const caja = $('#pVideo'); caja.classList.add('fuera');
  document.body.classList.remove('con-video');
  pasePortada();
  setTimeout(() => { try { pv.jugador && pv.jugador.destroy && pv.jugador.destroy(); } catch (e) { /* nada */ } caja.remove(); }, 900);
  if (!campanasAuto && document.body.classList.contains('en-inicio')) { campanasAuto = true; campanas.automatico(); }
}
function empezarVideoPortada() {
  const V = window.VITOR_FIESTA.portadaVideo;
  pv.estado = 'viendo'; document.body.classList.add('con-video');
  const sonido = h('button', { type: 'button', class: 'pvBoton', text: 'Activar sonido', onclick: () => {
    try { pv.jugador.unMute(); pv.jugador.setVolume(100); pv.jugador.playVideo(); } catch (e) { /* nada */ }
    campanas.silencio(); sonido.remove();
  } });
  const caja = h('div', { id: 'pVideo', class: 'pVideo' },
    h('div', { class: 'pvMarco' }, h('div', { id: 'pvJugador' })),
    h('div', { class: 'pvBotones' }, h('span', { class: 'pvTit', text: V.titulo }), sonido,
      h('button', { type: 'button', class: 'pvBoton saltar', text: 'Saltar', onclick: terminarVideoPortada })));
  $('#portada').append(caja);
  addEventListener('hashchange', () => { if (location.hash !== '#inicio' && location.hash !== '') terminarVideoPortada(); });
  const plazo = setTimeout(() => { if (!pv.jugador || !pv.listo) terminarVideoPortada(); }, 9000);   // sin cobertura o sin YouTube: fotos
  const crear = () => {
    pv.jugador = new YT.Player('pvJugador', {
      videoId: V.id, host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, mute: 1, playsinline: 1, controls: 0, rel: 0, modestbranding: 1, iv_load_policy: 3, fs: 0, disablekb: 1, origin: location.origin },
      events: {
        onReady: e => { pv.listo = true; clearTimeout(plazo); e.target.mute(); e.target.playVideo();
          // Se corta un instante antes del final, para que YouTube no llegue a enseñar otros vídeos
          pv.reloj = setInterval(() => { try { const d = e.target.getDuration(), t = e.target.getCurrentTime(); if (d && t >= d - .8) terminarVideoPortada(); } catch (er) { /* nada */ } }, 400); },
        onStateChange: e => { if (e.data === 0) terminarVideoPortada(); },
        onError: () => terminarVideoPortada()
      }
    });
  };
  if (window.YT && YT.Player) crear();
  else {
    const previo = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (previo) previo(); crear(); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = terminarVideoPortada; document.head.append(s);
  }
}
function pintarInicio() {
  if (STANDBY) {
    const caja = $('#inicioEstado'); if (caja.dataset.standby) { relojSalve(); return; }
    caja.dataset.standby = '1'; caja.replaceChildren(h('p', { class: 'nota centrada standbyEtq', text: 'Faltan para la Salve del ' + PROXIMA }), relojSalve().el);
    pasePortada(); return;
  }
  if (pv.estado === 'no' && document.body.classList.contains('en-inicio') && videoPortadaToca()) empezarVideoPortada();
  if (pv.estado !== 'viendo') pasePortada();
  if (pv.estado !== 'viendo' && !campanasAuto && document.body.classList.contains('en-inicio')) { campanasAuto = true; campanas.automatico(); }
  const caja = $('#inicioEstado'); caja.replaceChildren();
  if (!estado) return;
  const ahora = Date.now();
  // Desde el día de la fiesta, el contador deja paso al botón de avisar (mientras los avisos sigan abiertos)
  if (!llegado() && (ahora >= T_DIA || DEMO || C.PRUEBAS)) caja.append(h('button', { type: 'button', class: 'inicioAviso', onclick: abrirAvisar },
    'Realizar aviso'));
  if (estado.estado === 'antes' && ahora < T_DIA && !DEMO && !C.PRUEBAS) {
    caja.append(h('p', { class: 'nota centrada', text: 'Faltan para la Salve del 7 de diciembre' }), relojSalve().el,
      h('p', { class: 'nota centrada', text: 'Las fotos se abren el 7 de diciembre a las 20:00. Los avisos, cuando el caballero recibe el estandarte. Todo se cierra el 9 a la 01:00.' }));
  } else if (estado.estado === 'recorrido') {
    caja.append(h('a', { class: 'inicioVivo', href: '#mapa' }, h('span', { class: 'punto' }), estado.parada ? 'El estandarte está en ' + CORTO[estado.parada.i] + '. Ver en el mapa' : 'El estandarte está en la calle. Ver por dónde va'));
  } else if (estado.estado === 'esperando') {
    caja.append(h('a', { class: 'inicioVivo', href: '#mapa' }, h('span', { class: 'punto' }), 'Esperando la salida del estandarte. Ver en el mapa'));
  } else if (estado.estado === 'puerta') {
    caja.append(h('a', { class: 'inicioVivo', href: '#mapa' }, h('span', { class: 'punto' }), 'El estandarte está en la puerta de la sacristía. Ver en el mapa'));
  } else if (estado.estado === 'iglesia') {
    caja.append(h('a', { class: 'inicioVivo', href: '#mapa' }, h('span', { class: 'punto' }), 'El estandarte está en la iglesia y se va acercando a la Puerta del Sol. Ver en el mapa'));
  } else if (estado.estado === 'llegada' || estado.estado === 'terminado') {
    caja.append(h('p', { class: 'nota', text: 'El estandarte ya descansa en la sacristía. Faltan para la Salve del ' + PROXIMA + ':' }));
    caja.append(cuentaAtras(T_PROXIMA, 'la Salve del ' + PROXIMA));
    if (estado.estado === 'llegada' && Date.now() < T_FIN) caja.append(h('a', { class: 'inicioVivo', href: '#fotos' }, h('span', { class: 'punto' }), 'Sube tus fotos de la procesión y los fuegos'));
  }
  if (llegado()) caja.append(h('a', { class: 'inicioVivo', href: '#resumen' }, h('span', { class: 'punto' }), 'Ver el resumen del ' + C.NOMBRE_APP));
  const prev = C.EDICIONES_ANTERIORES || [];
  if (prev.length) caja.append(h('p', { class: 'nota', text: 'Ediciones anteriores: ' }, ...prev.map((y, i) => h('span', {}, i ? ' · ' : '', h('a', { href: '#resumen-' + y, text: 'Vítor ' + y })))));
}

/* ───────────── Fiesta, lugares y sabores ───────────── */
// Directo de YouTube del Ayuntamiento en la cabecera de «La fiesta».
// C.DIRECTO_YOUTUBE admite el enlace del directo (watch?v=…, youtu.be/…, /live/…) o el id del canal (UC…).
function pintarDirecto(F) {
  const v = String(F.directoVideo || C.DIRECTO_YOUTUBE || '').trim(), marco = $('#dMarco');
  let src = '', abrir = (F.canal || 'https://www.youtube.com/@HorcajodeSantiago').replace(/\/$/, '') + '/live';
  const id = v.match(/(?:v=|youtu\.be\/|\/live\/|\/embed\/)([\w-]{11})/) || (/^[\w-]{11}$/.test(v) ? [0, v] : null);
  if (/^UC[\w-]{22}$/.test(v)) src = 'https://www.youtube.com/embed/live_stream?channel=' + v;
  else if (id) { src = 'https://www.youtube.com/embed/' + id[1]; abrir = 'https://www.youtube.com/watch?v=' + id[1]; }
  $('#dEnlace').href = abrir;
  // Fuera de los días de emisión YouTube muestra «Este vídeo no está disponible»: entonces solo el botón al canal
  const ahora = Date.now(), desde = Date.parse(F.directoDesde || C.DIRECTO_DESDE || ''), hasta = Date.parse(C.DIRECTO_HASTA || '');
  const enFechas = (isNaN(desde) || ahora >= desde) && (isNaN(hasta) || ahora <= hasta);
  const previo = !enFechas && F.previo && !(ahora > hasta);
  $('#directoYT').classList.toggle('fuera', !enFechas && !previo);
  $('#directoYT').classList.toggle('previo', !!previo);
  if (previo) {   // antes de los directos: el vídeo de la declaración de interés turístico nacional
    $('#dRotuloTxt').textContent = F.previo.titulo + ' · vídeo del Ayuntamiento';
    $('#dEnlace').textContent = 'Los directos empezarán aquí. Ver el canal del Ayuntamiento';
    $('#dEnlace').href = (F.canal || '').replace(/\/$/, '') || abrir;
    if (!marco.firstChild) marco.append(h('iframe', { src: 'https://www.youtube.com/embed/' + F.previo.id + '?autoplay=0&playsinline=1&rel=0', title: F.previo.titulo, allow: 'encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', loading: 'lazy', referrerpolicy: 'strict-origin-when-cross-origin' }));
    return;
  }
  if (F.despues && (STANDBY || (!isNaN(hasta) && ahora > hasta))) {   // terminados los directos: la salida del estandarte
    $('#directoYT').classList.remove('fuera'); $('#directoYT').classList.add('previo');
    $('#dRotuloTxt').textContent = F.despues.titulo;
    $('#dEnlace').textContent = 'Ver más vídeos en el canal del Ayuntamiento';
    $('#dEnlace').href = (F.canal || '').replace(/\/$/, '') || abrir;
    marco.replaceChildren(h('iframe', { src: 'https://www.youtube.com/embed/' + F.despues.id + '?autoplay=0&playsinline=1&rel=0', title: F.despues.titulo, allow: 'encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', loading: 'lazy', referrerpolicy: 'strict-origin-when-cross-origin' }));
    return;
  }
  if (!enFechas) { $('#dEnlace').textContent = 'Ver los directos en el canal del Ayuntamiento'; return; }
  if (src && !marco.firstChild) marco.append(h('iframe', { src: src + '?autoplay=0&playsinline=1&rel=0', title: 'Directo de El Vítor en YouTube', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', loading: 'lazy', referrerpolicy: 'strict-origin-when-cross-origin' }));
}
function pintarFiesta() {
  const F = window.VITOR_FIESTA; if (!F || $('#programa').childElementCount) return;
  $('#webOficial').href = F.web; $('#canalYT').href = F.canal;
  pintarDirecto(F);
  document.querySelectorAll('.saltos a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const d = $(a.getAttribute('href')); d.scrollIntoView({ behavior: 'smooth', block: 'start' }); d.focus({ preventScroll: true }); }));
  F.programa.forEach(x => {
    const li = h('li', { class: x.clave ? 'clave' : '' }, h('span', { class: 'dia' }, x.dia, x.hora ? h('b', { text: x.hora }) : null), h('strong', { text: x.titulo }), h('p', { text: x.texto }));
    if (x.video) { const a = h('a', { class: 'vid', href: x.video.url, target: '_blank', rel: 'noopener' }); a.innerHTML = ico('<path d="M8 6l10 6-10 6z"/>', 18); a.append(' Vídeo: ' + x.videoTxt); li.append(a); }
    $('#programa').append(li);
  });
  if (STANDBY) $('#programa').append(h('li', { class: 'clave' }, h('span', { class: 'dia' }, 'Vítor 2026'), h('strong', { text: 'Así fue el Vítor 2026' }),
    h('p', { text: 'Entregado al caballero el 7 de diciembre a las 21:21, llegada a la iglesia el 8 a las 19:34 y en la sacristía a las 20:03: 22 horas y 42 minutos de procesión. Con las horas de cada ermita, las cifras de la noche y las fotos de la gente.' }),
    h('a', { class: 'vid', href: '#resumen', text: 'Ver el resumen del Vítor 2026' }),
    (() => { const a = h('a', { class: 'vid', href: 'https://www.youtube.com/watch?v=lqaxZCBHB5c', target: '_blank', rel: 'noopener' }); a.innerHTML = ico('<path d="M8 6l10 6-10 6z"/>', 18); a.append(' Vídeo: resumen del Vítor 2026, del Ayuntamiento'); return a; })()));
  const [ya, ...prox] = F.portadores, pc = $('#portadores');
  pc.append(h('div', { class: 'portAhora' }, h('div', { class: 'anio', text: String(ya.anio) }),
    h('dl', {}, h('dt', { text: 'Estandarte' }), h('dd', {}, ya.estandarte[0], h('small', { text: 'n.º ' + ya.estandarte[1] })),
      h('dt', { text: 'Borlas' }), h('dd', {}, ya.borlas[0][0], h('small', { text: 'n.º ' + ya.borlas[0][1] }), h('br'), ya.borlas[1][0], h('small', { text: 'n.º ' + ya.borlas[1][1] })),
      ya.sacristia ? h('dt', { text: 'Desde la sacristía' }) : null, ya.sacristia ? h('dd', { text: ya.sacristia }) : null,
      ya.donantes ? h('dt', { text: 'Donantes del estandarte' }) : null, ya.donantes ? h('dd', { text: ya.donantes }) : null)));
  pc.append(h('details', {}, h('summary', { text: 'Próximos años' }),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', { text: 'Año' }), h('th', { text: 'Estandarte' }), h('th', { text: 'Borlas' }))),
      h('tbody', {}, prox.map(p => h('tr', {}, h('td', { text: String(p.anio) }), h('td', { text: p.estandarte[0] }), h('td', {}, p.borlas[0][0], h('br'), p.borlas[1][0])))))));
  F.videos.forEach(v => { const a = h('a', { class: 'video', href: v.url, target: '_blank', rel: 'noopener' }, h('span', { text: v.titulo })); a.style.backgroundImage = 'url("' + v.img + '")'; $('#videos').append(a); });
}

function pintarLugares() {
  const ol = $('#listaLugares'); if (ol.childElementCount) return;
  const lugares = D.puntos.filter(p => p.e || p === IGLESIA);   // solo la iglesia y las cinco ermitas del itinerario
  lugares.forEach(p => {
    const f = PAT[p.n], museo = !p.e && p !== IGLESIA;
    const b = h('button', { type: 'button', class: 'sitio' + (museo ? ' museo' : ''), onclick: () => fichaPunto(p) },
      h('span', { class: 'pie' }, h('strong', { text: f ? f.titulo : p.n }), h('span', { text: museo ? 'Punto ' + p.k + ' de la ruta' : p === IGLESIA ? 'Salida y llegada' : 'Parada de los caballos' })));
    const propia = !f && C.MINIATURAS && C.MINIATURAS[p.n];
    b.style.backgroundImage = 'url("' + (f ? imgUrl(f.fotos[0], 800) : propia || panelUrl(p.img)) + '")';
    if (!f && !propia) { b.style.backgroundSize = '222% auto'; b.style.backgroundPosition = '9% 10%'; }
    ol.append(h('li', {}, b));
  });
}
function hh(x) { if (x >= 24) return '00:00'; const hr = Math.floor(x), mi = Math.round((x % 1) * 60); return hr + ':' + String(mi).padStart(2, '0'); }
/** ¿Está abierto ahora? Devuelve { abierto, txt, clase }. */
function estadoLocal(l, ahora) {
  const t = ahora.getTime();
  if (t >= Date.parse(C.FIESTA_INICIO) && t <= Date.parse(C.FIESTA_FIN)) return { abierto: false, clase: 'especial', txt: 'Horario especial por el Vítor' };
  if (!l.horario) return { abierto: false, clase: '', txt: (l.horarioTxt && l.horarioTxt[0]) || 'Horario por confirmar' };
  const NDIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const d = ahora.getDay(), x = ahora.getHours() + ahora.getMinutes() / 60;
  for (const [a, c] of (l.horario[d] || [])) if (x >= a && x < c) {
    const queda = c - x;
    return { abierto: true, clase: queda <= 0.75 ? 'cierra' : 'abierto', txt: (queda <= 0.75 ? 'Cierra pronto, a las ' : 'Abierto hasta las ') + hh(c) };
  }
  for (let k = 0; k < 8; k++) {
    const dd = (d + k) % 7, tr = (l.horario[dd] || []).filter(([a]) => k > 0 || a > x);
    if (tr.length) return { abierto: false, clase: '', txt: 'Cerrado. Abre ' + (k === 0 ? 'hoy' : k === 1 ? 'mañana' : 'el ' + NDIA[dd]) + ' a las ' + hh(tr[0][0]) };
  }
  return { abierto: false, clase: '', txt: 'Cerrado' };
}
function pintarLocales() {
  const caja = $('#locales'), ahora = new Date(); caja.replaceChildren();
  const L = (window.VITOR_LOCALES || []).map(l => ({ l, e: estadoLocal(l, ahora) })).sort((a, b) => b.e.abierto - a.e.abierto);
  L.forEach(({ l, e }) => {
    const ir = h('a', { class: 'boton', target: '_blank', rel: 'noopener', href: comoLlegar(l) }, 'Cómo llegar');
    const ver = MARCAS_LOCALES.has(l.nombre) ? h('button', { type: 'button', onclick: () => { location.hash = '#mapa'; setTimeout(() => { mapa.setView([l.lat, l.lon], 18); MARCAS_LOCALES.get(l.nombre).openPopup(); }, 120); } }, 'Ver en el mapa') : null;
    caja.append(h('article', { class: 'local' },
      h('div', { class: 'cabLocal' }, h('h4', {}, l.nombre, l.nuevo ? h('span', { class: 'nuevo', text: 'Recién abierto' }) : null), h('span', { class: 'estadoLocal ' + e.clase, text: e.txt })),
      h('p', { class: 'tipo', text: l.tipo }), h('p', { class: 'det', text: l.detalle }), h('p', { class: 'dir', text: l.direccion }),
      h('ul', {}, l.horarioTxt.map(x => h('li', { text: x }))),
      h('div', { class: 'fila' }, ir, ver, l.web ? h('a', { class: 'boton sec', target: '_blank', rel: 'noopener', href: l.web[1] }, l.web[0]) : null)));
  });
}
function pintarSabores() {
  pintarLocales();
  const S = window.VITOR_SABORES || [], fi = $('#saboresFiesta');
  if (fi.childElementCount) return;
  S.forEach(x => fi.append(h('button', { type: 'button', class: 'platoFiesta' + (x.foto ? ' conFoto' : ''), style: x.foto ? '--foto:url("' + x.foto + '")' : '', onclick: () => abrirReceta(x) },
    h('span', { class: 'cuando', text: x.cuando }), h('strong', { text: x.nombre }), h('span', { text: x.texto.split('. ')[0] + '.' }))));
}
function abrirReceta(x) {
  const hoja = $('#hojaReceta');
  hoja.classList.toggle('conFoto', !!x.foto);
  $('#recetaHeroe').style.backgroundImage = x.foto ? 'url("' + imgUrl(x.foto, 1000) + '")' : '';
  $('#recetaNombre').textContent = x.nombre;
  $('#recetaCuando').textContent = x.cuando;
  $('#recetaTexto').textContent = x.texto;
  const c = $('#recetaCuerpo'); c.replaceChildren();
  if (x.caracteristicas) { c.append(h('h4', { text: 'Características y tradición' })); c.append(h('dl', { class: 'caracteristicas' }, x.caracteristicas.flatMap(([t, d]) => [h('dt', { text: t }), h('dd', { text: d })]))); }
  if (x.receta) {
    const r = x.receta, datos = h('div', { class: 'datosReceta' });
    if (x.raciones) datos.append(pill('Para', x.raciones));
    if (x.tiempo) datos.append(pill('Tiempo', x.tiempo));
    if (datos.childElementCount) c.append(datos);
    c.append(h('h4', { text: x.caracteristicas ? 'Ingredientes principales' : 'Ingredientes' }));
    if (r.sinCantidades) c.append(h('p', { class: 'nota', text: r.sinCantidades }));
    c.append(h('ul', { class: 'ingredientes' }, r.ingredientes.map(i => h('li', {}, h('label', {}, h('input', { type: 'checkbox' }), h('span', { text: i }))))));
    if (r.pasos) c.append(h('h4', { text: 'Elaboración' }), h('ol', { class: 'pasos' }, r.pasos.map(p => h('li', {}, h('span', { text: p })))));
    if (r.consejo) c.append(h('p', { class: 'consejo', text: r.consejo }));
  }
  if (x.pendiente && !(x.receta && x.receta.pasos)) c.append(h('p', { class: 'pendiente', text: x.pendiente }));
  const fu = $('#recetaFuente'); fu.replaceChildren();
  if (x.fuente) x.fuente.forEach(([txt, url], i) => fu.append(i ? ' · ' : (x.fuente.length > 1 ? 'Fuentes: ' : 'Fuente: '), h('a', { href: url, target: '_blank', rel: 'noopener', text: txt })));
  abrir('#hojaReceta'); hoja.scrollTop = 0;
}

/* ───────────── Moderación ───────────── */
async function pintarModeracion() {
  const caja = $('#modCola'); caja.replaceChildren();
  let dentro = false;
  try { dentro = await api.sesion(); } catch (e) { /* sin sesión */ }
  $('#modEntrar').hidden = dentro; $('#modDentro').hidden = !dentro;
  if (!dentro) return;
  if (!$('#modArchivo').childElementCount) $('#modArchivo').append(
    h('h3', { text: 'Resumen y archivo del ' + C.NOMBRE_APP }),
    h('p', { class: 'nota', text: 'Al terminar la fiesta, guarda el resumen: así queda consultable en años siguientes tal como quedó.' }),
    h('div', { class: 'fila' },
      h('button', { type: 'button', class: 'principal', text: 'Guardar el resumen en el archivo', onclick: async () => {
        try { const R = calcularResumen(await api.todo()); await api.guardarArchivo(R); tostada('Resumen guardado en el archivo.'); } catch (e) { tostada('No se pudo guardar: ' + e.message, true); } } }),
      h('button', { type: 'button', text: 'Descargar el resumen', onclick: async () => {
        try { const R = calcularResumen(await api.todo()); const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(R, null, 1)], { type: 'application/json' })), download: C.EDICION + '.json' }); document.body.append(a); a.click(); a.remove(); }
        catch (e) { tostada('No se pudo preparar: ' + e.message, true); } } }),
      h('a', { href: '#resumen', class: 'boton', text: 'Ver el resumen' })));
  pintarModAvisos(); pintarModEventos(); pintarModPosicion(); pintarModManual(); pintarModPenas(); pintarModGalerias();
  const nov = $('#modNovedades'); if (nov) nov.remove();
  modCuenta = null; vigilarModeracion(); empezarVigilancia();
  let l = [];
  try { l = await api.pendientes(); } catch (e) { return caja.append(h('p', { class: 'nota mal', text: 'No se pudo cargar la cola: ' + e.message })); }
  if (!l.length) return caja.append(h('p', { class: 'nota', text: 'No hay fotos pendientes.' }));
  const hacer = (fn, f, msg) => async () => { try { await fn.call(api, f); tostada(msg); pintarModeracion(); refrescar(); } catch (e) { tostada('Error: ' + e.message, true); } };
  l.forEach(f => caja.append(h('div', { class: 'pend' },
    h('img', { src: f.url, alt: 'Foto pendiente en ' + lugarDe(f) }),
    h('p', { text: lugarDe(f) + ' · ' + hora(f.creado) + ' · ' + autorDe(f) + (f.revisada === false && f.denunciada ? ' · denunciada' : '') }),
    h('div', { class: 'fila' },
      h('button', { type: 'button', class: 'principal', text: 'Aprobar', onclick: hacer(api.aprobar, f, 'Foto publicada.') }),
      h('button', { type: 'button', text: 'Retirar', onclick: hacer(api.retirar, f, 'Foto retirada y borrada.') }),
      h('button', { type: 'button', text: 'Retirar y bloquear móvil', onclick: hacer(async function (x) { await this.bloquear(x); await this.retirar(x); }, f, 'Foto retirada y móvil bloqueado.') }),
      f.autor && api.quitarAutor ? h('button', { type: 'button', text: 'Quitar el nombre', onclick: hacer(api.quitarAutor, f, 'Nombre quitado: saldrá como Anónimo.') }) : null))));
}

/* Moderador: avisos push propios (peñas, fotos retenidas o denunciadas, logotipos) y novedades con el panel abierto */
async function activarPushMod() {
  const reg = await navigator.serviceWorker.ready;
  const { publica } = await (await fetch(PUSH_URL)).json();
  let sub = await reg.pushManager.getSubscription();
  try { if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveBytes(publica) }); }
  catch (e) { if (sub) await sub.unsubscribe(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveBytes(publica) }); }
  const j = sub.toJSON();
  const { error } = await sb.rpc('alta_push_mod', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
  if (error) throw error;
  guarda.set('push_mod', 1);
}
async function pintarModAvisos() {
  const caja = $('#modAvisos');
  const on = !!guarda.get('push_mod') && !!(await suscripcion().catch(() => null));
  const btn = h('button', { type: 'button', class: on ? '' : 'principal', text: on ? 'Desactivar' : 'Activar avisos', onclick: async () => {
    try {
      if (on) {
        const sub = await suscripcion(); if (sub) { const { error } = await sb.rpc('baja_push_mod', { p_endpoint: sub.endpoint }); if (error) throw error; }
        guarda.quitar('push_mod'); tostada('Avisos de moderación desactivados en este móvil.'); return pintarModAvisos();
      }
      if (LOCAL) return tostada('En la demostración no hay avisos push.', true);
      if (ES_IOS && !instalada()) return tostada('En iPhone, instala primero el acceso «Moderar» (Compartir → «Añadir a pantalla de inicio») y activa los avisos desde ahí.', true);
      if (!pushPosible()) return tostada('Este navegador no admite avisos con la app cerrada.', true);
      if (await Notification.requestPermission() !== 'granted') return tostada('Sin permiso para avisarte. Puedes darlo en los ajustes.', true);
      await activarPushMod(); tostada('¡Hecho! Te avisaremos de solicitudes de peñas, fotos retenidas o denunciadas y logotipos nuevos.');
    } catch (e) { tostada('No se pudo: ' + e.message, true); }
    pintarModAvisos();
  } });
  caja.replaceChildren(h('div', { class: 'modAvisos' + (on ? ' activo' : '') },
    h('div', { class: 'txt' }, h('strong', { text: on ? '🔔 Avisos de moderación activados' : '🔕 Avisos de moderación' }),
      h('p', { class: 'nota', text: 'Notificación en este móvil, aunque esté cerrado, cuando haya una solicitud de peña, fotos retenidas por el filtro o denunciadas, o un logotipo nuevo (las fotos, como mucho un aviso cada 5 minutos).' })), btn));
}
let modCuenta = null, modReloj = null;
async function contarModeracion() {
  const [fo, pe] = await Promise.all([api.pendientes(), api.penasTodas()]);
  return { fotos: fo.length, penas: pe.filter(p => p.estado === 'pendiente').length, logos: pe.filter(p => p.estado === 'aprobada' && p.logo_nuevo).length };
}
function pitido() {
  try { const ac = new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = 880; g.gain.setValueAtTime(.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(.3, ac.currentTime + .02); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .35);
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .4); } catch (e) { /* sin sonido */ }
}
async function vigilarModeracion() {
  if ($('#vista-moderar').hidden || $('#modDentro').hidden) return;
  let c; try { c = await contarModeracion(); } catch (e) { return; }
  const total = c.fotos + c.penas + c.logos;
  try { if (navigator.setAppBadge) total ? navigator.setAppBadge(total) : navigator.clearAppBadge(); } catch (e) { /* sin globo */ }
  const antes = modCuenta; modCuenta = c;
  if (!antes) return;
  const nuevas = Math.max(0, c.fotos - antes.fotos) + Math.max(0, c.penas - antes.penas) + Math.max(0, c.logos - antes.logos);
  if (!nuevas) return;
  const partes = [c.fotos && c.fotos + (c.fotos === 1 ? ' foto' : ' fotos'), c.penas && c.penas + (c.penas === 1 ? ' solicitud de peña' : ' solicitudes de peñas'), c.logos && c.logos + (c.logos === 1 ? ' logotipo' : ' logotipos')].filter(Boolean);
  let b = $('#modNovedades');
  if (!b) { b = h('div', { id: 'modNovedades', class: 'modNovedades', role: 'status' }); $('#modDentro').prepend(b); }
  b.replaceChildren(h('span', { text: 'Novedades: ' + partes.join(', ') + ' por revisar.' }), h('button', { type: 'button', text: 'Actualizar', onclick: () => { b.remove(); pintarModeracion(); } }));
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* sin vibración */ }
  pitido();
}
function empezarVigilancia() {
  if (modReloj) return;
  modReloj = setInterval(vigilarModeracion, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) vigilarModeracion(); });
}

/* Moderador: confirmar a mano los momentos de la procesión. Cada confirmación llega a todos al momento
   (manda sobre los avisos) y envía la notificación push correspondiente. */
const EVENTOS = [
  ['puerta', 'En la puerta de la sacristía', 'Tras la Salve, esperando la entrega'],
  ['salida', 'Entregado al caballero', 'Empieza la procesión'],
  ...CORTO.map((n, i) => ['ermita' + (i + 1), 'Llega a ' + n, 'Ermita ' + (i + 1) + ' de 5']),
  ['iglesia', 'Llega a la iglesia', 'Puerta del Sol: cierra el recorrido'],
  ['sacristia', 'En la sacristía', 'Fin de la procesión: cierra los avisos']
];
/* Moderador: notificación al momento, para todos los móviles con los avisos activados */
const PLANTILLAS_AVISO = [
  ['La procesión va con retraso', 'El estandarte avanza más despacio de lo previsto. Síguelo en el mapa.'],
  ['Cambio en el recorrido', 'Hay un cambio en el recorrido. Mira el mapa para ver por dónde va.'],
  ['Atención: aviso de la organización', ''],
];
async function pintarModManual() {
  const caja = $('#modManual');
  const tit = h('input', { id: 'manTitulo', type: 'text', maxlength: '60', placeholder: 'Ej.: La procesión va con retraso', autocomplete: 'off' });
  const cue = h('textarea', { id: 'manCuerpo', rows: '3', maxlength: '180', placeholder: 'Texto de la notificación (opcional)' });
  const cuenta = h('span', { class: 'nota' });
  const vista = h('div', { class: 'manVista' }, h('img', { src: 'iconos/icono-192.png?v=5', alt: '' }), h('div', {}, h('b', { text: '' }), h('p', { text: '' })));
  const actualizar = () => {
    vista.querySelector('b').textContent = tit.value.trim() || 'Título de la notificación';
    vista.querySelector('p').textContent = cue.value.trim();
    cuenta.textContent = tit.value.length + '/60 · ' + cue.value.length + '/180';
  };
  tit.addEventListener('input', actualizar); cue.addEventListener('input', actualizar);
  const usar = ([t, c]) => { tit.value = t; cue.value = c; actualizar(); tit.focus(); };
  const enviar = h('button', { type: 'button', class: 'principal', text: 'Enviar la notificación ahora', onclick: async () => {
    const t = tit.value.trim(), c = cue.value.trim();
    if (t.length < 3) return tostada('Escribe un título de al menos 3 letras.', true);
    if (!confirm('¿Enviar ahora a todos los móviles con los avisos activados?\n\n' + t + (c ? '\n' + c : '') + '\n\nUna vez enviada no se puede retirar.')) return;
    enviar.disabled = true;
    try { await api.avisoManual(t, c); tostada('Notificación enviada.'); tit.value = ''; cue.value = ''; actualizar(); pintarUltimas(); }
    catch (e) { tostada('No se pudo enviar: ' + e.message, true); }
    enviar.disabled = false;
  } });
  const ultimas = h('div', { class: 'manUltimas' });
  async function pintarUltimas() {
    let l = []; try { l = await api.ultimasNotificaciones(); } catch (e) { return ultimas.replaceChildren(); }
    ultimas.replaceChildren(...(l.length ? [h('p', { class: 'nota', text: 'Últimas enviadas (automáticas y manuales):' }),
      h('ul', {}, ...l.map(x => h('li', {}, h('b', { text: hora(x.creado) + ' · ' + x.titulo }), x.cuerpo ? ' ' + x.cuerpo : '')))] : []));
  }
  actualizar();
  caja.replaceChildren(h('h3', { text: 'Enviar una notificación' }),
    h('p', { class: 'nota', text: 'Para avisos que no están programados: retrasos, cambios, avisos de la organización. Llega a todos los móviles que tienen los avisos activados.' }),
    h('div', { class: 'fila' }, ...PLANTILLAS_AVISO.map(p => h('button', { type: 'button', class: 'chip', text: p[0], onclick: () => usar(p) }))),
    h('label', { for: 'manTitulo', text: 'Título' }), tit,
    h('label', { for: 'manCuerpo', text: 'Texto' }), cue, cuenta,
    h('p', { class: 'nota', text: 'Así se verá:' }), vista, enviar, ultimas);
  pintarUltimas();
}

/* Moderador: respaldar la posición del estandarte con el mapa oficial del Ayuntamiento */
let mapaMod = null, marcaMod = null, puntoMod = null;
async function pintarModPosicion() {
  const caja = $('#modPosicion');
  const url = C.AYTO_MAPA_URL || '';
  const elegido = h('p', { class: 'nota', text: 'Toca en el mapa el punto donde está el estandarte, o usa tu posición si estás junto a él.' });
  const gps = h('button', { type: 'button', class: 'gpsMod', text: '📍 Usar mi posición: estoy junto al estandarte' });
  const boton = h('button', { type: 'button', class: 'principal', text: 'Respaldar esta posición', disabled: true });
  const lista = h('div', { class: 'manUltimas' });
  const div = h('div', { id: 'mapaMod', class: 'mapaMod', role: 'application', 'aria-label': 'Mapa para marcar la posición del estandarte' });
  caja.replaceChildren(h('h3', { text: 'Respaldar la posición' }),
    h('p', { class: 'nota', text: 'Si estás junto al estandarte, o el mapa oficial del Ayuntamiento lo muestra en otro punto, márcalo aquí: la app lo toma como posición segura, por encima de los avisos de la gente, y lo indica como respaldado por la organización (o por la posición oficial del Ayuntamiento, cuando esté puesto su mapa).' }),
    gps,
    url ? h('a', { class: 'boton', href: url, target: '_blank', rel: 'noopener', text: 'Abrir el mapa del Ayuntamiento' })
        : h('p', { class: 'nota', text: 'Cuando el Ayuntamiento publique su mapa, aquí aparecerá el botón para abrirlo.' }),
    div, elegido, boton, lista);
  if (mapaMod) { mapaMod.remove(); mapaMod = null; }
  mapaMod = L.map(div, { zoomControl: true, attributionControl: false });
  L.tileLayer(C.MAPA_TESELAS || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 21, maxNativeZoom: C.MAPA_ZOOM_NATIVO || 19, className: 'teselas' }).addTo(mapaMod);
  const todo = RUTA.map(p => [p.lat, p.lon]);
  L.polyline(todo, { color: '#8EC5FF', weight: 4 }).addTo(mapaMod);
  ERMITAS.forEach((e, i) => L.circleMarker([e.lat, e.lon], { radius: 7, color: '#E8B547', fillColor: '#141B3A', fillOpacity: 1, weight: 3 }).bindTooltip(CORTO[i]).addTo(mapaMod));
  if (estado && estado.s >= 0) L.circleMarker(posEstandarte(estado), { radius: 9, color: '#fff', fillColor: '#E8B547', fillOpacity: .9, weight: 2 }).bindTooltip('Posición actual en la app').addTo(mapaMod);
  mapaMod.fitBounds(L.latLngBounds(todo).pad(.08));
  setTimeout(() => mapaMod && mapaMod.invalidateSize(), 300);
  const marcar = (lat, lon, origen) => {
    const pr = proyectar(lat, lon, 0, TOTAL);
    if (pr.d > 120) { elegido.textContent = origen === 'gps' ? 'Tu posición está a ' + Math.round(pr.d) + ' m del recorrido: acércate a la calle por la que va la procesión o marca el punto en el mapa.' : 'Ese punto queda lejos del recorrido. Toca sobre la línea azul.'; return false; }
    puntoMod = [pr.lat, pr.lon];
    if (!marcaMod || !mapaMod.hasLayer(marcaMod)) marcaMod = L.circleMarker(puntoMod, { radius: 11, color: '#fff', fillColor: '#E0262B', fillOpacity: 1, weight: 3 }).addTo(mapaMod); else marcaMod.setLatLng(puntoMod);
    const e = ermitaCerca(pr.lat, pr.lon);
    elegido.textContent = (origen === 'gps' ? 'Tu posición, encajada en el recorrido: ' : 'Punto elegido: ') + (e.d <= C.CERCA_HITO_M ? 'junto a la ermita ' + CORTO[e.i] : 'a ' + Math.round(pr.s) + ' m del inicio del recorrido') + '. Pulsa «Respaldar esta posición» para confirmarla.';
    boton.disabled = false; return true;
  };
  mapaMod.on('click', ev => marcar(ev.latlng.lat, ev.latlng.lng, 'mapa'));
  gps.onclick = async () => {
    gps.disabled = true; const txt = gps.textContent; gps.textContent = 'Buscando tu posición…';
    try {
      const p = await posicion();
      if (p.acc > 80) { elegido.textContent = 'El GPS da poca precisión ahora mismo (±' + Math.round(p.acc) + ' m). Sal a cielo abierto y reinténtalo, o marca el punto en el mapa.'; return; }
      if (marcar(p.lat, p.lon, 'gps')) { mapaMod.setView(puntoMod, 17); elegido.textContent += ' (GPS ±' + Math.round(p.acc) + ' m)'; boton.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    } catch (e) { elegido.textContent = e.message; }
    finally { gps.disabled = false; gps.textContent = txt; }
  };
  boton.onclick = async () => {
    if (!puntoMod) return;
    if (!confirm('¿Respaldar esta posición del estandarte? Se mostrará a todos como confirmada por la organización.')) return;
    boton.disabled = true;
    try { await api.respaldarPosicion(puntoMod[0], puntoMod[1]); tostada('Posición respaldada.'); puntoMod = null; await refrescar(); pintarModPosicion(); }
    catch (e) { tostada('No se pudo guardar: ' + e.message, true); boton.disabled = false; }
  };
  let hi = []; try { hi = await api.hitos(); } catch (e) { /* sin lista */ }
  const pos = hi.filter(x => /^pos-/.test(x.clave)).sort((a, b) => b.creado - a.creado).slice(0, 5);
  if (pos.length) lista.replaceChildren(h('p', { class: 'nota', text: 'Últimas posiciones respaldadas:' }),
    h('ul', {}, ...pos.map(x => { const e = ermitaCerca(x.lat, x.lon); return h('li', {}, h('b', { text: hora(x.creado) }),
      ' ' + (e.d <= C.CERCA_HITO_M ? 'Ermita ' + CORTO[e.i] : 'en el recorrido') + ' ',
      h('button', { type: 'button', class: 'chip', text: 'Deshacer', onclick: async () => {
        if (!confirm('¿Quitar esta posición respaldada? La app volverá a guiarse por los avisos.')) return;
        try { await api.anularPosicion(x.clave); tostada('Posición quitada.'); await refrescar(); pintarModPosicion(); } catch (e) { tostada('Error: ' + e.message, true); } } })); })));
}

async function pintarModEventos() {
  const caja = $('#modEventos');
  let hi = [];
  try { hi = await api.hitos(); } catch (e) { return caja.replaceChildren(h('h3', { text: 'Confirmar eventos' }), h('p', { class: 'nota mal', text: 'No se pudieron cargar: ' + e.message })); }
  const H = {}; hi.forEach(x => { H[x.clave] = x.creado; });
  const sig = EVENTOS.findIndex(([k]) => H[k] == null);
  const lista = h('ol', { class: 'modEv' }, ...EVENTOS.map(([k, n, d], i) => {
    const hecho = H[k] != null;
    return h('li', { class: (hecho ? 'hecho' : '') + (i === sig ? ' siguiente' : '') },
      h('span', { class: 'num', text: hecho ? '✓' : String(i + 1) }),
      h('span', { class: 'txt' }, h('strong', { text: n }), h('span', { text: hecho ? 'Confirmado a las ' + hora(H[k]) : d })),
      hecho
        ? h('button', { type: 'button', text: 'Deshacer', onclick: async () => {
            if (!confirm('¿Deshacer «' + n + '»? La app volverá a guiarse por los avisos para este momento.')) return;
            try { await api.anularEvento(k); tostada('Deshecho: ' + n + '.'); pintarModEventos(); refrescar(); } catch (e) { tostada('Error: ' + e.message, true); } } })
        : h('button', { type: 'button', class: i === sig ? 'principal' : '', text: 'Confirmar', onclick: async () => {
            const saltos = EVENTOS.slice(0, i).filter(([kk]) => H[kk] == null).map(([, nn]) => nn);
            if (!confirm('¿Confirmar ahora «' + n + '»?' + (saltos.length ? '\n\nAún sin confirmar antes: ' + saltos.join(', ') + '.' : '') + '\n\nSe mostrará a todos y se enviará la notificación.')) return;
            try { await api.confirmarEvento(k); tostada('Confirmado: ' + n + '.'); pintarModEventos(); refrescar(); } catch (e) { tostada('Error: ' + e.message, true); } } }));
  }));
  const acceso = MODO_MOD ? null : h('p', { class: 'nota' }, 'Para tener la moderación aparte en la pantalla de inicio, abre ', h('a', { href: 'moderador/', text: 'el acceso «Moderar»' }), ' y añádelo desde ahí.');
  caja.replaceChildren(...[h('h3', { text: 'Confirmar eventos' }), acceso,
    h('p', { class: 'nota', text: 'Confirma cada momento cuando lo veas. Manda sobre los avisos de la gente y envía la notificación a quien la tenga activada. Si te equivocas, pulsa Deshacer.' }), lista].filter(Boolean));
}
/* Moderador: Galerías. Todas las fotos (generales y de cada peña) para retirar cualquiera al momento */
let galFiltro = 'todas', galDesde = 0;
async function pintarModGalerias(mas) {
  const caja = $('#modGalerias'); if (!caja) return;
  if (!mas) galDesde = 0;
  let penas = [];
  try { penas = (await api.penasTodas()).filter(p => p.estado === 'aprobada'); } catch (e) { /* sin peñas */ }
  if (!mas) {
    const sel = h('select', { id: 'galFiltro', 'aria-label': 'Qué fotos ver', onchange: e => { galFiltro = e.target.value; pintarModGalerias(); } },
      h('option', { value: 'todas', text: 'Todas las fotos' }), h('option', { value: 'general', text: 'Fotos generales (sin peña)' }),
      ...penas.map(p => h('option', { value: p.id, text: 'Peña ' + p.nombre })));
    sel.value = penas.some(p => p.id === galFiltro) || galFiltro === 'general' ? galFiltro : 'todas';
    caja.replaceChildren(h('h3', { text: 'Galerías' }),
      h('p', { class: 'nota', text: 'Todas las fotos subidas, de la más nueva a la más antigua. Puedes retirar cualquiera al momento, aunque nadie la haya denunciado.' }),
      sel, h('div', { id: 'galLista', class: 'galMod' }));
  }
  const lista = $('#galLista'); let l = [];
  try { l = await api.fotosMod(galFiltro, galDesde); } catch (e) { return lista.append(h('p', { class: 'nota mal', text: 'No se pudieron cargar las fotos: ' + e.message })); }
  $('#galMas') && $('#galMas').remove();
  if (!l.length && !galDesde) return lista.append(h('p', { class: 'nota', text: 'Todavía no hay fotos aquí.' }));
  const nombre = id => { const p = penas.find(x => x.id === id); return p ? 'Peña ' + p.nombre : 'Peña'; };
  const quitar = (f, bloquear) => async () => {
    if (!confirm(bloquear ? '¿Retirar esta foto y bloquear el móvil que la subió?' : '¿Retirar esta foto? Se borra y no se puede deshacer.')) return;
    try { if (bloquear) await api.bloquear(f); await api.retirar(f); tostada(bloquear ? 'Foto retirada y móvil bloqueado.' : 'Foto retirada y borrada.'); tarjeta.get(f.id).remove(); api.fotosHora = 0; refrescar(); }
    catch (e) { tostada('Error: ' + e.message, true); }
  };
  const tarjeta = new Map();
  l.forEach(f => {
    const t = h('div', { class: 'galFoto' + (f.estado === 'pendiente' ? ' retenida' : '') },
      h('a', { href: f.url, target: '_blank', rel: 'noopener' }, h('img', { src: f.mini, alt: 'Foto de ' + (f.pena ? nombre(f.pena) : lugarDe(f)), loading: 'lazy' })),
      h('p', { text: (f.pena ? nombre(f.pena) : lugarDe(f)) + ' · ' + new Date(f.creado).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' + autorDe(f) + (f.estado === 'pendiente' ? ' · retenida' : '') }),
      h('div', { class: 'fila' },
        h('button', { type: 'button', text: 'Retirar', onclick: quitar(f, false) }),
        h('button', { type: 'button', text: 'Retirar y bloquear', onclick: quitar(f, true) })));
    tarjeta.set(f.id, t); lista.append(t);
  });
  galDesde += l.length;
  if (l.length === 40) lista.after(h('button', { type: 'button', id: 'galMas', class: 'boton', text: 'Ver más fotos', onclick: () => pintarModGalerias(true) }));
}
async function pintarModPenas() {
  const caja = $('#modPenas'); caja.replaceChildren(h('h3', { text: 'Peñas' }));
  let l = [];
  try { l = await api.penasTodas(); } catch (e) { return caja.append(h('p', { class: 'nota mal', text: 'No se pudieron cargar las peñas: ' + e.message })); }
  if (!l.length) return caja.append(h('p', { class: 'nota', text: 'No hay solicitudes de peñas.' }));
  const web = (C.WEB_PUBLICA || location.origin + location.pathname).replace(/index\.html$/, '');
  const mostrarEnlace = (p, codigo, donde) => {
    const url = web + '#pena-' + p.id + '-' + codigo;
    const auto = h('p', { class: 'nota', text: 'Si la peña se dio de alta desde la app, la administración se activa sola en el móvil que la pidió. Este enlace solo hace falta para otro móvil o si la pidieron por otra vía.' });
    const txt = '¡Vítor! Este es el enlace para administrar el álbum de ' + p.nombre + ' en la app del Vítor 2026. Ábrelo en el móvil (no lo compartas fuera de la peña): ' + url;
    donde.replaceChildren(auto,
      h('span', { class: 'enlacePena', text: url }),
      h('div', { class: 'fila' },
        h('button', { type: 'button', text: 'Copiar enlace', onclick: async () => { try { await navigator.clipboard.writeText(url); tostada('Enlace copiado.'); } catch (e) { tostada('No se pudo copiar: selecciónalo a mano.', true); } } }),
        h('a', { class: 'boton', href: 'https://wa.me/?text=' + encodeURIComponent(txt), target: '_blank', rel: 'noopener', text: 'Enviar por WhatsApp' })),
      h('p', { class: 'nota', text: 'Envíalo a ' + (p.contacto || 'la peña') + '. Solo se muestra ahora: si se pierde, crea uno nuevo.' }));
  };
  const accion = (fn, msg, confirmar) => async () => { if (confirmar && !confirm(confirmar)) return; try { await fn(); tostada(msg); pintarModPenas(); cargarPenas(); } catch (e) { tostada('Error: ' + e.message, true); } };
  const pend = l.filter(p => p.estado === 'pendiente'), apr = l.filter(p => p.estado === 'aprobada');
  if (pend.length) caja.append(h('p', { class: 'nota', text: 'Solicitudes pendientes (' + pend.length + ')' }));
  pend.forEach(p => {
    const zona = h('div');
    caja.append(h('div', { class: 'modPena' }, logoPena({ ...p, logo: p.logo_nuevo || p.logo }, 64), h('div', { class: 'txt' },
      h('strong', { text: p.nombre }), h('p', { class: 'nota', text: 'Contacto: ' + p.contacto }),
      h('div', { class: 'fila' },
        h('button', { type: 'button', class: 'principal', text: 'Aprobar y crear enlace', onclick: async () => { try { const c = await api.codigoPena(p.id); mostrarEnlace(p, c, zona); cargarPenas(); tostada('Peña aprobada.'); } catch (e) { tostada('Error: ' + e.message, true); } } }),
        h('button', { type: 'button', text: 'Rechazar', onclick: accion(() => api.rechazarPena(p.id), 'Solicitud rechazada.', '¿Rechazar la solicitud de ' + p.nombre + '?') })), zona)));
  });
  if (apr.length) caja.append(h('p', { class: 'nota', text: 'Peñas aprobadas (' + apr.length + ')' }));
  apr.forEach(p => {
    const zona = h('div');
    caja.append(h('div', { class: 'modPena' }, logoPena(p, 56), h('div', { class: 'txt' },
      h('strong', { text: p.nombre }), h('p', { class: 'nota', text: 'Contacto: ' + p.contacto }),
      p.logo_nuevo ? h('div', { class: 'fila' }, h('img', { class: 'penaLogo', src: p.logo_nuevo, alt: 'Logotipo nuevo pendiente', width: 56, height: 56 }),
        h('button', { type: 'button', class: 'principal', text: 'Publicar logotipo', onclick: accion(() => api.logoPena(p.id, true), 'Logotipo publicado.') }),
        h('button', { type: 'button', text: 'Descartar', onclick: accion(() => api.logoPena(p.id, false), 'Logotipo descartado.') })) : null,
      h('div', { class: 'fila' },
        h('a', { class: 'boton', href: '#pena-' + p.id, text: 'Ver álbum' }),
        h('button', { type: 'button', text: 'Nuevo enlace', onclick: async () => { if (!confirm('El enlace anterior de ' + p.nombre + ' dejará de funcionar. ¿Crear uno nuevo?')) return; try { const c = await api.codigoPena(p.id); mostrarEnlace(p, c, zona); } catch (e) { tostada('Error: ' + e.message, true); } } }),
        h('button', { type: 'button', text: 'Eliminar peña', onclick: accion(() => api.borrarPena(p.id), 'Peña eliminada.', '¿Eliminar ' + p.nombre + ' y todas las fotos de su álbum? No se puede deshacer.') })), zona)));
  });
}

/* ───────────── Hojas, pestañas y refresco ───────────── */
function abrir(sel) { cerrarHojas(); $(sel).hidden = false; $('#velo').hidden = false; const b = $(sel).querySelector('button, a, input'); if (b) b.focus(); }
function cerrarHojas() { document.querySelectorAll('.hoja').forEach(x => { x.hidden = true; }); $('#velo').hidden = true; }
// Secciones despublicadas desde config.js (SECCIONES_OCULTAS): desaparecen de la barra y sus enlaces llevan a la portada
const OCULTAS = Array.isArray(C.SECCIONES_OCULTAS) ? C.SECCIONES_OCULTAS : [];
const VISTAS = ['inicio', 'mapa', 'fiesta', 'fotos', 'sabores', 'moderar', 'resumen', 'penas', 'mialbum'].filter(v => !OCULTAS.includes(v));
OCULTAS.forEach(v => { document.querySelectorAll('nav button[data-v="' + v + '"]').forEach(b => b.remove()); const s = document.getElementById('vista-' + v); if (s) s.hidden = true; });
function ruta() {
  if (location.hash !== '#inicio' && location.hash !== '') campanas.silencio();   // las campanas solo en la portada
  let v = location.hash.slice(1), anyo = null;
  const mr = /^resumen-(\d{4})$/.exec(v); if (mr) { v = 'resumen'; anyo = mr[1]; }
  let penaId = null; const mp = /^pena-([0-9a-f-]{36})$/.exec(v); if (mp) { v = 'penas'; penaId = mp[1]; }
  // Desde la notificación «¿Dónde está el estandarte?»: mapa con la hoja de avisos abierta
  if (v === 'campanas') { v = 'mapa'; history.replaceState(null, '', location.pathname + location.search + '#mapa'); setTimeout(() => campanas.hito(), 700); }
  if (v === 'avisar') { v = 'mapa'; history.replaceState(null, '', location.pathname + location.search + '#mapa'); setTimeout(() => { abrirAvisar().catch(() => {}); }, 600); }
  if (!VISTAS.includes(v)) v = MODO_MOD ? 'moderar' : 'inicio';
  document.body.classList.toggle('en-inicio', v === 'inicio');
  document.body.classList.toggle('en-mapa', v === 'mapa');
  if (v === 'inicio') pintarInicio();
  VISTAS.forEach(n => { $('#vista-' + n).hidden = n !== v; });
  $('#cordon').hidden = v !== 'mapa';
  if (v === 'fiesta') { pintarFiesta(); pintarLugares(); }
  if (v === 'sabores') pintarSabores();
  document.querySelectorAll('nav button[data-v]').forEach(b => b.setAttribute('aria-current', b.dataset.v === (v === 'penas' || v === 'mialbum' ? 'fotos' : v) ? 'page' : 'false'));
  if (v === 'mapa' && mapa) setTimeout(() => { mapa.invalidateSize(); altoTarjeta(); }, 50);
  if (v === 'fotos') { pintarGaleria(); cargarFiltro().catch(() => {}); }
  if (v === 'moderar') pintarModeracion();
  if (v === 'resumen') pintarResumen(anyo);
  if (v === 'penas') pintarPenas(penaId);
  if (v === 'mialbum') pintarMiAlbum();
}
let anterior = null, fiestaT;
function celebrar(txt) {
  const f = $('#fiesta'); $('#fiestaTxt').textContent = txt;
  f.classList.remove('ver'); void f.offsetWidth; f.classList.add('ver');
  clearTimeout(fiestaT); fiestaT = setTimeout(() => f.classList.remove('ver'), 2900);
}
function novedades(e) {
  const clave = e.estado + '|' + e.hito + '|' + (e.parada ? 'p' + e.parada.i : '');
  if (anterior && anterior !== clave) {
    const msg = e.estado === 'puerta' ? 'El estandarte está en la puerta de la sacristía.' : e.estado === 'llegada' ? 'El estandarte ya está en la sacristía. ¡Vítor!' : e.estado === 'iglesia' ? 'El estandarte ha llegado a la iglesia.' : e.parada ? 'El estandarte está en ' + CORTO[e.parada.i] + '.' : e.estado === 'recorrido' ? (e.s < 60 ? '¡El portador ya tiene el estandarte!' : 'El estandarte sigue hacia ' + HITOS[Math.min(HITOS.length - 1, e.hito + 1)].n + '.') : null;
    if (msg) {
      if (e.estado === 'llegada' || e.estado === 'iglesia' || (e.estado === 'recorrido' && (anterior.startsWith('esperando') || anterior.startsWith('puerta'))) || e.estado === 'puerta') celebrar(msg); else tostada(msg);
      if (navigator.vibrate) navigator.vibrate(200);
      const entregado = e.estado === 'recorrido' && (anterior.startsWith('esperando') || anterior.startsWith('puerta'));
      if (!document.hidden && (entregado || e.parada || e.estado === 'iglesia' || e.estado === 'llegada')) campanas.hito();
      try { if (!guarda.get('push') && window.Notification && Notification.permission === 'granted' && document.hidden) new Notification('El Vitor en vivo', { body: msg }); } catch (x) { /* sin notificaciones */ }
    }
  }
  anterior = clave;
}
function altoTarjeta() { const t = $('#tarjeta'); if (t) document.documentElement.style.setProperty('--alto-tarjeta', t.offsetHeight + 'px'); }
let ocupado = false;
let hitosMod = [];
/* ───────────── Mapa de calor: avisos y fotos de la última hora ───────────── */
// Solo con las ubicaciones que la gente ya comparte (avisos y fotos); la app no sigue a nadie.
let avisosUlt = [], capaCalor = null, calorOn = false;
function pintarCalor() {
  try {
    if (!mapa || typeof L === 'undefined') return;
    if (!capaCalor) capaCalor = L.layerGroup();
    capaCalor.clearLayers();
    if (!calorOn) { if (mapa.hasLayer(capaCalor)) mapa.removeLayer(capaCalor); return; }
    const desde = Date.now() - 60 * 60000, pts = [];
    for (const a of avisosUlt || []) if (a.creado >= desde && a.lat && a.lon) pts.push([a.lat, a.lon]);
    for (const f of fotos || []) { const t0 = typeof f.creado === 'number' ? f.creado : Date.parse(f.creado); if (t0 >= desde && f.lat && f.lon && !(Math.abs(f.lat - 39.83) < 1e-6 && Math.abs(f.lon + 3.012) < 1e-6)) pts.push([f.lat, f.lon]); }
    // Un topo pequeño por cada aviso o foto, coloreado según cuántos hay a menos de 60 m (rojo donde más se concentran)
    const lista = pts.map(([la, lo]) => ({ la, lo, v: pts.reduce((s, q) => s + (dist(la, lo, q[0], q[1]) <= 60 ? 1 : 0), 0) }));
    const max = Math.max(1, ...lista.map(c => c.v));
    const color = x => x > 0.75 ? '#D7261E' : x > 0.5 ? '#F26B1D' : x > 0.25 ? '#F5C342' : '#3D8BD9';
    lista.sort((x, y) => x.v - y.v);   // los rojos encima
    for (const c of lista) {
      const x = c.v / max;
      L.circleMarker([c.la, c.lo], { radius: 4 + 2 * x, weight: 1, color: '#0E1430', opacity: 0.6, fillColor: color(x), fillOpacity: 0.9, interactive: false }).addTo(capaCalor);
    }
    if (!mapa.hasLayer(capaCalor)) capaCalor.addTo(mapa);
    if (!lista.length) tostada('En la última hora no hay avisos ni fotos para el mapa de calor.');
  } catch (e) { /* sin mapa de calor */ }
}
async function refrescar() {
  if (ocupado) return; ocupado = true;
  try {
    const [av, fo, hi] = await Promise.all([api.avisos(), api.fotos(), api.hitos().catch(() => hitosMod),
      (api.fiables ? api.fiables().then(l => { FIABLES = new Set(l); }).catch(() => {}) : null)]);
    hitosMod = hi; fotos = fo; avisosUlt = av; estado = analizar(av, Date.now(), hi);
    pintarEstado(); pintarMapa(); pintarCalor(); novedades(estado);
    if (!$('#vista-inicio').hidden) pintarInicio();
    if (!$('#vista-fotos').hidden) pintarGaleria();
    $('#conCaballos').closest('label').hidden = llegado();
    $('#sinRed').hidden = true;
  } catch (e) { $('#sinRed').hidden = false; }
  ocupado = false;
}

/** Demostración: recorrido simulado de las últimas horas, para enseñar la app sin salir a la calle. */
function escenarioDemo() {
  const ahora = Date.now(), L = [];
  const en = sm => { const c = tramoHasta(sm).pop(); return { lat: c[0], lon: c[1] }; };
  let n = 0;
  const gente = (tipo, pos, hace_min, cuantos, paso = 2000) => { for (let k = 0; k < cuantos; k++) L.push({ id: 'sim' + (++n), tipo, lat: pos.lat + ((k % 5) - 2) * 0.00012, lon: pos.lon + ((k % 7) - 3) * 0.00012, dev: 'sim-' + tipo + hace_min + '-' + k, creado: ahora - hace_min * MS + k * paso }); };
  const IG = { lat: IGLESIA.lat, lon: IGLESIA.lon }, E = ERMITAS.map(p => ({ lat: p.lat, lon: p.lon }));
  gente('puerta', IG, 235, 60, 8000);      // tras la Salve, en la puerta de la sacristía
  gente('salida', IG, 174, 70, 7000);      // entregado al caballero
  gente('aqui', en(300), 152, 32); gente('aqui', en(600), 141, 31);
  gente('parados', E[0], 130, 34); gente('salen', E[0], 112, 30);
  [250, 500, 750, 1000].forEach((d, i) => gente('aqui', en(FIN_TRAMO[0] + d), 101 - i * 9, 31));
  gente('parados', E[1], 62, 36); gente('salen', E[1], 41, 30);
  [250, 500, 750].forEach((d, i) => gente('aqui', en(FIN_TRAMO[1] + d), 30 - i * 9, 32));
  gente('aqui', en(FIN_TRAMO[1] + 950), 3, 33);
  gente('acercan', en(FIN_TRAMO[1] + 1150), 2, 3);
  gente('aqui', en(FIN_TRAMO[3] + 400), 4, 2); // dos avisos sueltos en otro sitio: se ven, pero no mueven el estandarte
  guarda.set('demo_avisos', L);
}
/* ───────────── App instalada en iPhone con iOS 26 ─────────────
   iOS 26 deja a las apps instaladas un alto más corto que la pantalla y reserva él mismo la franja
   de abajo (la de la raya de inicio), donde no se puede dibujar. En ese caso sobra nuestro margen
   inferior del menú: se quita para que el menú quede justo encima de esa franja, completo. */
function ajustarAlto() {
  const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const vertical = innerHeight >= innerWidth;
  const real = vertical ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  document.documentElement.classList.toggle('iosCorto', instalada && real - innerHeight > 20);
  if (typeof mapa !== 'undefined' && mapa) mapa.invalidateSize();
  if (typeof altoTarjeta === 'function') altoTarjeta();
}

/* ───────────── Portada: chispas de las hogueras y campanas ───────────── */
function prepararPortada() {
  const ch = $('#chispas');
  if (ch && !ch.childElementCount) for (let i = 0; i < 22; i++) {
    const e = document.createElement('i');
    e.style.left = (4 + Math.random() * 92) + '%';
    e.style.setProperty('--d', (5 + Math.random() * 6).toFixed(1) + 's');
    e.style.setProperty('--r', (-Math.random() * 10).toFixed(1) + 's');
    e.style.setProperty('--x', Math.round(Math.random() * 80 - 40) + 'px');
    if (Math.random() < .35) { e.style.width = e.style.height = '3px'; }
    ch.append(e);
  }
  $('#btnCampanas').addEventListener('click', () => campanas.alternar());
}
/* Campanas: suena la grabación del volteo de las campanas de Horcajo (audio/campanas-horcajo.mp3).
   Si no se puede reproducir, se sintetiza en el móvil un repique de respaldo. Solo suenan al pulsar el botón
   (los navegadores no permiten sonido automático). */
const campanas = (() => {
  let ctx = null, salida = null, sonando = false, temporizador = null, fin = null;
  // Parciales típicos de una campana de iglesia (relación con la nota, intensidad, duración relativa)
  const PARCIALES = [[0.5, .55, 1.6], [1, .9, 1], [1.19, .45, .7], [1.5, .3, .55], [2, .5, .45], [2.51, .2, .3], [3, .18, .25], [4.07, .1, .18]];
  function golpe(f, t, fuerza, largo) {
    PARCIALES.forEach(([r, a, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * r * (1 + (Math.random() - .5) * .002);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a * fuerza, t + .006);
      g.gain.exponentialRampToValueAtTime(.0001, t + largo * d);
      o.connect(g); g.connect(salida); o.start(t); o.stop(t + largo * d + .05);
    });
  }
  function repique(desde, segundos) {
    const peq = [784, 659.3, 587.3], mayor = 196;   // tres campanas pequeñas y la grande
    for (let t = 0; t < segundos; t += .28) {
      const i = Math.round(t / .28) % 6, nota = [0, 1, 2, 1, 0, 2][i];
      golpe(peq[nota], desde + t + Math.random() * .03, .22, 2.2);
    }
    for (let t = 0; t < segundos; t += 1.68) golpe(mayor, desde + t, .5, 6);
  }
  function parar(suave = true) {
    clearTimeout(temporizador); sonando = false;
    $('#btnCampanas').setAttribute('aria-pressed', 'false'); $('#btnCampanas span').textContent = 'Campanas';
    if (ctx && salida) { const t = ctx.currentTime; salida.gain.cancelScheduledValues(t); salida.gain.setValueAtTime(salida.gain.value, t); salida.gain.linearRampToValueAtTime(0, t + (suave ? 1.2 : .1)); }
    const c = ctx; fin = setTimeout(() => { try { c && c.close(); } catch (e) { /* nada */ } }, 1500); ctx = null;
  }
  function tocar() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return tostada('Este navegador no puede reproducir las campanas.', true);
    clearTimeout(fin); ctx = new AC(); ctx.resume();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    salida = ctx.createGain(); salida.gain.value = .8; salida.connect(comp);
    // un poco de eco de plaza
    const eco = ctx.createDelay(); eco.delayTime.value = .23; const ecoG = ctx.createGain(); ecoG.gain.value = .25;
    salida.connect(eco); eco.connect(ecoG); ecoG.connect(comp); ecoG.connect(eco);
    sonando = true; $('#btnCampanas').setAttribute('aria-pressed', 'true'); $('#btnCampanas span').textContent = 'Silenciar';
    repique(ctx.currentTime + .05, 14);
    temporizador = setTimeout(() => parar(true), 15000);
  }
  // Grabación real del volteo de las campanas de Horcajo; si no carga, suenan las sintetizadas
  let audio = null, conGrabacion = true;
  function boton(on) { $('#btnCampanas').setAttribute('aria-pressed', on ? 'true' : 'false'); $('#btnCampanas span').textContent = on ? 'Silenciar' : 'Campanas'; }
  function pararGrabacion(suave) {
    if (!audio) return; const a = audio; sonando = false; boton(false);
    if (!suave) { a.pause(); a.currentTime = 0; return; }
    const v0 = a.volume, t0 = performance.now();
    const paso = () => { const k = Math.min(1, (performance.now() - t0) / 800); a.volume = v0 * (1 - k); if (k < 1) requestAnimationFrame(paso); else { a.pause(); a.currentTime = 0; a.volume = 1; } };
    paso();
  }
  function tocarGrabacion() {
    if (!audio) {
      audio = new Audio('audio/campanas-horcajo.mp3'); audio.preload = 'auto';
      audio.addEventListener('ended', () => { sonando = false; boton(false); });
    }
    audio.currentTime = 0; audio.volume = 1;
    sonando = true; boton(true);
    return audio.play().catch(e => {
      sonando = false; boton(false);
      if (e && e.name === 'NotAllowedError') throw e;      // el navegador exige un toque antes de sonar
      // AbortError: se cortó al salir de la portada (es normal). Ya no hay campanas sintetizadas de respaldo:
      // sonaban como música de ordenador y podían arrancar en otra sección.
    });
  }
  // Al abrir la app en la portada, las campanas suenan solas. Si el navegador no deja sonar sin tocar la pantalla
  // (iPhone y la mayoría de Android), empiezan con el primer toque en la portada.
  let armado = false;
  function automatico() {
    if (STANDBY || sonando || armado) return;
    const tp = tocarGrabacion();
    if (!tp) return;
    tp.catch(() => {
      armado = true;
      const primerToque = ev => {
        document.removeEventListener('pointerdown', primerToque, true); armado = false;
        if (!document.body.classList.contains('en-inicio') || sonando) return;
        if (ev.target.closest && ev.target.closest('#btnCampanas')) return;   // el botón ya hace lo suyo
        if (ev.target.closest && ev.target.closest('nav, a[href]:not([href="#inicio"]), .inicioAviso')) return;   // se va a otra sección: sin campanas
        tocarGrabacion();
      };
      document.addEventListener('pointerdown', primerToque, true);
    });
  }
  // Repique por un momento clave (entregado al caballero, ermita, iglesia, sacristía): suena en cualquier sección.
  // Si el navegador exige un toque, suena con el primer toque en la pantalla.
  let armadoHito = false;
  function hito() {
    if (STANDBY) return;
    if (sonando || armadoHito) return;
    const tp = tocarGrabacion(); if (!tp) return;
    tp.catch(() => {
      armadoHito = true; tostada('🔔 Toca la pantalla para oír las campanas.');
      const toque = () => { document.removeEventListener('pointerdown', toque, true); armadoHito = false; if (!sonando) tocarGrabacion(); };
      document.addEventListener('pointerdown', toque, true);
    });
  }
  return {
    automatico, hito,
    alternar() { if (sonando) { if (audio && !audio.paused) pararGrabacion(true); else parar(); } else { const tp = tocarGrabacion(); if (tp) tp.catch(() => tostada('No se pudo reproducir el sonido de las campanas.', true)); } },
    silencio() { if (!sonando) return; if (audio && !audio.paused) pararGrabacion(false); else parar(false); }
  };
})();

/* ───────────── Instalar como app ───────────── */
function prepararInstalacion() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  vigilarVersion();
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (instalada) return;
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const btn = $('#btnInstalar'); let aviso = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); aviso = e; btn.hidden = false; });
  window.addEventListener('appinstalled', () => { btn.hidden = true; tostada('¡Listo! Ya tienes ' + (C.NOMBRE_APP || 'Vítor 2026') + ' en tu pantalla de inicio.'); });
  if (ios) btn.hidden = false;
  btn.addEventListener('click', async () => {
    if (aviso) { aviso.prompt(); const r = await aviso.userChoice; if (r.outcome === 'accepted') btn.hidden = true; aviso = null; return; }
    const pasos = ios
      ? ['Pulsa el botón <b>Compartir</b> (el cuadrado con la flecha hacia arriba). En Chrome está arriba a la derecha.', 'Baja y elige <b>Añadir a pantalla de inicio</b>.', 'Pulsa <b>Añadir</b>. Ya tienes el icono de Vítor 2026']
      : ['Abre el menú del navegador (los <b>tres puntos</b>).', 'Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.', 'Confirma. Ya tienes el icono de Vítor 2026'];
    $('#pasosInstalar').innerHTML = pasos.map(x => '<li>' + x + '</li>').join('');
    abrir('#hojaInstalar');
  });
}
/* ───────────── Compartir en redes (con el marco del Vítor 2026) ───────────── */
const WEB_APP = (C.WEB_PUBLICA || location.origin + location.pathname).replace(/index\.html$/, '');
const WEB_CORTA = WEB_APP.replace(/^https?:\/\//, '').replace(/\/$/, '');
async function fuentesListas() { try { await Promise.all(['800 60px "Big Shoulders Display"', '700 30px "Atkinson Hyperlegible"', '400 30px "Atkinson Hyperlegible"'].map(f => document.fonts.load(f))); } catch (e) { /* sin fuentes */ } }
const F_TIT = '"Big Shoulders Display","Arial Narrow",Impact,sans-serif', F_TXT = '"Atkinson Hyperlegible",system-ui,sans-serif';
function cargarImagen(src) {
  return new Promise((ok, mal) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = mal; im.src = src; });
}
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
/** Marco común: borde dorado y franja inferior con «¡Vítor! 2026», una línea de texto y la dirección de la app. */
function marcoVitor(x, W, H, linea1, linea2) {
  const FR = 230;
  x.fillStyle = '#141B3A'; x.fillRect(0, H - FR, W, FR);
  x.strokeStyle = '#E8B547'; x.lineWidth = 14; x.strokeRect(7, 7, W - 14, H - 14);
  x.fillStyle = '#E8B547'; x.fillRect(0, H - FR, W, 4);
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  x.fillStyle = '#E8B547'; x.font = '800 108px ' + F_TIT; x.fillText('¡Vítor!', 48, H - 102);
  const ancho = x.measureText('¡Vítor!').width;
  x.fillStyle = '#F6D88A'; x.font = '700 54px ' + F_TIT; x.fillText('2026', 48 + ancho + 16, H - 104);
  x.fillStyle = '#F6F1E4'; x.font = '700 32px ' + F_TXT; x.fillText(linea1, 48, H - 52, W - 96);
  x.fillStyle = '#B9C0DA'; x.font = '400 28px ' + F_TXT; x.fillText(linea2, 48, H - 18 - 2, W - 96);
  x.textAlign = 'right'; x.fillStyle = '#F6D88A'; x.font = '700 30px ' + F_TXT; x.fillText(WEB_CORTA, W - 48, H - 104);
  x.textAlign = 'left';
}
/** Dibuja el recorrido completo, lo hecho en oro, las ermitas y (si se da) el estandarte. */
function dibujarRecorrido(x, cx, cy, cw, ch, sHecho, pos, traza) {
  const P = RUTA.map(p => xy(p.lat, p.lon));
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
  const mx = Math.min(...xs), Mx = Math.max(...xs), my = Math.min(...ys), My = Math.max(...ys);
  const k = Math.min(cw / (Mx - mx), ch / (My - my)) * 0.9;
  const ox = cx + (cw - (Mx - mx) * k) / 2, oy = cy + (ch - (My - my) * k) / 2;
  const pt = (lat, lon) => { const [a, b] = xy(lat, lon); return [ox + (a - mx) * k, oy + (My - b) * k]; };
  const linea = (coords, color, ancho) => {
    if (coords.length < 2) return;
    x.beginPath(); coords.forEach((c, i) => { const [a, b] = pt(c[0], c[1]); if (i) x.lineTo(a, b); else x.moveTo(a, b); });
    x.strokeStyle = color; x.lineWidth = ancho; x.lineJoin = 'round'; x.lineCap = 'round'; x.stroke();
  };
  linea(RUTA.map(p => [p.lat, p.lon]), 'rgba(185,192,218,.35)', 10);
  if (sHecho > 0) linea(tramoHasta(sHecho), '#E8B547', 12);
  if (traza && traza.length > 1) linea(traza, '#E8B547', 12);
  [IGLESIA].concat(ERMITAS).forEach((p, i) => {
    const [a, b] = pt(p.lat, p.lon);
    x.beginPath(); x.arc(a, b, i ? 13 : 16, 0, 7); x.fillStyle = i ? '#2B3970' : '#8EC5FF'; x.fill();
    x.lineWidth = 4; x.strokeStyle = '#F6F1E4'; x.stroke();
    const et = i ? CORTO[i - 1] : 'Iglesia'; x.font = '700 26px ' + F_TXT;
    const tw = x.measureText(et).width, izq = a + 20 + tw > cx + cw;
    x.textAlign = izq ? 'right' : 'left'; const tx = izq ? a - 20 : a + 20;
    x.lineWidth = 7; x.strokeStyle = '#141B3A'; x.lineJoin = 'round'; x.strokeText(et, tx, b - 14);
    x.fillStyle = '#F6F1E4'; x.fillText(et, tx, b - 14); x.textAlign = 'left';
  });
  if (pos) {
    const [a, b] = pt(pos[0], pos[1]);
    x.beginPath(); x.arc(a, b, 34, 0, 7); x.fillStyle = 'rgba(232,181,71,.35)'; x.fill();
    x.beginPath(); x.arc(a, b, 20, 0, 7); x.fillStyle = '#E8B547'; x.fill(); x.lineWidth = 5; x.strokeStyle = '#141B3A'; x.stroke();
    x.fillStyle = '#141B3A'; x.font = '800 26px ' + F_TIT; x.textAlign = 'center'; x.fillText('M', a, b + 9); x.textAlign = 'left';
  }
}
async function compartirLienzo(c, nombre, texto) {
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
  const file = new File([blob], nombre, { type: 'image/jpeg' });
  const datos = { files: [file], title: 'Vítor 2026', text: texto + ' ' + WEB_APP };
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share(datos); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  // Sin «compartir» del sistema (ordenador): se descarga la imagen y se copia el texto
  const a = h('a', { href: URL.createObjectURL(blob), download: nombre }); document.body.append(a); a.click(); a.remove();
  try { await navigator.clipboard.writeText(texto + ' ' + WEB_APP); } catch (e) { /* sin portapapeles */ }
  tostada('Imagen descargada y texto copiado: pégalo en tu red social.');
}
async function compartirFoto(f) {
  tostada('Preparando la imagen…');
  try {
    await fuentesListas();
    const im = await cargarImagen(f.url);
    const W = 1080, H = 1350, FR = 230, [c, x] = lienzo(W, H);
    x.fillStyle = '#141B3A'; x.fillRect(0, 0, W, H);
    const aw = W, ah = H - FR, r = Math.max(aw / im.naturalWidth, ah / im.naturalHeight);
    const iw = im.naturalWidth * r, ih = im.naturalHeight * r;
    x.drawImage(im, (aw - iw) / 2, (ah - ih) / 2, iw, ih);
    marcoVitor(x, W, H, lugarDe(f) + ' · ' + hora(f.creado), 'Horcajo de Santiago' + (f.autor ? ' · Foto de ' + f.autor : ''));
    await compartirLienzo(c, 'vitor-2026-foto.jpg', '¡Vítor! Foto del Vítor 2026 en ' + lugarDe(f) + '.');
  } catch (e) { tostada('No se pudo preparar la imagen para compartir.', true); }
}
async function compartirPosicion() {
  if (!estado) return;
  try {
    await fuentesListas();
    const W = 1080, H = 1350, [c, x] = lienzo(W, H);
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1F2A52'); g.addColorStop(1, '#141B3A');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const titulo = $('#tTitulo').textContent || 'El estandarte', sub = $('#tLinea').textContent || '';
    x.fillStyle = '#F6F1E4'; x.font = '800 74px ' + F_TIT; x.fillText(titulo, 48, 120, W - 96);
    x.fillStyle = '#B9C0DA'; x.font = '400 32px ' + F_TXT; x.fillText(sub, 48, 172, W - 96);
    const pos = estado.s >= 0 || estado.estado === 'puerta' ? posEstandarte(estado) : null;
    dibujarRecorrido(x, 40, 210, W - 80, H - 230 - 230, Math.max(0, estado.s), pos);
    marcoVitor(x, W, H, 'Así va el Vítor a las ' + hora(Date.now()), 'Horcajo de Santiago · síguelo en directo');
    await compartirLienzo(c, 'vitor-2026-estandarte.jpg', '¡Vítor! ' + titulo + '.');
  } catch (e) { tostada('No se pudo preparar la imagen para compartir.', true); }
}

/* ───────────── Peñas: lista, álbum (máx. 100 fotos) y alta con aprobación ───────────── */
// Cada peña aprobada recibe un enlace con su código secreto (…/#pena-ID-CODIGO). Quien lo abre puede administrar su álbum
// desde ese móvil: subir fotos desde cualquier punto de Horcajo (desde la apertura de la app), borrarlas y cambiar el logotipo.
let penasLista = [], penaActual = null;
const PENAS_MAX = 100;
const misPenas = () => guarda.get('penas_codigos', {});
/* Alta de peña: el móvil que la pidió recoge solo su código cuando el moderador la aprueba */
let vigilaPenas = null;
async function recogerSolicitudesPena() {
  const s = guarda.get('penas_solicitadas', {}); const ids = Object.keys(s);
  if (!ids.length) { clearInterval(vigilaPenas); vigilaPenas = null; return; }
  for (const id of ids) {
    const x = s[id];
    if (Date.now() - (x.desde || 0) > 30 * 864e5) { delete s[id]; continue; }
    try {
      const c = await api.recogerCodigoPena(id, x.token);
      if (c) {
        const m = misPenas(); m[id] = String(c).toUpperCase(); guarda.set('penas_codigos', m); guarda.set('pena_nueva', id);
        delete s[id];
        tostada('¡' + x.nombre + ' ya está aprobada! Ya puedes subir fotos a su álbum desde Fotos → Peñas.');
        if (location.hash === '#penas' || location.hash.startsWith('#pena-')) { try { await pintarPenas(location.hash.startsWith('#pena-') ? location.hash.slice(6, 42) : undefined); } catch (e) { /* nada */ } }
      } else {
        const e = await api.estadoSolicitudPena(id);
        if (e === 'rechazada' || e == null) delete s[id];
      }
    } catch (e) { /* sin conexión: se vuelve a intentar */ }
  }
  guarda.set('penas_solicitadas', s);
}
function vigilarSolicitudesPena() {
  if (!Object.keys(guarda.get('penas_solicitadas', {})).length) return;
  recogerSolicitudesPena();
  if (!vigilaPenas) vigilaPenas = setInterval(recogerSolicitudesPena, 120000);
  if (!vigilarSolicitudesPena.visible) { vigilarSolicitudesPena.visible = true; document.addEventListener('visibilitychange', () => { if (!document.hidden) recogerSolicitudesPena(); }); }
}
const misMiembros = () => guarda.get('penas_miembro', {});
function guardarCodigoPena() {
  const m = /^#pena-([0-9a-f-]{36})-([A-Za-z0-9]{6,12})$/.exec(location.hash);
  if (!m) return;
  const cod = m[2].toUpperCase();
  if (cod[0] === 'M' && cod.length === 9) {   // enlace de miembros: solo subir fotos
    const c = misMiembros(); c[m[1]] = cod; guarda.set('penas_miembro', c);
    history.replaceState(null, '', location.pathname + location.search + '#pena-' + m[1]);
    guarda.set('pena_miembro_nueva', m[1]); return;
  }
  const c = misPenas(); c[m[1]] = cod; guarda.set('penas_codigos', c);
  history.replaceState(null, '', location.pathname + location.search + '#pena-' + m[1]);
  guarda.set('pena_nueva', m[1]);
}
const nombrePena = id => { const p = penasLista.find(x => x.id === id); return p ? p.nombre : null; };
function logoPena(p, tam) {
  if (p.logo) return h('img', { class: 'penaLogo', src: p.logo, alt: '', width: tam, height: tam, loading: 'lazy' });
  return h('span', { class: 'penaLogo inicial', 'aria-hidden': 'true', text: (p.nombre.replace(/^peña\s+/i, '')[0] || 'P').toUpperCase(), style: 'width:' + tam + 'px;height:' + tam + 'px;font-size:' + Math.round(tam * .5) + 'px' });
}
// Logotipo a pantalla completa: se cierra tocando en cualquier sitio, con Esc o con el botón atrás del móvil
function ampliarLogo(p) {
  const previo = document.activeElement;
  const cerrar = () => { capa.remove(); document.removeEventListener('keydown', tecla); if (history.state && history.state.logo) history.back(); if (previo && previo.focus) previo.focus(); };
  const tecla = ev => { if (ev.key === 'Escape') cerrar(); };
  const boton = h('button', { type: 'button', class: 'cerrarLogo', 'aria-label': 'Cerrar', text: '✕' });
  const capa = h('div', { class: 'logoGrande', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Logotipo de ' + p.nombre },
    h('img', { src: p.logo, alt: 'Logotipo de ' + p.nombre }), h('p', { text: p.nombre }), boton);
  capa.onclick = cerrar;
  document.addEventListener('keydown', tecla);
  history.pushState({ logo: 1 }, '', location.href);
  window.addEventListener('popstate', () => { if (capa.isConnected) { capa.remove(); document.removeEventListener('keydown', tecla); } }, { once: true });
  document.body.append(capa); boton.focus();
}
async function cargarPenas() { try { penasLista = await api.penas(); } catch (e) { /* sin conexión: se queda la última lista */ } return penasLista; }
async function pintarPenas(id) {
  const lista = $('#listaPenas'), album = $('#albumPena');
  if (id) { lista.hidden = true; $('#penasCab').hidden = true; album.hidden = false; return pintarAlbum(id); }
  lista.hidden = false; $('#penasCab').hidden = false; album.hidden = true; penaActual = null;
  lista.replaceChildren(h('p', { class: 'nota', text: 'Cargando peñas…' }));
  await cargarPenas();
  if (!penasLista.length) return lista.replaceChildren(h('p', { class: 'vacio', text: 'Todavía no hay peñas. ¡Da de alta la tuya y estrena el álbum!' }));
  const orden = penasLista.slice().sort((a, b) => b.megusta - a.megusta || b.fotos - a.fotos || a.nombre.localeCompare(b.nombre));
  lista.replaceChildren(h('h3', { text: 'Las peñas más vítor' }), ...orden.map((p, i) => h('a', { class: 'penaFila', href: '#pena-' + p.id },
    h('span', { class: 'pos' + (i < 3 && p.megusta ? ' p' + (i + 1) : ''), text: (i + 1) + 'º' }), logoPena(p, 56),
    h('span', { class: 'penaTxt' }, h('strong', { text: p.nombre }), h('span', { text: p.fotos + (p.fotos === 1 ? ' foto' : ' fotos') + ' · ' + p.megusta + ' ♥' + (misPenas()[p.id] ? ' · la administras tú' : '') })))));
}
async function pintarAlbum(id) {
  const caja = $('#albumPena'); caja.replaceChildren(h('p', { class: 'nota', text: 'Cargando el álbum…' }));
  if (!penasLista.length) await cargarPenas();
  const p = penasLista.find(x => x.id === id);
  if (!p) return caja.replaceChildren(h('a', { href: '#penas', class: 'volver', text: '← Todas las peñas' }), h('p', { class: 'vacio', text: 'Esta peña no existe o aún no está aprobada.' }));
  penaActual = p;
  let codigo = misPenas()[id] || null, admin = false;
  if (codigo) { try { admin = await api.comprobarPena(id, codigo); } catch (e) { admin = false; }
    if (!admin) { const c = misPenas(); delete c[id]; guarda.set('penas_codigos', c); tostada('El enlace de administración de esta peña ya no es válido. Pide uno nuevo al moderador.', true); codigo = null; } }
  if (admin && guarda.get('pena_nueva') === id) { guarda.quitar('pena_nueva'); tostada('Ya puedes administrar el álbum de ' + p.nombre + ' desde este móvil.'); }
  let miembro = false, codMiembro = !admin ? misMiembros()[id] || null : null;
  if (codMiembro) { try { miembro = await api.comprobarMiembro(id, codMiembro); } catch (e) { miembro = false; }
    if (!miembro) { const c = misMiembros(); delete c[id]; guarda.set('penas_miembro', c); tostada('El enlace de miembros de esta peña ya no es válido. Pide uno nuevo a quien la administra.', true); }
    else if (guarda.get('pena_miembro_nueva') === id) { guarda.quitar('pena_miembro_nueva'); tostada('Ya puedes subir fotos al álbum de ' + p.nombre + ' desde este móvil.'); } }
  let fotosP = [];
  try { fotosP = await api.fotosPena(id); } catch (e) { /* sin conexión */ }
  const logoCab = logoPena(p, 96);
  if (p.logo) { logoCab.classList.add('ampliable'); logoCab.tabIndex = 0; logoCab.setAttribute('role', 'button'); logoCab.setAttribute('aria-label', 'Ampliar el logotipo de ' + p.nombre); logoCab.alt = 'Logotipo de ' + p.nombre;
    logoCab.onclick = () => ampliarLogo(p); logoCab.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ampliarLogo(p); } }; }
  const cab = h('div', { class: 'penaCab' }, logoCab, h('div', {}, h('h2', { text: p.nombre }), h('p', { class: 'nota', text: p.fotos + (p.fotos === 1 ? ' foto' : ' fotos') + ' · ' + p.megusta + ' ♥' })));
  const kids = [h('a', { href: '#penas', class: 'volver', text: '← Todas las peñas' }), cab];
  if (admin) {
    const total = await api.cuantasPena(id).catch(() => fotosP.length);
    kids.push(h('div', { class: 'penaAdmin' },
      h('h3', { text: 'Administrar el álbum' }),
      h('p', { class: 'nota', text: STANDBY ? total + ' fotos en el álbum del Vítor 2026. La subida está cerrada hasta la próxima edición.' : total + ' de ' + PENAS_MAX + ' fotos. Súbelas desde la galería del móvil; si llegas a ' + PENAS_MAX + ', borra alguna para subir más.' }),
      h('div', { class: 'fila' },
        (STANDBY ? null : h('button', { type: 'button', class: 'principal', text: 'Subir fotos al álbum', disabled: total >= PENAS_MAX, onclick: () => { if (!guarda.get('vitor_legal')) return abrir('#hojaLegal'); const i = $('#penaArchivos'); i.value = ''; i.click(); } })),
        h('button', { type: 'button', text: 'Cambiar el logotipo', onclick: () => { const i = $('#penaLogoNuevo'); i.value = ''; i.click(); } })),
      cajaEnlaceMiembros(p, codigo),
      pintarProgresoDiploma(p, fotosP),
      collageDisponible()
        ? h('div', { class: 'fila', style: 'margin-top:10px' },
            h('button', { type: 'button', class: 'principal', text: 'Collage en imagen', disabled: !fotosP.length, onclick: () => hacerCollage(p, fotosP, 'jpg') }),
            h('button', { type: 'button', text: 'Collage en PDF', disabled: !fotosP.length, onclick: () => hacerCollage(p, fotosP, 'pdf') }))
        : h('p', { class: 'nota', style: 'margin-top:10px', text: 'Cuando el estandarte llegue a la sacristía podrás descargar y compartir el collage con todas las fotos de la peña.' })));
  }
  if (miembro) {
    const total = await api.cuantasPena(id).catch(() => fotosP.length);
    kids.push(h('div', { class: 'penaAdmin' },
      h('h3', { text: 'Eres de ' + p.nombre }),
      h('p', { class: 'nota', text: STANDBY ? total + ' fotos en el álbum de la peña del Vítor 2026.' : 'Puedes subir fotos al álbum de la peña desde cualquier punto de Horcajo. ' + total + ' de ' + PENAS_MAX + ' fotos.' }),
      h('div', { class: 'fila' }, (STANDBY ? null : h('button', { type: 'button', class: 'principal', text: 'Subir fotos al álbum', disabled: total >= PENAS_MAX, onclick: () => { if (!guarda.get('vitor_legal')) return abrir('#hojaLegal'); const i = $('#penaArchivos'); i.value = ''; i.click(); } })))));
  }
  // Collage del álbum a la vista de todos (también de quien no tiene el enlace de la peña)
  if (!admin && collageDisponible() && fotosP.length) kids.push(h('div', { class: 'penaAdmin' },
    h('h3', { text: 'Collage de ' + p.nombre }),
    h('p', { class: 'nota', text: 'Descarga el collage con las ' + fotosP.length + (fotosP.length === 1 ? ' foto' : ' fotos') + ' del álbum.' }),
    h('div', { class: 'fila' },
      h('button', { type: 'button', class: 'principal', text: 'Descargar collage en imagen', onclick: () => hacerCollage(p, fotosP, 'jpg') }),
      h('button', { type: 'button', text: 'Collage en PDF', onclick: () => hacerCollage(p, fotosP, 'pdf') }))));
  const rej = h('div', { class: 'rejillaPena' });
  if (!fotosP.length) rej.append(h('p', { class: 'vacio', text: admin ? 'El álbum está vacío. Sube las primeras fotos de la peña.' : 'Esta peña aún no ha subido fotos.' }));
  fotosP.forEach(f => {
    const b = h('div', { class: 'foto' },
      h('button', { type: 'button', class: 'ver', onclick: () => verFoto(f), 'aria-label': 'Ver foto de ' + p.nombre }, h('img', { src: f.mini, alt: '', loading: 'lazy' })), chipMeGusta(f));
    if (admin) b.append(h('button', { type: 'button', class: 'borrarFoto', 'aria-label': 'Borrar esta foto del álbum', text: '×', onclick: async () => {
      if (!confirm('¿Borrar esta foto del álbum de ' + p.nombre + '? No se puede deshacer.')) return;
      try { await api.borrarFotoPena(f.id, id, codigo); tostada('Foto borrada del álbum.'); await cargarPenas(); pintarAlbum(id); } catch (e) { tostada('No se pudo borrar: ' + e.message, true); } } }));
    rej.append(b);
  });
  kids.push(rej);
  caja.replaceChildren(...kids);
}
/* Enlace para los miembros de la peña: solo suben fotos. El administrador lo crea y lo comparte (WhatsApp, etc.) */
function cajaEnlaceMiembros(p, codigo) {
  const web = (C.WEB_PUBLICA || location.origin + location.pathname).replace(/index\.html$/, '');
  const guardados = guarda.get('penas_enlace_miembros', {});
  const caja = h('div', { class: 'enlaceMiembros' });
  const pinta = url => {
    const txt = '¡Vítor! Únete al álbum de ' + p.nombre + ' en la app del Vítor 2026 y sube tus fotos de la noche. Abre este enlace en el móvil: ' + url;
    caja.replaceChildren(h('h3', { text: 'Invitar a los de la peña' }),
      h('p', { class: 'nota', text: url ? 'Pasa este enlace a los miembros de la peña: con él pueden subir fotos al álbum, pero no borrarlas ni cambiar el logotipo.' : 'Crea un enlace para que los miembros de la peña suban también sus fotos al álbum (sin poder borrar ni cambiar el logotipo).' }),
      url ? h('span', { class: 'enlacePena', text: url }) : null,
      h('div', { class: 'fila' },
        url ? h('button', { type: 'button', class: 'principal', text: 'Compartir el enlace', onclick: async () => {
          if (navigator.share) { try { await navigator.share({ title: p.nombre + ' · ¡Vítor! 2026', text: txt }); return; } catch (e) { if (e.name === 'AbortError') return; } }
          location.href = 'https://wa.me/?text=' + encodeURIComponent(txt); } }) : null,
        url ? h('button', { type: 'button', text: 'Copiar', onclick: async () => { try { await navigator.clipboard.writeText(url); tostada('Enlace copiado.'); } catch (e) { tostada('No se pudo copiar: selecciónalo a mano.', true); } } }) : null,
        h('button', { type: 'button', class: url ? '' : 'principal', text: url ? 'Crear uno nuevo' : 'Crear enlace para los miembros', onclick: async () => {
          if (url && !confirm('El enlace anterior dejará de servir para subir fotos. ¿Crear uno nuevo?')) return;
          try { const c = await api.enlaceMiembros(p.id, codigo); const nuevo = web + '#pena-' + p.id + '-' + c; const g = guarda.get('penas_enlace_miembros', {}); g[p.id] = nuevo; guarda.set('penas_enlace_miembros', g); pinta(nuevo); tostada('Enlace para los miembros creado.'); }
          catch (e) { tostada('No se pudo crear: ' + e.message, true); } } })));
  };
  pinta(guardados[p.id] || null);
  return caja;
}
/* ───────────── Mi Vítor: las fotos subidas desde este móvil, con su diploma y su collage (sin registro) ───────────── */
function apuntarMia(id) {
  if (!id) return;
  const l = guarda.get('mis_fotos', []); if (!l.includes(id)) { l.unshift(id); guarda.set('mis_fotos', l.slice(0, 1000)); }
}
async function pintarMiAlbum() {
  const caja = $('#miAlbum'); caja.replaceChildren(h('p', { class: 'nota', text: 'Cargando tu álbum…' }));
  const ids = new Set(guarda.get('mis_fotos', []));
  let todas = []; try { todas = await api.fotos(); } catch (e) { /* sin conexión */ }
  const mias = todas.filter(f => ids.has(f.id)).sort((a, b) => a.creado - b.creado);
  const nombre = miAlias();
  const yo = { nombre: nombre || 'Mi Vítor', logo: null, individual: true };
  const kids = [];
  const nom = h('input', { id: 'aliasMiAlbum', type: 'text', maxlength: '20', autocomplete: 'nickname', placeholder: 'Ej.: Juan Juan', value: nombre, enterkeyhint: 'done' });
  nom.addEventListener('change', () => { const v = nom.value.trim(); guarda.set('alias', v); const a = $('#alias'); if (a) a.value = v; tostada(v ? 'Nombre guardado.' : 'Sin nombre: escribe uno para el diploma.'); pintarMiAlbum(); });
  kids.push(h('div', { class: 'penaCab' }, h('div', { class: 'miAvatar', 'aria-hidden': 'true', text: (nombre || '¡V')[0].toUpperCase() }),
      h('div', {}, h('h2', { text: nombre || 'Mi Vítor' }), h('p', { class: 'nota', text: mias.length + (mias.length === 1 ? ' foto' : ' fotos') + ' · ' + mias.reduce((a, f) => a + (f.megusta || 0), 0) + ' ♥' }))),
    STANDBY ? null : h('label', { class: 'alias', for: 'aliasMiAlbum' }, 'Tu nombre para el diploma', nom),
    STANDBY ? null : h('p', { class: 'nota avisoMovil', text: 'Sin registro: para crear tu álbum, la app registra este móvil con un identificador anónimo (no pide teléfono ni correo). Tu álbum queda guardado en este móvil: si cambias de móvil o borras los datos del navegador no se puede recuperar, aunque tus fotos seguirán en el mapa.' }));
  const caj = h('div', { class: 'penaAdmin' }, h('h3', { text: 'Tu recorrido' }),
    h('p', { class: 'nota', text: STANDBY ? 'Las fotos que subiste desde este móvil durante el Vítor 2026, sueltas o en el álbum de tu peña.' : 'Haz fotos desde la app durante la procesión: las que subas desde este móvil, sueltas o en el álbum de tu peña, se juntan aquí.' }),
    STANDBY ? null : h('div', { class: 'fila' }, h('a', { class: 'boton principal', href: '#fotos', text: 'Hacer una foto' })),
    pintarProgresoDiploma(yo, mias),
    collageDisponible()
      ? h('div', { class: 'fila', style: 'margin-top:10px' },
          h('button', { type: 'button', class: 'principal', text: 'Mi collage en imagen', disabled: !mias.length, onclick: () => hacerCollage(yo, mias, 'jpg') }),
          h('button', { type: 'button', text: 'Mi collage en PDF', disabled: !mias.length, onclick: () => hacerCollage(yo, mias, 'pdf') }))
      : h('p', { class: 'nota', style: 'margin-top:10px', text: 'Cuando el estandarte llegue a la sacristía podrás descargar y compartir el collage con todas tus fotos.' }));
  kids.push(caj);
  const rej = h('div', { class: 'rejillaPena' });
  if (!mias.length) rej.append(h('p', { class: 'vacio', text: STANDBY ? 'Desde este móvil no se subieron fotos en el Vítor 2026.' : 'Aún no has subido fotos desde este móvil.' }));
  mias.slice().reverse().forEach(f => rej.append(h('div', { class: 'foto' }, h('button', { type: 'button', class: 'ver', onclick: () => verFoto(f), 'aria-label': 'Ver tu foto' }, h('img', { src: f.mini, alt: '', loading: 'lazy' })), chipMeGusta(f))));
  kids.push(rej);
  caja.replaceChildren(...kids);
}
/* ───────────── Collage de la peña (solo para la peña, al terminar la procesión) ───────────── */
function collageDisponible() {
  const e = estado && estado.estado;
  return DEMO || C.PRUEBAS || e === 'llegada' || e === 'terminado' || hitosMod.some?.(x => x.clave === 'sacristia') || Date.now() > Date.parse(C.FIESTA_FIN || '2100-01-01');
}
const cargaImg = src => new Promise((ok, ko) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = ko; i.src = src; });
function cubre(x, img, dx, dy, dw, dh, r) {
  const s = Math.max(dw / img.width, dh / img.height), sw = dw / s, sh = dh / s;
  x.save(); x.beginPath(); x.roundRect(dx, dy, dw, dh, r); x.clip();
  x.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, dx, dy, dw, dh); x.restore();
}
async function hacerCollage(p, fotosP, formato) {
  try {
    tostada('Preparando el collage…');
    const lista = fotosP.slice().sort((a, b) => (b.megusta || 0) - (a.megusta || 0)).slice(0, PENAS_MAX);
    const n = lista.length, W = 2160, PAD = 70, GAP = 14;
    const cols = n <= 4 ? 2 : n <= 12 ? 3 : n <= 30 ? 4 : n <= 60 ? 6 : 8;
    const grandes = n >= 7 ? Math.min(2, Math.floor(cols / 2)) : 0;            // las más votadas ocupan 2×2
    const celda = (W - 2 * PAD - (cols - 1) * GAP) / cols;
    const ocup = [], pos = [];
    const libre = (r, c, t) => { for (let i = 0; i < t; i++) for (let j = 0; j < t; j++) if (c + j >= cols || (ocup[r + i] || [])[c + j]) return false; return true; };
    const marca = (r, c, t) => { for (let i = 0; i < t; i++) { ocup[r + i] = ocup[r + i] || []; for (let j = 0; j < t; j++) ocup[r + i][c + j] = 1; } };
    lista.forEach((f, k) => {
      const t = k < grandes ? 2 : 1;
      for (let r = 0; ; r++) { let hecho = false; for (let c = 0; c < cols; c++) if (libre(r, c, t)) { marca(r, c, t); pos.push({ f, r, c, t }); hecho = true; break; } if (hecho) break; }
    });
    const filas = ocup.length, CAB = 560, PIE = 170;
    const H = Math.round(CAB + filas * celda + (filas - 1) * GAP + PIE);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    x.fillStyle = '#141B3A'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#E8B547'; x.lineWidth = 6; x.strokeRect(24, 24, W - 48, H - 48);
    // Cabecera: logotipo, nombre, fiesta y totales
    const L0 = 300, lx = PAD + 20, ly = 110;
    x.save(); x.beginPath(); x.arc(lx + L0 / 2, ly + L0 / 2, L0 / 2, 0, 7); x.fillStyle = '#F6F1E4'; x.fill(); x.clip();
    try { if (p.logo) { const lg = await cargaImg(p.logo); cubre(x, lg, lx, ly, L0, L0, 0); } else throw 0; }
    catch (e) { x.fillStyle = '#1F2A52'; x.fillRect(lx, ly, L0, L0); x.fillStyle = '#E8B547'; x.font = '800 170px "Big Shoulders Display", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText((p.nombre.replace(/^peña\s+/i, '')[0] || 'P').toUpperCase(), lx + L0 / 2, ly + L0 / 2 + 8); }
    x.restore();
    x.lineWidth = 8; x.strokeStyle = '#E8B547'; x.beginPath(); x.arc(lx + L0 / 2, ly + L0 / 2, L0 / 2, 0, 7); x.stroke();
    const tx = lx + L0 + 70, ancho = W - tx - PAD;
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#E8B547';
    let tam = 150; x.font = '800 ' + tam + 'px "Big Shoulders Display", Impact, sans-serif';
    while (x.measureText(p.nombre).width > ancho && tam > 70) { tam -= 6; x.font = '800 ' + tam + 'px "Big Shoulders Display", Impact, sans-serif'; }
    x.fillText(p.nombre, tx, ly + 150);
    x.fillStyle = '#F6F1E4'; x.font = '700 58px "Atkinson Hyperlegible", sans-serif'; x.fillText('¡Vítor! 2026 · Horcajo de Santiago', tx, ly + 235);
    const mg = lista.reduce((a, f) => a + (f.megusta || 0), 0);
    x.fillStyle = '#B9C0DA'; x.font = '400 48px "Atkinson Hyperlegible", sans-serif'; x.fillText(n + (n === 1 ? ' foto' : ' fotos') + ' · ' + mg + ' ♥', tx, ly + 305);
    // Mosaico
    let hechas = 0;
    await Promise.all(pos.map(async q => {
      const dx = PAD + q.c * (celda + GAP), dy = CAB + q.r * (celda + GAP), lado = q.t * celda + (q.t - 1) * GAP;
      x.fillStyle = '#1F2A52'; x.beginPath(); x.roundRect(dx, dy, lado, lado, 18); x.fill();
      try { const im = await cargaImg(q.t > 1 ? q.f.url : q.f.mini || q.f.url); cubre(x, im, dx, dy, lado, lado, 18); } catch (e) { /* si una foto falla, queda el hueco */ }
      if (q.t > 1 && q.f.megusta) { x.fillStyle = 'rgba(20,27,58,.78)'; x.beginPath(); x.roundRect(dx + 18, dy + lado - 84, 170, 64, 32); x.fill(); x.fillStyle = '#F6F1E4'; x.font = '700 40px "Atkinson Hyperlegible", sans-serif'; x.fillText('♥ ' + q.f.megusta, dx + 42, dy + lado - 38); }
      if (++hechas % 10 === 0) tostada('Preparando el collage… ' + hechas + ' de ' + n);
    }));
    // Pie
    x.fillStyle = '#E8B547'; x.textAlign = 'center'; x.font = '800 64px "Big Shoulders Display", Impact, sans-serif'; x.fillText('nochedelvitor.es', W / 2, H - 70);
    const jpg = await new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('No se pudo crear la imagen')), 'image/jpeg', 0.88));
    const base = 'vitor-2026-' + p.nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const archivo = formato === 'pdf'
      ? new File([await pdfDeJpeg(jpg, W, H)], base + '.pdf', { type: 'application/pdf' })
      : new File([jpg], base + '.jpg', { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo], title: p.nombre + ' · ¡Vítor! 2026' }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = h('a', { href: URL.createObjectURL(archivo), download: archivo.name }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    tostada('Collage descargado.');
  } catch (e) { tostada('No se pudo crear el collage: ' + (e.message || 'inténtalo de nuevo'), true); }
}
/* ───────────── Diploma de la peña: una foto suya en cada ermita durante la fiesta ───────────── */
const ERMITAS_D = D.puntos.filter(p => p.e);
const nombreCorto = n => n.replace(/^Ermita (del?|de la|de los)\s+/i, '').replace(/ y cuevas del Santo$/, '').replace(/^Nuestra Señora del?\s*/i, 'Virgen del ');
function recorridoPena(fotosP) {
  // Cuenta una foto por ermita si se subió junto a ella (≤ DIPLOMA_RADIO_M) y a ± DIPLOMA_MARGEN_MIN de la llegada
  // confirmada del estandarte a esa ermita (hitos «ermita1»…«ermita5», por avisos o desde la moderación)
  const R = C.DIPLOMA_RADIO_M || 80, M = (C.DIPLOMA_MARGEN_MIN || 15) * MS;
  const llegadas = {}; (hitosMod || []).forEach(x => { llegadas[x.clave] = x.creado; });
  return ERMITAS_D.map((e, i) => {
    const t = llegadas['ermita' + (i + 1)] ?? null;
    const cerca = fotosP.filter(f => dist(f.lat, f.lon, e.lat, e.lon) <= R && (DEMO || (t != null && Math.abs(f.creado - t) <= M)));
    return { e, t, foto: cerca.sort((a, b) => (b.megusta || 0) - (a.megusta || 0))[0] || null };
  });
}
function pintarProgresoDiploma(p, fotosP) {
  const rec = recorridoPena(fotosP), hechas = rec.filter(r => r.foto).length, todo = hechas === rec.length;
  const fila = h('div', { class: 'diplomaFila' }, ...rec.map(r => h('span', { class: 'diplomaPaso' + (r.foto ? ' hecho' : ''), title: r.e.n + (r.foto ? ': con foto' : r.t == null ? ': el estandarte aún no ha llegado' : ': sin foto válida') },
    r.foto ? h('img', { src: r.foto.mini || r.foto.url, alt: '' }) : miniatura(r.e, 40), h('i', { 'aria-hidden': 'true', text: r.foto ? '✓' : '' }))));
  const caja = h('div', { class: 'diplomaCaja' },
    h('p', { class: 'nota', style: 'margin:0 0 6px', text: 'Diploma del recorrido: ' + hechas + ' de ' + rec.length + ' ermitas con ' + (p.individual ? 'foto tuya.' : 'foto de la peña.') }), fila);
  if (!todo) caja.append(h('p', { class: 'nota', style: 'margin:6px 0 0', text: (p.individual ? 'Para el diploma, haz desde la app una foto' : 'Para el diploma, sube al álbum una foto')+' junto a cada ermita como mucho ' + (C.DIPLOMA_MARGEN_MIN || 15) + ' minutos antes o después de que llegue el estandarte. Las que no cumplan eso no cuentan.' }));
  else if (!collageDisponible()) caja.append(h('p', { class: 'nota', style: 'margin:6px 0 0', text: (p.individual ? '¡Recorrido completo! Podrás descargar el diploma' : '¡Recorrido completo! Podréis descargar el diploma')+' cuando el estandarte llegue a la sacristía.' }));
  else caja.append(h('div', { class: 'fila', style: 'margin-top:8px' },
    h('button', { type: 'button', class: 'principal', text: 'Diploma en imagen', onclick: () => hacerDiploma(p, rec, 'jpg') }),
    h('button', { type: 'button', text: 'Diploma en PDF', onclick: () => hacerDiploma(p, rec, 'pdf') })));
  return caja;
}
async function compartirArchivo(blob, nombre, tipo, titulo) {
  const archivo = new File([blob], nombre, { type: tipo });
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: titulo }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = h('a', { href: URL.createObjectURL(archivo), download: nombre }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  tostada('Descargado: ' + nombre);
}
async function hacerDiploma(p, rec, formato) {
  if (p.individual && !miAlias()) return tostada('Escribe tu nombre arriba: es el que saldrá en el diploma.', true);
  try {
    tostada('Preparando el diploma…');
    const W = 2480, H = 1754, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), TIT = '"Big Shoulders Display", Impact, sans-serif', TXT = '"Atkinson Hyperlegible", sans-serif';
    x.fillStyle = '#F6F1E4'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#141B3A'; x.lineWidth = 26; x.strokeRect(40, 40, W - 80, H - 80);
    x.strokeStyle = '#E8B547'; x.lineWidth = 8; x.strokeRect(84, 84, W - 168, H - 168);
    x.lineWidth = 3; x.strokeRect(104, 104, W - 208, H - 208);
    x.textAlign = 'center';
    x.fillStyle = '#B7862B'; x.font = '700 54px ' + TXT; x.fillText('NOCHE DE EL VÍTOR · 2026', W / 2, 250);
    x.fillStyle = '#141B3A'; x.font = '800 190px ' + TIT; x.fillText('Diploma del recorrido', W / 2, 430);
    x.fillStyle = '#3C4C8C'; x.font = '400 56px ' + TXT; x.fillText(p.individual ? 'Se concede a' : 'Se concede a la peña', W / 2, 540);
    // logotipo y nombre
    const L0 = 170, ly = 590;
    let tam = 150; x.font = '800 ' + tam + 'px ' + TIT;
    while (x.measureText(p.nombre).width > W - 700 && tam > 80) { tam -= 6; x.font = '800 ' + tam + 'px ' + TIT; }
    const anchoN = x.measureText(p.nombre).width, bloque = L0 + 40 + anchoN, lx = (W - bloque) / 2;
    x.save(); x.beginPath(); x.arc(lx + L0 / 2, ly + L0 / 2, L0 / 2, 0, 7); x.fillStyle = '#141B3A'; x.fill(); x.clip();
    try { if (!p.logo) throw 0; cubre(x, await cargaImg(p.logo), lx, ly, L0, L0, 0); }
    catch (e) { x.fillStyle = '#E8B547'; x.font = '800 100px ' + TIT; x.textBaseline = 'middle'; x.fillText((p.nombre.replace(/^peña\s+/i, '')[0] || 'P').toUpperCase(), lx + L0 / 2, ly + L0 / 2 + 6); x.textBaseline = 'alphabetic'; }
    x.restore(); x.strokeStyle = '#E8B547'; x.lineWidth = 6; x.beginPath(); x.arc(lx + L0 / 2, ly + L0 / 2, L0 / 2, 0, 7); x.stroke();
    x.textAlign = 'left'; x.fillStyle = '#B7862B'; x.font = '800 ' + tam + 'px ' + TIT; x.fillText(p.nombre, lx + L0 + 40, ly + L0 / 2 + tam * 0.36);
    x.textAlign = 'center'; x.fillStyle = '#141B3A'; x.font = '400 54px ' + TXT;
    x.fillText('por acompañar al estandarte de la Inmaculada en su recorrido por las cinco ermitas', W / 2, 880);
    x.fillText(p.individual ? 'de Horcajo de Santiago, dejando constancia con sus fotos en cada una de ellas.' : 'de Horcajo de Santiago, dejando constancia con sus fotos en cada una de ellas.', W / 2, 950);
    // cinco ermitas con la foto de la peña
    const n = rec.length, D0 = 300, hueco = (W - 2 * 220 - n * D0) / (n - 1), fy = 1030;
    const imgs = await Promise.all(rec.map(r => cargaImg(r.foto.url || r.foto.mini).catch(() => null)));   // primero se cargan, luego se dibuja en orden
    rec.forEach((r, i) => {
      const cx = 220 + i * (D0 + hueco) + D0 / 2, cy = fy + D0 / 2;
      x.save(); x.beginPath(); x.arc(cx, cy, D0 / 2, 0, 7); x.fillStyle = '#1F2A52'; x.fill(); x.clip();
      if (imgs[i]) cubre(x, imgs[i], cx - D0 / 2, cy - D0 / 2, D0, D0, 0);
      x.restore(); x.strokeStyle = '#E8B547'; x.lineWidth = 10; x.beginPath(); x.arc(cx, cy, D0 / 2, 0, 7); x.stroke();
      x.fillStyle = '#141B3A'; x.font = '700 40px ' + TXT; x.fillText(nombreCorto(r.e.n), cx, fy + D0 + 64);
      x.fillStyle = '#5A6390'; x.font = '400 32px ' + TXT; x.fillText(hora(r.foto.creado), cx, fy + D0 + 108);
    });
    // pie: lugar y fecha, sello
    x.fillStyle = '#141B3A'; x.font = '400 46px ' + TXT; x.fillText('Horcajo de Santiago, 8 de diciembre de 2026', W / 2, 1600);
    const sx = W - 300, sy = 1560;
    x.fillStyle = '#E8B547'; x.beginPath(); x.arc(sx, sy, 105, 0, 7); x.fill();
    x.strokeStyle = '#B7862B'; x.lineWidth = 5; x.beginPath(); x.arc(sx, sy, 90, 0, 7); x.stroke();
    x.fillStyle = '#141B3A'; x.font = '800 56px ' + TIT; x.fillText('¡VÍTOR!', sx, sy + 6); x.font = '700 28px ' + TXT; x.fillText('2026', sx, sy + 46);
    x.fillStyle = '#B7862B'; x.font = '800 44px ' + TIT; x.textAlign = 'left'; x.fillText('nochedelvitor.es', 200, 1640);
    const jpg = await new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('No se pudo crear la imagen')), 'image/jpeg', 0.9));
    const base = 'diploma-vitor-2026-' + p.nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (formato === 'pdf') await compartirArchivo(await pdfDeJpeg(jpg, W, H, true), base + '.pdf', 'application/pdf', 'Diploma de ' + p.nombre);
    else await compartirArchivo(jpg, base + '.jpg', 'image/jpeg', 'Diploma de ' + p.nombre);
  } catch (e) { tostada('No se pudo crear el diploma: ' + (e.message || 'inténtalo de nuevo'), true); }
}
// PDF de una sola página con la imagen JPEG a toda página (ancho A4)
async function pdfDeJpeg(jpg, W, H, apaisado) {
  const img = new Uint8Array(await jpg.arrayBuffer()), pw = apaisado ? 841.89 : 595.28, ph = +(pw * H / W).toFixed(2);
  const enc = new TextEncoder(), partes = [], offs = [];
  let largo = 0; const add = b => { const u = typeof b === 'string' ? enc.encode(b) : b; partes.push(u); largo += u.length; };
  const obj = (n, cuerpo) => { offs[n] = largo; add(n + ' 0 obj\n'); cuerpo(); add('\nendobj\n'); };
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const cont = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
  obj(3, () => add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>'));
  obj(4, () => { add('<< /Type /XObject /Subtype /Image /Width ' + W + ' /Height ' + H + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + img.length + ' >>\nstream\n'); add(img); add('\nendstream'); });
  obj(5, () => add('<< /Length ' + cont.length + ' >>\nstream\n' + cont + '\nendstream'));
  const xref = largo;
  add('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(k => String(offs[k]).padStart(10, '0') + ' 00000 n \n').join(''));
  add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
  return new Blob(partes, { type: 'application/pdf' });
}
async function prepararImagen(archivo, lado, calidad) {
  const img = new Image(); img.src = URL.createObjectURL(archivo); await img.decode();
  const r = await reducirAjustado(img, lado, calidad); URL.revokeObjectURL(img.src); return { r, img };
}
async function fotosPenaElegidas(ev) {
  const archivos = [...ev.target.files].slice(0, 20); if (!archivos.length || !penaActual) return;
  const id = penaActual.id, codigo = misPenas()[id] || misMiembros()[id];
  // Las fotos del álbum vienen de la galería y no se pide la ubicación: se clavan en el mapa donde se HICIERON,
  // leyendo el GPS que la cámara guarda dentro de la foto. Si no lo tiene o queda fuera de Horcajo, van solo al álbum.
  let bien = 0, revision = 0, enMapa = 0;
  for (let i = 0; i < archivos.length; i++) {
    try {
      tostada('Preparando foto ' + (i + 1) + ' de ' + archivos.length + '…');
      const { r: grande, img } = await prepararImagen(archivos[i], C.FOTO_LADO_MAX, C.FOTO_CALIDAD);
      const mini = await reducir(img, C.MINIATURA_LADO, 0.6);
      const ok = await pasaFiltro(mini.lienzo);
      const g = await gpsDeFoto(archivos[i]).catch(() => null);
      const p = g && g.lat > 39.830 && g.lat < 39.856 && g.lon > -3.012 && g.lon < -2.985 ? g : SIN_LUGAR;
      if (p !== SIN_LUGAR) enMapa++;
      apuntarMia(await api.subirFotoPena({ pena: id, codigo, blob: grande.blob, mini: mini.blob, lat: p.lat, lon: p.lon, estado: ok ? 'publicada' : 'pendiente', autor: miAlias() || null }));
      bien++; if (!ok) revision++;
    } catch (e) { tostada('Foto ' + (i + 1) + ': ' + (e.message || 'no se pudo subir'), true); if (/100 fotos|ya tiene/.test(e.message || '')) break; }
  }
  if (bien) tostada(bien + (bien === 1 ? ' foto subida' : ' fotos subidas') + (revision ? ' (' + revision + ' pendiente' + (revision === 1 ? '' : 's') + ' de revisión)' : '') + '. ' + (enMapa === bien ? 'Ya están en el mapa, donde se hicieron.' : enMapa ? enMapa + ' en el mapa, donde se hicieron; el resto, solo en el álbum.' : 'Están en el álbum (no traían ubicación de Horcajo para el mapa).'));
  await cargarPenas(); pintarAlbum(id); refrescar();
}
async function logoElegido(ev, destino) {
  const archivo = ev.target.files[0]; if (!archivo) return;
  try {
    const { r } = await prepararImagen(archivo, 512, 0.85);
    tostada('Revisando la imagen…');
    const ok = await pasaFiltro(r.lienzo);
    if (destino === 'alta') { logoAlta = { blob: r.blob, ok, lienzo: r.lienzo }; $('#altaLogoVista').src = URL.createObjectURL(r.blob); $('#altaLogoVista').hidden = false; tostada(ok ? 'Logotipo listo.' : 'El logotipo lo revisará el moderador.'); return; }
    await api.cambiarLogo(penaActual.id, misPenas()[penaActual.id], r.blob, ok);
    tostada(ok ? 'Logotipo cambiado.' : 'Logotipo recibido: lo publicará el moderador tras revisarlo.');
    await cargarPenas(); pintarAlbum(penaActual.id);
  } catch (e) { tostada('No se pudo usar esa imagen: ' + (e.message || ''), true); }
}
let logoAlta = null;
function abrirAltaPena() { logoAlta = null; $('#altaForm').reset(); $('#altaLogoVista').hidden = true; $('#altaMsg').textContent = ''; abrir('#hojaAltaPena'); cargarFiltro().catch(() => {}); }
async function enviarAltaPena(ev) {
  ev.preventDefault();
  const nombre = $('#altaNombre').value.replace(/\s+/g, ' ').trim(), contacto = $('#altaContacto').value.trim(), msg = $('#altaMsg');
  if (nombre.length < 2 || !/^[A-Za-zÀ-ÿñÑªº0-9 ._'&-]+$/.test(nombre)) { msg.textContent = 'Escribe el nombre de la peña (letras, números y . _ - \' &).'; return; }
  const n = nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (MALSONANTES.some(m => n.includes(m.normalize('NFD').replace(/[̀-ͯ]/g, '')))) { msg.textContent = 'Elige otro nombre, por favor.'; return; }
  if (contacto.length < 5) { msg.textContent = 'Deja un teléfono o correo para enviarte el enlace de la peña.'; return; }
  const b = $('#altaEnviar'); b.disabled = true; msg.textContent = 'Enviando…';
  try {
    const token = (uuid() + uuid()).replace(/-/g, '');
    if (logoAlta && !(logoAlta.blob && logoAlta.blob.size) && logoAlta.lienzo) logoAlta.blob = await new Promise(ok => logoAlta.lienzo.toBlob(ok, 'image/jpeg', 0.85));
    const datos = { nombre, contacto, logo: logoAlta ? logoAlta.blob : null, token };
    const id = await api.solicitarPena(datos);
    if (id) { const s = guarda.get('penas_solicitadas', {}); s[id] = { token, nombre, desde: Date.now() }; guarda.set('penas_solicitadas', s); }
    cerrarHojas(); tostada(datos.sinLogo ? 'Solicitud enviada sin el logotipo (no se pudo subir). Cuando el moderador la apruebe, ponlo desde el álbum con «Cambiar el logotipo».' : 'Solicitud enviada. Cuando el moderador la apruebe, podrás administrar el álbum desde este móvil: se activa sola.', !!datos.sinLogo);
    vigilarSolicitudesPena();
  } catch (e) { msg.textContent = /Ya existe/.test(e.message) ? 'Ya hay una peña con ese nombre.' : /Demasiadas/.test(e.message) ? 'Has enviado varias solicitudes hoy. Prueba mañana.' : 'No se pudo enviar: ' + e.message; }
  b.disabled = false;
}

/* ───────────── Resumen de la edición y archivo de ediciones ───────────── */
// Se genera solo con los avisos, las fotos y los hitos del servidor. El moderador lo guarda en el almacén «archivo»
// (archivo/AAAA.json); en años siguientes se consulta desde ahí o desde la copia incluida en la app (carpeta archivo/).
const fechaHora = t => t ? new Date(t).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const duracionTxt = ms => { if (ms == null || ms < 0) return '—'; const m = Math.round(ms / MS); return (m >= 60 ? Math.floor(m / 60) + ' h ' : '') + (m % 60) + ' min'; };
const ARCHIVO_ACTUAL = C.ARCHIVO_CLAVE || String(C.EDICION);   // en el ensayo se guarda aparte, para no pisar el de la fiesta
async function leerArchivo(y) {
  const urls = [], nombre = Number(y) === C.EDICION ? ARCHIVO_ACTUAL : String(y);
  if (!LOCAL) urls.push(C.SUPABASE_URL + '/storage/v1/object/public/archivo/' + nombre + '.json?v=' + Math.floor(Date.now() / 3e5));
  urls.push('archivo/' + nombre + '.json');
  for (const u of urls) { try { const r = await fetch(u, { cache: 'no-store' }); if (r.ok) return await r.json(); } catch (e) { /* siguiente */ } }
  return null;
}
function calcularResumen(d) {
  const e = analizar(d.avisos, Date.now(), d.hitos);
  const H = {}; (d.hitos || []).forEach(x => { H[x.clave] = x.creado; });
  const puerta = H.puerta ?? e.puertaT, salida = H.salida ?? e.salidaT, iglesia = H.iglesia ?? e.llegadaT, sacristia = H.sacristia ?? e.sacristiaT;
  const ermitas = ERMITAS.map((p, i) => {
    let llega = H['ermita' + (i + 1)] ?? null, sale = null;
    for (const [t, sm] of e.traza) {
      if (llega == null && sm >= FIN_TRAMO[i] - 60) llega = t;
      if (llega != null && t > llega && sm >= FIN_TRAMO[i] + 150) { sale = t; break; }
    }
    if (llega != null && sale == null && iglesia) sale = null;
    return { n: p.n, corto: CORTO[i], llega, sale, min: llega != null && sale != null ? Math.round((sale - llega) / MS) : null };
  });
  const fotos = d.fotos || [];
  const mejores = fotos.slice().sort((a, b) => (b.megusta || 0) - (a.megusta || 0) || b.creado - a.creado).slice(0, 8)
    .map(f => ({ url: f.url, autor: f.autor || null, creado: f.creado, lugar: lugarDe(f), megusta: f.megusta || 0 }));
  const porAutor = new Map();
  fotos.forEach(f => { if (!f.autor) return; const a = porAutor.get(f.autor) || { autor: f.autor, fotos: 0, megusta: 0 }; a.fotos++; a.megusta += f.megusta || 0; porAutor.set(f.autor, a); });
  const fotografos = [...porAutor.values()].sort((a, b) => b.megusta - a.megusta || b.fotos - a.fotos).slice(0, 5);
  return {
    edicion: C.EDICION, nombre: C.NOMBRE_APP, generado: Date.now(),
    puerta, salida, iglesia, sacristia, duracion: salida && (sacristia || iglesia) ? (sacristia || iglesia) - salida : null,
    ermitas, sFinal: iglesia || sacristia ? TOTAL : Math.max(0, e.s),
    avisos: d.avisos.length, moviles: new Set(d.avisos.map(a => a.dev)).size, fotos: fotos.length, mejores, fotografos
  };
}
let resumenActual = null;
async function pintarResumen(anyo) {
  const y = Number(anyo) || C.EDICION, caja = $('#resumen');
  caja.replaceChildren(h('p', { class: 'nota', text: 'Preparando el resumen…' }));
  let R = await leerArchivo(y);
  if (!R && y === C.EDICION) {
    if (!(llegado() || DEMO || C.PRUEBAS || Date.now() > T_FIN)) {
      caja.replaceChildren(h('h2', { text: 'Resumen del ' + C.NOMBRE_APP }), h('p', { class: 'nota', text: 'El resumen se prepara solo cuando el estandarte llegue a la sacristía. Vuelve después de la procesión.' }));
      return;
    }
    try { R = calcularResumen(await api.todo()); } catch (e) { caja.replaceChildren(h('p', { class: 'nota mal', text: 'No se pudo preparar el resumen. Comprueba la conexión.' })); return; }
  }
  if (!R) { caja.replaceChildren(h('h2', { text: 'Vítor ' + y }), h('p', { class: 'nota', text: 'No hay resumen guardado de esta edición.' })); return; }
  resumenActual = R;
  const dato = (t, v) => h('div', { class: 'resDato' }, h('span', { text: t }), h('b', { text: v }));
  const lienzoMapa = h('canvas', { class: 'resMapa', width: 1080, height: 900, role: 'img', 'aria-label': 'Recorrido del estandarte' });
  const kids = [
    h('h2', { text: 'Resumen del ' + (R.nombre || 'Vítor ' + R.edicion) }),
    y !== C.EDICION ? h('p', { class: 'nota', text: 'Edición ' + R.edicion + ' · archivo' }) : null,
    h('div', { class: 'resDatos' },
      dato('Entregado al caballero', fechaHora(R.salida)), dato('Llega a la iglesia', fechaHora(R.iglesia)),
      dato('En la sacristía', fechaHora(R.sacristia)), dato('Duración de la procesión', duracionTxt(R.duracion))),
    h('h3', { text: 'Las ermitas' }),
    h('ol', { class: 'resErmitas' }, ...R.ermitas.map(x => h('li', {},
      h('b', { text: x.n }), h('span', { text: x.llega ? 'Llega ' + fechaHora(x.llega) + (x.min != null ? ' · allí unos ' + x.min + ' min' : '') : 'Sin datos' })))),
    h('h3', { text: 'El recorrido' }), lienzoMapa,
    h('p', { class: 'nota', text: R.avisos + ' avisos de ' + R.moviles + ' móviles · ' + R.fotos + ' fotos' }),
    R.mejores && R.mejores.length ? h('h3', { text: 'Las mejores fotos' }) : null,
    R.mejores && R.mejores.length ? h('div', { class: 'resFotos' }, ...R.mejores.map(f => h('button', { type: 'button', class: 'resFoto', onclick: () => visor(f.url, 'Foto en ' + f.lugar), 'aria-label': 'Ver foto en ' + f.lugar },
      h('img', { src: f.url, alt: '', loading: 'lazy' }), h('span', { text: '♥ ' + f.megusta + ' · ' + (f.autor || 'Anónimo') })))) : null,
    R.fotografos && R.fotografos.length ? h('h3', { text: 'Fotógrafos del Vítor' }) : null,
    R.fotografos && R.fotografos.length ? h('ol', { class: 'resFotografos' }, ...R.fotografos.map(a => h('li', {}, h('b', { text: a.autor }), h('span', { text: a.fotos + (a.fotos === 1 ? ' foto' : ' fotos') + ' · ♥ ' + a.megusta })))) : null,
    h('button', { type: 'button', class: 'principal compartir', text: 'Compartir el resumen', onclick: () => compartirResumen(R) })
  ];
  caja.replaceChildren(...kids.filter(Boolean));
  await fuentesListas();
  const x = lienzoMapa.getContext('2d'); x.fillStyle = '#1F2A52'; x.fillRect(0, 0, 1080, 900);
  dibujarRecorrido(x, 20, 20, 1040, 860, R.sFinal, null);
}
async function compartirResumen(R) {
  try {
    await fuentesListas();
    const W = 1080, H = 1350, [c, x] = lienzo(W, H);
    x.fillStyle = '#141B3A'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#F6F1E4'; x.font = '800 72px ' + F_TIT; x.fillText('Así fue el Vítor ' + R.edicion, 48, 110);
    const fila = (t, v, yy) => { x.fillStyle = '#B9C0DA'; x.font = '400 30px ' + F_TXT; x.fillText(t, 48, yy); x.fillStyle = '#F6D88A'; x.font = '700 40px ' + F_TIT; x.fillText(v, 48, yy + 44); };
    fila('Entregado al caballero', fechaHora(R.salida), 175); fila(R.sacristia ? 'En la sacristía' : 'Llega a la iglesia', fechaHora(R.sacristia || R.iglesia), 275);
    fila('Duración', duracionTxt(R.duracion), 375);
    x.fillStyle = '#B9C0DA'; x.font = '400 30px ' + F_TXT; x.fillText(R.avisos + ' avisos · ' + R.moviles + ' móviles · ' + R.fotos + ' fotos', 48, 490);
    dibujarRecorrido(x, 40, 510, W - 80, H - 510 - 240, R.sFinal, null);
    marcoVitor(x, W, H, 'Resumen de la procesión del estandarte', 'Horcajo de Santiago · 7 y 8 de diciembre');
    await compartirLienzo(c, 'vitor-' + R.edicion + '-resumen.jpg', '¡Vítor! Así fue el Vítor ' + R.edicion + '.');
  } catch (e) { tostada('No se pudo preparar la imagen.', true); }
}

/* ───────────── Modo ahorro de batería ───────────── */
// Automático si la batería baja del 20 % y no está cargando (solo donde el navegador lo dice: Android/Chrome);
// a mano con el botón de la pila en el mapa, en cualquier móvil.
let bateria = null;
function aplicarAhorro(on, aviso) {
  const antes = ahorro; ahorro = !!on;
  document.documentElement.classList.toggle('ahorro', ahorro);
  const b = $('#btnAhorro'); if (b) { b.classList.toggle('activo', ahorro); b.setAttribute('aria-pressed', ahorro ? 'true' : 'false'); }
  if (ahorro) campanas.silencio();
  if (aviso && antes !== ahorro) tostada(ahorro ? aviso : 'Modo ahorro desactivado.');
}
function decidirAhorro(aviso) {
  const manual = guarda.get('ahorro');           // true / false si lo eligió la persona; null = automático
  if (manual === true || manual === false) return aplicarAhorro(manual, aviso);
  aplicarAhorro(!!bateria && !bateria.charging && bateria.level < 0.2, aviso);
}
async function vigilarBateria() {
  decidirAhorro();
  if (!navigator.getBattery) return;
  try {
    bateria = await navigator.getBattery();
    const mira = () => decidirAhorro('Batería baja: modo ahorro activado (pantalla más oscura y menos actualizaciones).');
    bateria.addEventListener('levelchange', mira); bateria.addEventListener('chargingchange', mira); mira();
  } catch (e) { /* sin datos de batería */ }
}
function pulsarAhorro() {
  guarda.set('ahorro', !ahorro);
  decidirAhorro();
  tostada(ahorro ? 'Modo ahorro activado: pantalla más oscura, el mapa se actualiza cada minuto y sin animaciones.' : 'Modo ahorro desactivado.');
}

/* ───────────── Avisos con la app cerrada (notificaciones push) ───────────── */
const PUSH_URL = LOCAL ? '' : C.SUPABASE_URL + '/functions/v1/push';
const ES_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushPosible = () => !LOCAL && 'serviceWorker' in navigator && 'PushManager' in window && !!window.Notification;
function claveBytes(b64) {
  const s = atob((b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
async function suscripcion() {
  if (!pushPosible()) return null;
  const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null;
}
async function activarPush() {
  const reg = await navigator.serviceWorker.ready;
  const { publica } = await (await fetch(PUSH_URL)).json();
  let sub = await reg.pushManager.getSubscription();
  try { if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveBytes(publica) }); }
  catch (e) { if (sub) await sub.unsubscribe(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveBytes(publica) }); }
  const j = sub.toJSON();
  const { error } = await sb.rpc('alta_push', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
  if (error) throw error;
  guarda.set('push', 1);
}
async function desactivarPush() {
  const sub = await suscripcion();
  if (sub) { try { await sb.rpc('baja_push', { p_endpoint: sub.endpoint }); } catch (e) { /* sin red: se borrará sola */ } await sub.unsubscribe(); }
  guarda.quitar('push');
}
async function pintarCampanaAvisos() {
  const b = $('#btnNotif'); if (!b) return;
  const on = !!(await suscripcion().catch(() => null)) || (!pushPosible() && window.Notification && Notification.permission === 'granted');
  b.classList.toggle('activo', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
}

/* Tarjeta «Activa los avisos» en la pantalla de inicio: visible hasta que el móvil tenga los avisos activados */
let avisosLuego = false;
async function pintarTarjetaAvisos() {
  const caja = $('#avisosCard'); if (!caja || LOCAL || DEMO || MODO_MOD) return;
  const finFiesta = C.FIESTA_FIN ? Date.parse(C.FIESTA_FIN) : Date.parse('2026-12-10T00:00:00+01:00');
  if (Date.now() > finFiesta || avisosLuego) { caja.hidden = true; return; }
  const activo = !!(await suscripcion().catch(() => null)) || (!pushPosible() && window.Notification && Notification.permission === 'granted');
  if (activo) { caja.hidden = true; return; }
  const ua = navigator.userAgent, txt = $('#avisosTxt'), pasos = $('#avisosPasos'), btn = $('#avisosBtn');
  const red = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Line\//i.test(ua);
  const lista = l => { pasos.innerHTML = l.map(x => '<li>' + x + '</li>').join(''); pasos.hidden = !l.length; };
  caja.classList.remove('hecho'); btn.hidden = false; lista([]);
  txt.textContent = 'Te llegará al móvil, aunque tengas la app cerrada: la salida del estandarte, cada ermita, la llegada a la iglesia y la sacristía, con las campanas de Horcajo.';
  if (red) {
    txt.innerHTML = 'Estás dentro de Instagram o Facebook, y desde aquí no se pueden recibir avisos.';
    lista(['Toca los <b>tres puntos</b> de arriba a la derecha.', 'Elige <b>' + (ES_IOS ? 'Abrir en el navegador externo' : 'Abrir en Chrome') + '</b>.', 'Ahí verás de nuevo esta tarjeta para activar los avisos.']);
    btn.hidden = true;
  } else if (ES_IOS && !instalada()) {
    txt.innerHTML = 'En iPhone los avisos solo llegan con la app <b>instalada</b>. Es un momento:';
    lista(['Pulsa <b>Compartir</b> (el cuadrado con la flecha hacia arriba).', 'Elige <b>Añadir a pantalla de inicio</b> y pulsa <b>Añadir</b>.', 'Abre ¡Vítor! desde su icono y pulsa aquí <b>Activar avisos</b>.']);
    btn.hidden = true;
  } else if (window.Notification && Notification.permission === 'denied') {
    txt.innerHTML = 'Tienes los avisos bloqueados para esta web. Actívalos en los <b>ajustes del navegador</b> (Notificaciones → nochedelvitor.es → Permitir) y vuelve aquí.';
    btn.textContent = 'Ya lo he permitido';
  } else if (!window.Notification) {
    caja.hidden = true; return;
  } else btn.textContent = 'Activar avisos';
  caja.hidden = false;
}
async function pulsarTarjetaAvisos() {
  const btn = $('#avisosBtn'); btn.disabled = true;
  try { await pulsarCampanaAvisos(); } finally { btn.disabled = false; }
  if (await suscripcion().catch(() => null)) {
    const caja = $('#avisosCard'); caja.classList.add('hecho');
    $('#avisosTit').textContent = '¡Avisos activados!';
    $('#avisosTxt').textContent = 'La noche del 7 te avisaremos de la salida, cada ermita y la llegada. Gracias por ayudar a llevar el estandarte.';
    $('#avisosBtn').hidden = true; $('#avisosLuego').hidden = true;
    setTimeout(() => { caja.hidden = true; $('#avisosTit').textContent = 'Activa los avisos de la noche del Vítor'; $('#avisosLuego').hidden = false; }, 6000);
  } else pintarTarjetaAvisos();
}
async function pulsarCampanaAvisos() {
  if (pushPosible() && await suscripcion().catch(() => null)) {
    await desactivarPush(); pintarCampanaAvisos(); pintarTarjetaAvisos();
    return tostada('Avisos desactivados en este móvil.');
  }
  if (ES_IOS && !instalada() && !LOCAL) {
    return tostada('En iPhone los avisos con la app cerrada solo funcionan con la app instalada: Compartir → «Añadir a pantalla de inicio», y ábrela desde ahí.', true);
  }
  if (!window.Notification) return tostada('Este navegador no admite notificaciones. Deja la app abierta para ver los avisos.', true);
  const r = await Notification.requestPermission();
  if (r !== 'granted') return tostada('Sin permiso para avisarte. Puedes darlo en los ajustes del navegador.', true);
  if (!pushPosible()) { pintarCampanaAvisos(); return tostada('Te avisaré de la salida, cada ermita y la llegada mientras tengas la app abierta.'); }
  try {
    await activarPush(); pintarCampanaAvisos(); pintarTarjetaAvisos();
    tostada('¡Hecho! Te avisaremos aunque tengas la app cerrada: salida, cada ermita, llegada y sacristía.');
  } catch (e) { tostada('No se pudo activar el aviso con la app cerrada. Mientras la tengas abierta, te avisaré igual.', true); }
}

/* ───────────── Portada «Próximamente» ───────────── */
function tapada() {
  if (!C.PROXIMAMENTE || DEMO || MODO_MOD) return false;
  const q = new URLSearchParams(location.search).get('previa');
  if (q === 'no') guarda.quitar('previa'); else if (q !== null) guarda.set('previa', 1);
  if (guarda.get('previa')) return false;
  if (location.hash === '#moderar') return false;
  if (C.APERTURA && Date.now() >= Date.parse(C.APERTURA)) return false;
  return true;
}
function mostrarProxima() {
  $('#proxima').hidden = false;
  // Acceso del organizador desde la app instalada (en iPhone no comparte datos con Safari, así que «?previa» no llega):
  // cinco toques seguidos en «¡Vítor!» abren la app completa en ese móvil.
  let toques = 0, reloj = null;
  $('#proxima .marcaP').addEventListener('click', () => {
    toques++; clearTimeout(reloj); reloj = setTimeout(() => { toques = 0; }, 2500);
    if (toques >= 5) { guarda.set('previa', 1); location.replace(location.pathname + '#inicio'); location.reload(); }
  });
  addEventListener('hashchange', () => { if (location.hash === '#moderar') location.reload(); });
  const fin = Date.parse(C.APERTURA || C.FIESTA_INICIO), el = $('#cuentaProxima');
  const pinta = () => {
    const f = fin - Date.now(); if (f <= 0) { el.textContent = ''; return; }
    const d = Math.floor(f / 864e5), hh = Math.floor(f % 864e5 / 36e5), mm = Math.floor(f % 36e5 / 6e4);
    el.textContent = 'Faltan ' + (d ? d + (d === 1 ? ' día, ' : ' días, ') : '') + hh + ' h y ' + mm + ' min para abrir la app';
  };
  pinta(); setInterval(pinta, 30000);
  instalarProxima();
  if (C.APERTURA) { const t = Date.parse(C.APERTURA) - Date.now(); if (t > 0 && t < 2147e6) setTimeout(() => location.reload(), t + 2000); }
}

// Llamada a instalar en la portada «Próximamente», con los pasos según el móvil y el navegador
// La app instalada en el móvil se queda abierta horas sin recargarse: cada minuto (y al volver a ella)
// mira si hay una versión nueva publicada y, si la hay, se recarga sola.
function vigilarVersion() {
  const mia = (([...document.scripts].find(x => /app\.js\?v=/.test(x.src)) || {}).src || '').match(/v=(\w+)/);
  if (!mia || location.protocol === 'file:') return;
  let mirando = false, ultimaVez = 0;
  const mirar = async () => {
    if (mirando || document.hidden || Date.now() - ultimaVez < 30000) return;
    mirando = true; ultimaVez = Date.now();
    try {
      const t = await (await fetch(location.pathname + '?nv=' + Date.now(), { cache: 'no-store' })).text();
      const v = (t.match(/app\.js\?v=(\w+)/) || [])[1];
      if (v && v !== mia[1]) {
        try { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); } catch (e) { /* nada */ }
        tostada('Hay una versión nueva de la app: actualizando…');
        setTimeout(() => location.reload(), 1500);
      }
    } catch (e) { /* sin cobertura: ya mirará luego */ }
    mirando = false;
  };
  setTimeout(mirar, 20000); setInterval(mirar, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) mirar(); });
}
function instalarProxima() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  const caja = $('#instalarP'), boton = $('#botonInstalarP'), lista = $('#pasosP');
  const pasos = p => { lista.innerHTML = p.map(x => '<li>' + x + '</li>').join(''); };
  const yaInstalada = () => {
    $('#tituloI').textContent = '¡Ya la tienes instalada!';
    $('#notaI').textContent = 'Ábrela desde su icono el domingo 29 a las 19:00.';
    boton.hidden = true; pasos([]);
  };
  caja.hidden = false;
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) { yaInstalada(); return; }
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const red = (ua.match(/Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Line\//i) || [''])[0];
  const nombreRed = /Instagram/i.test(red) ? 'Instagram' : /TikTok|musical_ly/i.test(red) ? 'TikTok' : /Line/i.test(red) ? 'LINE' : red ? 'Facebook' : '';
  const pasosIOS = ['Pulsa el botón <b>Compartir</b> (el cuadrado con una flecha hacia arriba). En Safari está abajo; en Chrome, arriba a la derecha.',
    'Baja y elige <b>Añadir a pantalla de inicio</b>.', 'Pulsa <b>Añadir</b>. Ya tienes el icono de ¡Vítor! junto a tus apps.'];
  const pasosAndroid = ['Abre el menú del navegador: los <b>tres puntos</b> de arriba a la derecha.',
    'Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.', 'Confirma con <b>Instalar</b>. Ya tienes el icono de ¡Vítor! junto a tus apps.'];
  if (nombreRed) {
    pasos(['Estás viendo la web dentro de ' + nombreRed + ', y desde aquí no se puede instalar. Toca los <b>tres puntos</b> de arriba a la derecha y elige <b>' + (ios ? 'Abrir en el navegador externo' : 'Abrir en Chrome') + '</b>.']
      .concat(ios ? pasosIOS : pasosAndroid));
  } else if (ios) pasos(pasosIOS);
  else if (android) pasos(pasosAndroid);
  else {
    $('#notaI').innerHTML = 'Está pensada para el móvil. Abre <b>' + WEB_CORTA + '</b> en tu teléfono y sigue los pasos que verás aquí.';
    pasos([]);
  }
  let aviso = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); aviso = e; boton.hidden = false; if (!nombreRed) pasos([]); });
  window.addEventListener('appinstalled', yaInstalada);
  boton.addEventListener('click', async () => {
    if (!aviso) return;
    aviso.prompt(); const r = await aviso.userChoice; aviso = null;
    if (r.outcome === 'accepted') yaInstalada(); else { boton.hidden = true; pasos(pasosAndroid); }
  });
}

const MODO_MOD = document.documentElement.dataset.modo === 'moderar';
async function arrancar() {
  guardarCodigoPena();
  setTimeout(vigilarSolicitudesPena, 3000);
  // La app instalada siempre se abre en la portada (las instalaciones antiguas arrancaban en #mapa)
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (MODO_MOD && (instalada || location.hash === '')) history.replaceState(null, '', location.pathname + location.search + '#moderar');
  else if (instalada && (location.hash === '' || location.hash === '#mapa')) history.replaceState(null, '', location.pathname + location.search + '#inicio');
  if (MODO_MOD) {
    // Acceso «Moderar» (moderador/): la página usa <base href="../">, así que los enlaces #… se resuelven aquí mismo
    document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('a[href^="#"]'); if (!a || a.target) return; ev.preventDefault(); location.hash = a.getAttribute('href'); }, true);
  }
  if (tapada()) { window.__vitorListo = true; mostrarProxima(); return; }
  $('#demo').hidden = !DEMO;
  document.querySelectorAll('.soloDemo').forEach(x => { x.hidden = !DEMO; });
  if (DEMO && C.DEMO_ESCENARIO && guarda.get('demo_avisos') == null) escenarioDemo();
  $('#legalResp').textContent = C.RESPONSABLE;
  iniciarMapa();
  prepararInstalacion();
  prepararPortada();
  ajustarAlto(); addEventListener('resize', ajustarAlto); addEventListener('orientationchange', () => setTimeout(ajustarAlto, 300));
  if (!LOCAL) { try { if (!window.supabase) await cargaScript('lib/supabase.js'); sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY); } catch (e) { $('#sinRed').hidden = false; } }
  document.querySelectorAll('nav button[data-v]').forEach(b => b.addEventListener('click', () => { location.hash = '#' + b.dataset.v; }));
  $('#btnAvisar').addEventListener('click', abrirAvisar);
  document.querySelectorAll('#ordenFotos button').forEach(b => b.addEventListener('click', () => { ordenFotos = b.dataset.o; pintarGaleria(); }));
  const ali = $('#alias'); ali.value = miAlias();
  ali.addEventListener('change', () => { const r = limpiarAlias(ali.value); if (!r.ok) { tostada(r.msg, true); ali.value = miAlias(); return; } ali.value = r.v; guarda.set('alias', r.v); if (r.v) tostada('Tus fotos saldrán como «' + r.v + '».'); });
  $('#btnAyuda').addEventListener('click', () => { abrir('#hojaAyuda'); $('#hojaAyuda').scrollTop = 0; });
  $('#btnSubir').addEventListener('click', () => pedirFoto());
  if ($('#btnCamApp')) $('#btnCamApp').addEventListener('click', () => { guarda.set('vitor_camara_app', 1); pedirFoto(true); });
  $('#camara').addEventListener('change', fotoElegida);
  $('#penaArchivos').addEventListener('change', fotosPenaElegidas);
  $('#penaLogoNuevo').addEventListener('change', ev => logoElegido(ev, 'album'));
  $('#altaLogo').addEventListener('change', ev => logoElegido(ev, 'alta'));
  $('#btnAltaPena').addEventListener('click', abrirAltaPena);
  $('#altaForm').addEventListener('submit', enviarAltaPena);
  cargarPenas();
  $('#velo').addEventListener('click', cerrarHojas);
  document.querySelectorAll('[data-cerrar]').forEach(b => b.addEventListener('click', cerrarHojas));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#visor').hidden) $('#visor').hidden = true; else cerrarHojas(); } });
  $('#visor').addEventListener('click', () => { $('#visor').hidden = true; });
  $('#legalOk').addEventListener('click', () => { guarda.set('vitor_legal', Date.now()); cerrarHojas(); pedirFoto(); });
  const plegarTarjeta = () => { const m = $('#tMas'), abre = m.hidden; m.hidden = !abre; $('#tAsa').setAttribute('aria-expanded', abre); $('#tarjeta').classList.toggle('abierta', abre); altoTarjeta(); };
  $('#tAsa').addEventListener('click', plegarTarjeta);
  if (STANDBY) $('#tTitulo').addEventListener('click', plegarTarjeta);
  // Mapa en pantalla completa: oculta cabecera, tarjeta y menú; y, si el navegador lo permite, pantalla completa de verdad
  const pantalla = (on) => {
    document.documentElement.classList.toggle('mapaCompleto', on);
    const b = $('#btnPantalla'); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Salir de la pantalla completa' : 'Ver el mapa en pantalla completa');
    setTimeout(() => { if (mapa) mapa.invalidateSize(); altoTarjeta(); }, 80);
  };
  $('#btnPantalla').addEventListener('click', () => {
    const on = !document.documentElement.classList.contains('mapaCompleto'), d = document.documentElement;
    try {
      if (on && d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen().catch(() => {});
      else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } catch (e) { /* iPhone: basta con ocultar lo demás */ }
    pantalla(on);
  });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.documentElement.classList.contains('mapaCompleto')) pantalla(false); });
  window.addEventListener('hashchange', () => { if (!/^#?mapa/.test(location.hash) && document.documentElement.classList.contains('mapaCompleto')) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); pantalla(false); } });
  $('#btnEstandarte').addEventListener('click', () => { seguir = true; verEstandarte(18); });
  if (window.ResizeObserver) new ResizeObserver(altoTarjeta).observe($('#tarjeta'));
  // Los botones redondos del mapa siempre justo debajo de la barra superior, mida lo que mida
  const colocarFlot = () => { const cs = $('.capaSuperior'), f = $('.flot'); if (cs && f) f.style.top = (cs.offsetHeight + 14) + 'px'; };
  colocarFlot(); if (window.ResizeObserver) new ResizeObserver(colocarFlot).observe($('.capaSuperior'));
  // Actualizar a mano: trae al momento los últimos avisos y posiciones respaldadas y centra el estandarte
  if ($('#btnCalor')) $('#btnCalor').addEventListener('click', () => {
    calorOn = !calorOn; $('#btnCalor').setAttribute('aria-pressed', calorOn ? 'true' : 'false');
    if (calorOn) tostada('Mapa de calor: rojo donde más gente ha avisado o hecho fotos en la última hora.');
    pintarCalor();
  });
  if ($('#btnActualizar')) $('#btnActualizar').addEventListener('click', async () => {
    const b = $('#btnActualizar'); if (b.classList.contains('girando')) return;
    b.classList.add('girando');
    try { ultimo = Date.now(); await refrescar(); marcar(); seguir = true; verEstandarte(); tostada(estado && estado.ultimo ? 'Posición actualizada · último dato ' + hace(estado.ultimo.creado) : 'Actualizado.'); }
    catch (e) { tostada('No se ha podido actualizar: revisa la cobertura y vuelve a probar.', true); }
    finally { b.classList.remove('girando'); }
  });
  $('#btnCentrar').addEventListener('click', async () => { try { const p = await posicion(); pintaYo(p); seguir = false; mapa.setView([p.lat, p.lon], 17); pintarEstado(); } catch (e) { tostada(e.message, true); } });
  $('#btnNotif').addEventListener('click', pulsarCampanaAvisos);
  $('#btnAhorro').addEventListener('click', pulsarAhorro);
  $('#btnCompartirPos').addEventListener('click', compartirPosicion);
  vigilarBateria();
  pintarCampanaAvisos();
  pintarTarjetaAvisos();
  if (!MODO_MOD) vigilarCola();
  $('#avisosBtn').addEventListener('click', pulsarTarjetaAvisos);
  $('#avisosLuego').addEventListener('click', () => { avisosLuego = true; $('#avisosCard').hidden = true; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pintarTarjetaAvisos(); });
  $('#demoReiniciar').addEventListener('click', () => { guarda.set('demo_avisos', []); ['demo_fotos', 'vitor_ult'].forEach(k => guarda.quitar(k)); anterior = null; cerrarHojas(); refrescar(); tostada('Demostración vacía: empieza desde la salida en la iglesia.'); });
  $('#demoSimular').addEventListener('click', () => { escenarioDemo(); anterior = null; seguir = true; ultimaS = null; cerrarHojas(); refrescar(); tostada('Simulación cargada: el estandarte va camino de Santa Ana.'); });
  $('#modForm').addEventListener('submit', async e => {
    e.preventDefault();
    try { await api.entrar($('#modEmail').value, $('#modClave').value); $('#modClave').value = ''; pintarModeracion(); }
    catch (x) { tostada('Correo o contraseña incorrectos.', true); }
  });
  $('#modSalir').addEventListener('click', async () => { await api.salir(); pintarModeracion(); });
  window.addEventListener('hashchange', ruta);
  // Vídeos de La Fiesta: se ven dentro de la app, sin abrir YouTube aparte
  const ytId = u => { const m = String(u || '').match(/(?:[?&]v=|youtu\.be\/|\/live\/|\/embed\/)([\w-]{11})/); return m && m[1]; };
  let videoAbierto = null;
  const cerrarVideo = () => { if (!videoAbierto) return; videoAbierto.marco.remove(); videoAbierto.orig.hidden = false; videoAbierto = null; };
  $('#vista-fiesta').addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a) return; const id = ytId(a.href); if (!id) return;
    e.preventDefault(); const mismo = videoAbierto && videoAbierto.orig === a; cerrarVideo(); if (mismo) return;
    const titulo = a.textContent.replace(/^\s*Vídeo:\s*/, '').trim() || 'Vídeo del Vítor';
    const marco = h('div', { class: 'ytMarco' },
      h('div', { class: 'ytCaja' }, h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0', title: titulo, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', referrerpolicy: 'strict-origin-when-cross-origin' })),
      h('div', { class: 'ytPie' }, h('span', { text: titulo }), h('button', { type: 'button', class: 'ytCerrar', text: 'Cerrar vídeo', onclick: cerrarVideo })));
    if (a.classList.contains('video')) a.hidden = true;
    a.after(marco); videoAbierto = { marco, orig: a };
    setTimeout(() => marco.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
  });
  window.addEventListener('hashchange', () => { if (!/^#?fiesta/.test(location.hash)) cerrarVideo(); });
  ruta();
  window.__vitorListo = true;   // la app ya se ve: el diagnóstico de index.html no salta
  await refrescar();
  // Al abrir la app mientras el estandarte va por la calle: petición de colaboración (una vez cada 6 horas)
  try {
    const enCalle = estado && estado.s >= 0 && !llegado() && estado.estado !== 'iglesia';
    const visto = Number(guarda.get('vitor_colabora', 0)) || 0;
    if (enCalle && Date.now() - visto > 6 * 3600000 && !location.hash.startsWith('#moderar') && $('#hojaColabora')) {
      setTimeout(() => { abrir('#hojaColabora'); guarda.set('vitor_colabora', Date.now()); }, 1200);
      $('#colaboraOk').onclick = () => cerrarHojas();
    }
  } catch (e) { /* nada */ }
  // Mensajes de la organización para este móvil en concreto (p. ej. tras avisos falsos): se enseñan una vez
  const revisarMensajes = async () => {
    try {
      if (DEMO || typeof sb === 'undefined' || !sb || !$('#hojaMensaje')) return;
      if (document.querySelector('.hoja:not([hidden])')) return;   // no tapar otra ventana abierta
      const { data, error } = await sb.rpc('mis_mensajes', { p_device: DEV });
      if (error || !data || !data.length) return;
      const m = data[0];
      $('#mensajeTit').textContent = m.titulo || 'Mensaje de la organización';
      $('#mensajeTxt').textContent = m.texto || '';
      abrir('#hojaMensaje');
      pitidoAviso();
      const visto = () => { sb.rpc('mensaje_visto', { p_id: m.id, p_device: DEV }).then(() => {}, () => {}); };
      $('#mensajeOk').onclick = () => { visto(); cerrarHojas(); };
      $('#hojaMensaje').querySelector('[data-cerrar]').addEventListener('click', visto, { once: true });
    } catch (e) { /* nada */ }
  };
  setTimeout(revisarMensajes, 4000); setInterval(revisarMensajes, 120000);
  let avisoDemo = false;
  const avisarDemo = () => { if (DEMO && !avisoDemo && !$('#vista-mapa').hidden) { avisoDemo = true; tostada('Demostración: toca el mapa o una ermita para colocarte y prueba los avisos.'); } };
  avisarDemo(); window.addEventListener('hashchange', avisarDemo);
  // Refresco adaptativo: rápido cuando llegan avisos, más lento si no pasa nada,
  // muy lento fuera de las fechas de la fiesta y nada con la pantalla apagada o la app en segundo plano.
  let espera = C.REFRESCO_S, ultimo = Date.now();
  const marcar = () => {
    const ahora = Date.now(), fuera = !DEMO && !C.PRUEBAS && (ahora < T_INICIO - 30 * MS || ahora > T_FIN + 60 * MS);
    if (fuera) espera = C.REFRESCO_FUERA_S || 600;
    else if (api.nuevos === 0) espera = Math.min(espera + 10, C.REFRESCO_MAX_S || 60);
    else espera = C.REFRESCO_S;
    if (ahorro) espera = Math.max(espera, 60);   // ahorro: como mucho una vez por minuto
  };
  setInterval(async () => {
    if (document.hidden || ocupado || Date.now() - ultimo < espera * 1000) return;
    ultimo = Date.now(); await refrescar(); marcar();
  }, 5000);
  marcar();
  document.addEventListener('visibilitychange', () => { if (document.hidden) campanas.silencio(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - ultimo > 15000) { ultimo = Date.now(); refrescar().then(marcar); } });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
