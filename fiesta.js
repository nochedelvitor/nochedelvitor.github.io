/*! © Noche de El Vítor — Todos los derechos reservados. Prohibida su copia o reutilización. nochedelvitor.es */
// Programa, portadores y vídeos, tomados de la web oficial de la fiesta (https://elvitor.com).
// El programa no publica horas salvo la Salve; cuando el Ayuntamiento las dé, se añaden en «hora».
(function () {
const yt = id => ({ id, url: 'https://www.youtube.com/watch?v=' + id, img: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' });
window.VITOR_FIESTA = {
  web: 'https://elvitor.com/',
  canal: 'https://www.youtube.com/@HorcajodeSantiago',
  // Vídeo que se ve en la cabecera de La Fiesta hasta que empiezan los directos
  previo: Object.assign(yt('aG9xYTZCqHg'), { titulo: 'Fiesta declarada de interés turístico nacional' }),
  // Desde cuándo se pone el directo del canal (manda sobre DIRECTO_DESDE de config.js)
  directoDesde: '2026-11-25T00:00:00+01:00',
  // Emisión en directo de VITOR TV (manda sobre DIRECTO_YOUTUBE de config.js). Si el Ayuntamiento reinicia el directo, cambia aquí el id.
  directoVideo: 'vA17Wih5vHY',
  // Vídeo fijo de la cabecera cuando terminan los directos (y en el modo de espera hasta la próxima edición)
  despues: { id: 'ltTSXch6Tco', titulo: 'Salida del estandarte · Vítor 2026' },
  // Apertura de fotos (los avisos de posición se abren al entregar el estandarte al caballero). Manda sobre FIESTA_INICIO de config.js.
  inicio: '2026-12-07T20:00:00+01:00',
  // A esta hora el estandarte pasa solo a «en la puerta de la sacristía» (sin avisos). La entrega al caballero la confirma el moderador.
  puertaAuto: '2026-12-07T20:05:00+01:00',
  programa: [
    { dia: 'Los nueve días previos', titulo: 'Novenario', texto: 'Nueve días de oración en honor a la Inmaculada, acompañados por el padre predicador que viene cada año.', video: yt('4djF8cUYq5M'), videoTxt: 'Primera novena, 2026' },
    { dia: 'Antes del Vítor', titulo: 'Pregón y traspaso de gorros', texto: 'Abre oficialmente la fiesta. Se presenta a los caballeros portadores y cambia la Corte de Honor.', video: yt('eKgh76y9yM4'), videoTxt: 'Pregón, 2026' },
    { dia: 'Antes del Vítor', titulo: 'Fogueo de caballos', texto: 'Los caballos se acostumbran a la pólvora que los acompañará toda la noche.' },
    { dia: '7 de diciembre, por la mañana', titulo: 'Ofrenda floral', texto: 'Vecinos, familias y asociaciones desfilan con ramos hasta la iglesia y los dejan a los pies de la Virgen.', video: yt('WYQ6fHJsk4I'), videoTxt: 'Ofrenda de flores, 2026' },
    { dia: '7 de diciembre', hora: '20:00', titulo: 'Salve y salida del estandarte', texto: 'Tras el canto de la Salve, el estandarte sale a la puerta de la sacristía, donde suele estar unas dos horas. Después va hacia la Puerta del Sol, se entrega al caballero portador y empieza la procesión. No tiene hora de final: termina cuando el pueblo lo decide.', video: yt('CVkXGX2Lhzg'), videoTxt: 'Última novena, 2026', clave: true },
    { dia: 'Noche del 7 al 8', titulo: 'Procesión del Vítor', texto: 'El estandarte recorre las calles y las cinco ermitas entre hogueras, vítores y cánticos. Es la procesión más larga de la cristiandad.', video: yt('ltTSXch6Tco'), videoTxt: 'Noche del Vítor, 2026', clave: true },
    { dia: '8 de diciembre, durante el Vítor', titulo: 'Misa mayor', texto: 'Se celebra en la iglesia mientras el estandarte sigue recorriendo las calles.', video: yt('q-UasvusUSE'), videoTxt: 'Misa mayor, 2026' },
    { dia: '8 de diciembre', titulo: 'Entrega del estandarte', texto: 'Al llegar a la iglesia, el estandarte se va acercando a la Puerta del Sol durante cerca de una hora. Al terminar, se deja en la sacristía hasta el año siguiente.', video: yt('VJQQZnIfcqI'), videoTxt: 'Entrega del estandarte, 2026' },
    { dia: '8 de diciembre, tras la entrega', titulo: 'Procesión de la Inmaculada en carroza', texto: 'En cuanto el estandarte queda en la sacristía, sale la Inmaculada en su carroza por las calles, acompañada por los vecinos y la banda de música.' },
    { dia: '8 de diciembre, al terminar la procesión', titulo: 'Fuegos artificiales', texto: 'Cuando la Inmaculada vuelve a la iglesia, los fuegos artificiales iluminan el cielo de Horcajo.' },
    { dia: '9 de diciembre', titulo: 'Misa en recuerdo de los horcajeños', texto: 'Misa en memoria de los horcajeños que nos dejaron y que nos transmitieron la fiesta.', video: yt('XKv0YyhvXV4'), videoTxt: 'Misa de difuntos, 2026' }
  ],
  // Lista oficial de portadores (número de orden entre paréntesis).
  portadores: [
    { anio: 2026, estandarte: ['Tomás Montalvo García', 321], borlas: [['Emilio Montalvo García', 320], ['María Gema Montalvo García', 319]], sacristia: 'Ángel García Morales', donantes: 'Esperanza Casado Jiménez' },
    { anio: 2027, estandarte: ['José Ángel López Montalvo', 327], borlas: [['María Victoria López Montalvo', 328], ['Rosario Morales Campos', 357]] },
    { anio: 2028, estandarte: ['Luis Pineda Jiménez', 332], borlas: [['Mª Ángeles Fernández Almagro', 358], ['Cristina Almagro Jiménez', 359]] },
    { anio: 2029, estandarte: ['Gervasio Gabriel García', 333], borlas: [['Sonia Martínez García', 360], ['Laura González Arquero', 361]] },
    { anio: 2030, estandarte: ['José Luis López López', 336], borlas: [['José Carlos Mejía Díaz', 363], ['Julián Martínez García', 372]] }
  ],
  videos: [
    Object.assign(yt('lqaxZCBHB5c'), { titulo: 'Vídeo resumen del Vítor 2026' }),
    Object.assign(yt('ltTSXch6Tco'), { titulo: 'Noche del Vítor 2026: salida y procesión' }),
    Object.assign(yt('VJQQZnIfcqI'), { titulo: 'Entrega del estandarte 2026' }),
    Object.assign(yt('q-UasvusUSE'), { titulo: 'Misa mayor 2026' }),
    Object.assign(yt('WYQ6fHJsk4I'), { titulo: 'Ofrenda de flores 2026' }),
    Object.assign(yt('CVkXGX2Lhzg'), { titulo: 'Última novena 2026' }),
    Object.assign(yt('dnRQx11gNcw'), { titulo: 'Coronación de damas y reinas 2026' }),
    Object.assign(yt('eKgh76y9yM4'), { titulo: 'Pregón 2026' }),
    Object.assign(yt('4djF8cUYq5M'), { titulo: 'Primera novena 2026' }),
    Object.assign(yt('XKv0YyhvXV4'), { titulo: 'Misa en recuerdo de los horcajeños 2026' }),
    Object.assign(yt('wJkuidyJ5_I'), { titulo: 'El Vítor, Fiesta de Interés Turístico Nacional' })
  ]
};
})();
