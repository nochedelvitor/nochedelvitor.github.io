/*! © Noche de El Vítor — Todos los derechos reservados. Prohibida su copia o reutilización. nochedelvitor.es */
// Configuración de «El Vitor en vivo». Es el único archivo que hay que tocar.
window.VITOR_CONFIG = {
  // --- Edición. Cada año es una app aparte: sus datos guardados en el móvil no se mezclan con los de otros años.
  EDICION: 2026,
  NOMBRE_APP: "Vítor 2026",

  // --- Supabase. Con los dos campos vacíos la app funciona en MODO DEMOSTRACIÓN
  //     (los datos se quedan solo en tu navegador).
  SUPABASE_URL: "https://thyrzemjtcmvgsveapbf.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_VPFe6mVIWSu91ZweyETKbA_iKaImW0L",
  // En modo demostración, cargar al abrir un recorrido simulado de las últimas horas (para enseñar la app).
  DEMO_ESCENARIO: true,
  // SIMULACION: false → versión real: sin datos inventados, sin botones de prueba y con
  // los avisos cerrados hasta el 7 de diciembre a las 20:00. true → demostración.
  SIMULACION: false,

  // --- Ventana de avisos y fotos (hora peninsular): se abre el 7 de diciembre a las 20:00
  //     y se cierra el 9 de diciembre a la 01:00. Fuera de ella la app no deja enviar nada.
  //     Si cambias estas fechas, cámbialas también en la tabla «ajustes» de Supabase (ver supabase.sql).
  FIESTA_INICIO: "2026-12-07T20:00:00+01:00",
  SALVE: "2026-12-07T20:00:00+01:00",
  FIESTA_FIN: "2026-12-09T01:00:00+01:00",
  // Llegada a la iglesia (primera fase): no antes de esta hora (así la salida desde la iglesia nunca cuenta como llegada).
  // Los avisos se cierran en la segunda fase (sacristía); las fotos siguen hasta FIESTA_FIN (procesión del 8 y fuegos).
  LLEGADA_DESDE: "2026-12-08T12:00:00+01:00",
  // Confirmación reforzada de la llegada (más exigente que el resto del recorrido, porque cierra los avisos):
  //   al menos LLEGADA_MIN_AVISOS móviles distintos a menos de RADIO_M de la Puerta del Sol en VENTANA_CONFIRMAR_MIN,
  //   que además sean el LLEGADA_PORCENTAJE % de todos los avisos de ese momento,
  //   y que se cumpla durante LLEGADA_SOSTENIDA_MIN minutos seguidos (ahora y también LLEGADA_SOSTENIDA_MIN antes).
  LLEGADA_MIN_AVISOS: 15,
  LLEGADA_PORCENTAJE: 70,
  LLEGADA_SOSTENIDA_MIN: 5,
  // Segunda fase: el estandarte en la sacristía (fin de la procesión). Solo cuentan los avisos «Ya está en la sacristía»
  // hechos junto a la iglesia, no antes de SACRISTIA_TRAS_MIN minutos desde la llegada (la vuelta al templo dura cerca de una hora),
  // con al menos SACRISTIA_MIN_AVISOS móviles, que sean el SACRISTIA_PORCENTAJE % de los avisos junto a la iglesia,
  // y sostenido SACRISTIA_SOSTENIDA_MIN minutos. Al confirmarse se cierran los avisos.
  // Salida (mismo procedimiento reforzado que la entrega del día 8, pero al revés):
  //   1.ª fase «En la puerta de la sacristía»: tras la Salve, PUERTA_MIN_AVISOS móviles, PUERTA_PORCENTAJE % de los avisos
  //   junto a la iglesia, sostenido PUERTA_SOSTENIDA_MIN minutos. Suele estar ahí unas dos horas.
  //   2.ª fase «Entregado al caballero»: empieza la procesión. Solo pasados SALIDA_TRAS_MIN minutos desde la puerta
  //   (o SALIDA_SIN_PUERTA_MIN desde la Salve si nadie confirmó la puerta), con SALIDA_MIN_AVISOS, SALIDA_PORCENTAJE %
  //   y SALIDA_SOSTENIDA_MIN minutos seguidos.
  PUERTA_MIN_AVISOS: 15,
  PUERTA_PORCENTAJE: 70,
  PUERTA_SOSTENIDA_MIN: 5,
  SALIDA_TRAS_MIN: 60,
  SALIDA_SIN_PUERTA_MIN: 90,
  SALIDA_MIN_AVISOS: 10,
  SALIDA_PORCENTAJE: 70,
  SALIDA_SOSTENIDA_MIN: 3,
  SACRISTIA_TRAS_MIN: 30,
  SACRISTIA_MIN_AVISOS: 10,
  SACRISTIA_PORCENTAJE: 70,
  SACRISTIA_SOSTENIDA_MIN: 3,
  // Cuenta atrás que se muestra con el estandarte ya en la iglesia
  PROXIMA_SALVE: "2027-12-07T20:00:00+01:00",
  // Modo espera tras la fiesta: la portada solo muestra la cuenta atrás (con segundos) a la próxima Salve
  STANDBY: true,
  // Alojamiento gratuito estático (sin el proxy PHP de Hostalia): todo se pide directamente
  SIN_PROXY: true,
  PROXIMA_EDICION: "Vítor 2027",
  // true = ignora la ventana de fechas en la app, solo para probar antes del día 7.
  //       En Supabase hay que activar también «pruebas» en la tabla «ajustes». Para la fiesta: false.
  PRUEBAS: false,
  // --- Portada «Próximamente». true = la app queda tapada con un cartel hasta APERTURA (o hasta poner false).
  // El moderador entra igualmente por …/#moderar, y quien abra …/?previa la ve entera en ese móvil (…/?previa=no lo quita).
  PROXIMAMENTE: true,
  APERTURA: "2026-11-29T19:00:00+01:00",
  // Ediciones anteriores con resumen guardado (en 2027: [2026]). Salen en la portada y se ven en …/#resumen-AAAA.
  EDICIONES_ANTERIORES: [],
  // Dirección que sale en las imágenes compartidas
  WEB_PUBLICA: "https://nochedelvitor.es/",

  // --- Mapa de fondo. Esri funciona también abriendo la app con doble clic (sin servidor).
  //     OpenStreetMap bloquea los mapas abiertos desde el disco del ordenador.
  MAPA_TESELAS: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
  MAPA_ATRIBUCION: "Mapa © Esri, HERE, Garmin, OpenStreetMap",
  MAPA_ZOOM_NATIVO: 18,
  // Alternativa (solo funciona con la app publicada en https):
  // MAPA_TESELAS: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", MAPA_ATRIBUCION: "© OpenStreetMap", MAPA_ZOOM_NATIVO: 19,

  // --- Reglas de los avisos
  // Confirmación solo por número de avisos (no hay personas de confianza).
  // Un grupo de avisos a menos de RADIO_M metros, dentro de los últimos VENTANA_CONFIRMAR_MIN minutos, confirma
  // la posición del estandarte si reúne CONFIRMAR_MIN_AVISOS móviles distintos, o si reúne el
  // CONFIRMAR_PORCENTAJE % de todos los avisos de esa ventana (y al menos CONFIRMAR_SUELO).
  CONFIRMAR_MIN_AVISOS: 10,
  CONFIRMAR_PORCENTAJE: 50,
  CONFIRMAR_SUELO: 2,        // al menos 2 móviles distintos: un solo móvil no puede mover el estandarte
  RADIO_M: 100,
  VENTANA_CONFIRMAR_MIN: 15,
  DUDA_PROPORCION: 0.8,      // otro grupo lejano con el 80 % de avisos o más deja la posición «en duda»
  DUDA_MINUTOS: 4,           // …si sus avisos son de los últimos 4 minutos (los anteriores son por donde ya pasó)
  VELOCIDAD_MAX_M_MIN: 120,  // el estandarte no puede avanzar más rápido que esto (metros por minuto)
  CADUCA_MIN: 30,            // minutos que un aviso se ve en el mapa
  PRECISION_MAX_M: 60,       // precisión mínima del GPS para aceptar un aviso
  DISTANCIA_RUTA_M: 150,     // distancia máxima al recorrido
  CERCA_HITO_M: 150,         // distancia máxima a la iglesia o a una ermita para sus avisos
  ESPERA_ENTRE_AVISOS_S: 90, // pausa entre dos avisos del mismo móvil
  REFRESCO_S: 25,            // cada cuánto se actualiza el mapa cuando llegan avisos
  REFRESCO_MAX_S: 60,        // si no llega nada, se va espaciando hasta este máximo
  REFRESCO_FUERA_S: 600,     // antes y después de la fiesta (no puede llegar nada)
  FOTOS_REFRESCO_S: 120,     // cada cuánto se pide de nuevo la lista de fotos

  // --- Fotos
  FOTO_LADO_MAX: 1280,
  FOTO_CALIDAD: 0.72,
  MINIATURA_LADO: 320,
  DENUNCIAS_PARA_OCULTAR: 2, // informativo: el valor real está en supabase.sql

  // --- Filtro automático de contenido sexual (se descarga solo al subir la primera foto, ~8 MB).
  //     Si no carga a tiempo, la foto pasa a revisión del moderador.
  FILTRO_ESPERA_S: 30,
  FILTRO_SCRIPTS: [
    "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js",
    "https://cdn.jsdelivr.net/npm/nsfwjs@4.3.0/dist/models/mobilenet_v2/model.min.js",
    "https://cdn.jsdelivr.net/npm/nsfwjs@4.3.0/dist/models/mobilenet_v2/group1-shard1of1.min.js",
    "https://cdn.jsdelivr.net/npm/nsfwjs@4.3.0/dist/browser/nsfwjs.min.js"
  ],
  FILTRO_UMBRAL_EXPLICITO: 0.5, // Porn + Hentai
  FILTRO_UMBRAL_SUGERENTE: 0.75, // Sexy

  // --- Imágenes de los 30 puntos (paneles municipales).
  PANELES_BASE: "https://vitor.horcajodesantiago.es/wp-content/uploads/2025/11/",
  // Servicio que sirve y reduce las imágenes de las webs municipales (que bloquean su uso desde otras webs).
  // Déjalo vacío ("") si las imágenes se copian a img/ y IMAGENES_LOCALES es true.
  IMAGENES_PROXY: "",   // p. ej. "https://wsrv.nl/?url=" (probado: las webs municipales lo bloquean, por eso va vacío)
  // true = usar las imágenes copiadas en img/ con «node descargar-imagenes.js» (paneles y fotos de patrimonio).
  IMAGENES_LOCALES: false,
  // Miniaturas propias que sustituyen a la del panel, por nombre de marcador. Ejemplo:
  // MINIATURAS: { "Ermita del Santo Niño del Remedio": "img/remedio.jpg" },
  MINIATURAS: { "Ermita del Santo Niño del Remedio": "img/remedio.jpg" },
  // Secciones que no se muestran (se quitan de la barra de abajo). Para volver a publicarlas, deja la lista vacía: []
  SECCIONES_OCULTAS: [],
  // Diploma de las peñas: una foto del álbum junto a cada ermita (a menos de DIPLOMA_RADIO_M metros)
  // subida como mucho DIPLOMA_MARGEN_MIN minutos antes o después de la llegada confirmada del estandarte
  DIPLOMA_RADIO_M: 80,
  DIPLOMA_MARGEN_MIN: 15,
  // Directo de YouTube en la cabecera de «La fiesta»: pega aquí el enlace del directo 24 h del Ayuntamiento
  // (https://www.youtube.com/watch?v=…) o el id del canal (UC…). Vacío = solo el botón «Abrir el directo en YouTube».
  // Mapa oficial del Ayuntamiento con la posición del estandarte (botón en la moderación). Vacío hasta que lo publiquen.
  AYTO_MAPA_URL: "",
  DIRECTO_YOUTUBE: "UCNsDr4yUIkf30p8kyfGBSDQ",
  // Días en que se muestra el reproductor (fuera de ellos, solo el botón al canal): novenario, Vítor y día 9
  DIRECTO_DESDE: "2026-11-28T00:00:00+01:00",
  DIRECTO_HASTA: "2026-12-09T23:59:00+01:00",
  // Mapa: false = sin los puntos del recorrido (solo iglesia y ermitas) / sin bares y restaurantes
  MAPA_PUNTOS_RUTA: false,
  MAPA_BARES: true,

  // --- Aviso legal que se acepta antes de subir la primera foto. Rellena el responsable.
  RESPONSABLE: "elvitor.horcajo@gmail.com"
};

// --- Dominio propio con servidor intermediario (contra los bloqueos de IP de los días de fútbol).
//     Si la app se abre desde un dominio que no es *.pages.dev, todo lo de fuera (Supabase, mapa, filtro, imágenes)
//     se pide a través de ese mismo dominio, que lo reenvía desde fuera de las operadoras españolas.
(function () {
  var h = location.hostname, C = window.VITOR_CONFIG;
  if (C.SIN_PROXY || !h || /\.pages\.dev$/.test(h) || /\.github\.io$/.test(h) || /^(localhost|127\.|192\.168\.)/.test(h)) return;
  var o = location.origin, mapa = [
    ['https://thyrzemjtcmvgsveapbf.supabase.co', o + '/sb'], ['https://cdn.jsdelivr.net', o + '/x/jsd'],
    ['https://server.arcgisonline.com', o + '/x/esri'], ['https://tile.openstreetmap.org', o + '/x/osm'],
    ['https://vitor.horcajodesantiago.es', o + '/x/ayto'], ['https://elvitor.com', o + '/x/elvitor'], ['https://patrimonio.horcajodesantiago.es', o + '/x/patri']];
  function cambia(v) {
    if (typeof v === 'string') return mapa.reduce(function (s, p) { return s.split(p[0]).join(p[1]); }, v);
    if (Array.isArray(v)) return v.map(cambia);
    return v;
  }
  for (var k in C) C[k] = cambia(C[k]);
  C.WEB_PUBLICA = o + location.pathname.replace(/(moderador\/)?[^\/]*$/, '');   // también en /ensayo/
  C.PROXY_PROPIO = true;
  window.VITOR_PROXY = cambia;
})();
