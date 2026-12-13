/*! © Noche de El Vítor — Todos los derechos reservados. Prohibida su copia o reutilización. nochedelvitor.es */
// Fichas de los puntos clave del recorrido, resumidas de la web municipal de Patrimonio
// (https://patrimonio.horcajodesantiago.es). La clave es el nombre del marcador en datos.js.
// Las fotos se cargan de esa web; con «node descargar-imagenes.js» se copian a img/.
(function () {
const W = 'https://patrimonio.horcajodesantiago.es/';
const F = (window.VITOR_PROXY || (x => x))(W + 'wp-content/uploads/2025/09/');   // imágenes: por el dominio propio si lo hay
window.VITOR_PATRIMONIO = {
  'Iglesia – Puerta del Sol': {
    titulo: 'Iglesia de la Inmaculada Concepción',
    resumen: 'El templo que preside el pueblo y donde empieza y termina el Vítor. Cada 7 de diciembre abre sus puertas de par en par para venerar a la Inmaculada.',
    datos: [['Construcción', '1515 a principios del siglo XVII'], ['Estilo', 'Gótico tardío y renacentista'], ['Protección', 'Bien de Interés Cultural desde 2017']],
    secciones: [
      ['La Puerta del Sol', 'Es la portada sur, de estilo plateresco: arco de medio punto, San Pedro y San Pablo en las pilastras y una hornacina con la Inmaculada bajo un frontón. Junto a ella esperan los caballeros a caballo para recibir el estandarte.'],
      ['Historia', 'La empezaron en 1515 los maestros García de Hermosa y Juan de Hornedo. La reformó Francisco de Luna y la terminaron a comienzos del siglo XVII Toribio y Gabriel del Hornedo. La torre cuadrada tiene cuatro cuerpos con campanario y chapitel.'],
      ['Por dentro', 'Planta de cruz latina con una sola nave de tres tramos y bóvedas estrelladas. Al fondo, un coro alto sobre columnas de piedra; en el crucero, una cúpula de tracería.']
    ],
    fotos: [F + 'iglesia-de-la-inmaculada-concepcion-1-e1757144082709-800x720.jpg', F + 'Inmaculadaconcepciondehorcajodesantiago4-1.jpeg', F + 'Inmaculadaconcepciondehorcajodesantiago1.jpeg'],
    web: W + 'iglesia-de-la-inmaculada-concepcion-2/'
  },
  'Ermita de San Sebastián y cuevas del Santo': {
    titulo: 'Ermita de San Sebastián',
    resumen: 'Nació de una promesa: en el siglo XVI el pueblo se libró de la peste y juró honrar siempre a San Sebastián. Esa promesa, el Voto de Villa, se sigue cumpliendo.',
    datos: [['Origen', 'Siglo XVI (1537)'], ['Retablo', 'Barroco, de 1712 a 1717'], ['Fiesta', '19, 20 y 21 de enero']],
    secciones: [
      ['Historia', 'La imagen original se destruyó en 1936 y la actual llegó de los talleres de Olot (Girona). En 1984 todo el pueblo colaboró para rehacer techos y muros y levantar la torre con la campana.'],
      ['Arte', 'Es de piedra, con una sola nave y cabecera poligonal cubierta con techumbre de madera. Guarda un relicario con una reliquia del santo, al que la imagen muestra joven, atado a un árbol y con flechas.'],
      ['Fiesta', 'Vísperas con música, hogueras, migas y fuegos artificiales; procesiones el 19 y el 20, y misa por los difuntos el 21. Ese día se hacen las tortillas de San Sebastián, sin carne, solas o con chocolate.']
    ],
    fotos: [F + 'Ermita-de-San-Sebastian-Horcajo-de-Santiago-1.png', F + 'Ermita-de-San-Sebastian-Horcajo-de-Santiago-6.jpg', F + 'Ermita-de-San-Sebastian-Horcajo-de-Santiago-3.jpg'],
    web: W + 'ermita-de-san-sebastian-horcajo-de-santiago/'
  },
  'Ermita de Santa Ana': {
    titulo: 'Ermita de Santa Ana',
    resumen: 'La ermita del barrio del Congo, en el norte del pueblo. Ocupa el lugar de una construcción del siglo XV, prueba de lo antigua que es la devoción a Santa Ana.',
    datos: [['Origen', 'Siglo XVI, sobre un templo del XV'], ['Imagen', 'Santa Ana con la Virgen Niña, hacia 1700'], ['Fiesta', '25 y 26 de julio']],
    secciones: [
      ['La imagen', 'La talla barroca es obra de Juan Pablo de Estrada, el Maestro de Horcajo. Se llevó a Cuenca durante la Guerra Civil y volvió en 2010, tras más de setenta años fuera. Su retablo gótico sigue en el Seminario de Cuenca y los vecinos reclaman que vuelva.'],
      ['El edificio', 'Conserva la planta rectangular de la ermita original de tapial y cimientos de piedra. Los vecinos la reformaron con su trabajo en los años sesenta y ochenta.'],
      ['Fiesta', 'Santa Ana y Santiago Apóstol: triduo, misas, procesión, verbena, rifas, panecillos bendecidos y fuegos artificiales. Lo recaudado se dedica a cuidar la ermita.']
    ],
    fotos: [F + 'ermita-de-Santa-Ana-Horcajo-de-Santiago-6.jpg', F + 'ermita-de-Santa-Ana-Horcajo-de-Santiago-3-e1757185718822-1000x720.jpeg', F + 'ermita-de-Santa-Ana-Horcajo-de-Santiago-4.jpg'],
    web: W + 'ermita-de-santa-ana-horcajo-de-santiago/'
  },
  'Ermita de Nuestra Señora del Carmen': {
    titulo: 'Ermita de Nuestra Señora del Carmen',
    resumen: 'En el barrio del Arrabal. Por fuera es sencilla; por dentro sorprende con un interior barroco.',
    datos: [['Origen', 'Principios del siglo XVII (citada en 1611)'], ['Estilo', 'Fachada sobria, interior barroco'], ['Fiesta', 'Fin de semana más cercano al 16 de julio']],
    secciones: [
      ['Historia', 'La levantaron los herederos de Ana Orea, que ya la cita en su testamento de 1611. Vuelve a aparecer en documentos de 1695 y 1720, cuando el Arrabal crecía a su alrededor.'],
      ['Por dentro', 'Una sola nave de tres tramos cubierta con bóveda de cañón y lunetos decorados, sobre pilastras y arcos fajones.'],
      ['Fiesta', 'Novenarios a primeros de julio; salve el sábado por la noche con pasacalles, fuegos y verbena; misa y procesión el domingo por el Arrabal, y misa de difuntos el lunes. Las capillas itinerantes llevan la Virgen de casa en casa.']
    ],
    fotos: [F + 'ermita-nuestra-senora-del-carmen-horcajo-de-santiago-7-e1757232800118-608x551.jpg', F + 'ermita-nuestra-senora-del-carmen-horcajo-de-santiago-9.jpg', F + 'ermita-nuestra-senora-del-carmen-horcajo-de-santiago-1.jpg'],
    web: W + 'ermita-de-ntra-sra-del-carmen-horcajo-de-santiago/'
  },
  'Ermita de Nuestra Señora del Rosario': {
    titulo: 'Ermita de Nuestra Señora del Rosario',
    resumen: 'La ermita de la entrada de la villa y la última parada antes de volver a la iglesia.',
    datos: [['Primeras noticias', '1558, y como ermita en 1587'], ['Edificio actual', 'Siglo XVII, estilo posherreriano'], ['Fiesta', 'Segundo fin de semana de agosto y 7 de octubre']],
    secciones: [
      ['Por dentro', 'Una nave en cruz latina con bóveda de cañón y lunetos, y una cúpula sobre pechinas en el crucero. Los muros son de mampostería con esquinas de sillar y el camarín tiene una reja de hierro forjado con motivos vegetales.'],
      ['Historia', 'En 1604 los visitadores mandaron adornar la ermita del Rosario que está a la entrada de la villa. La Cofradía del Rosario se fundó en 1727.'],
      ['Fiesta', 'En agosto, salve el sábado por la noche, fuegos, verbena con zurra y frutos secos, y procesión el domingo por el barrio. El 7 de octubre se celebra la fiesta litúrgica, más solemne.']
    ],
    fotos: [F + 'ermita-nuestra-senora-del-rosario-horcajo-de-santiago-9.jpg', F + 'ermita-nuestra-senora-del-rosario-horcajo-de-santiago-2.jpg', F + 'ermita-nuestra-senora-del-rosario-horcajo-de-santiago-10.png'],
    web: W + 'ermita-de-ntra-sra-del-rosario-horcajo-de-santiago/'
  },
  'Hospital de Pobres': {
    titulo: 'Casa Museo El Vítor',
    resumen: 'El antiguo Hospital de Pobres de la Orden de Santiago, del siglo XVI, convertido en el museo de la fiesta y de las costumbres del pueblo.',
    datos: [['Edificio', 'Siglo XVI, casona manchega con patio porticado'], ['Museo', 'Inaugurado en diciembre de 2021'], ['Planta alta', 'Dedicada al Vítor']],
    secciones: [
      ['El Vítor en el museo', 'La planta alta recorre la fiesta: la cuadra de los caballos del Vítor, los estandartes y ornamentos y una sala dedicada a la noche del Vítor.'],
      ['Planta baja', 'Oficina de turismo, personajes ilustres, trajes típicos, la casa horcajeña, la tierra de sabor y de labor, la cuadra, la cueva y el patio.']
    ],
    fotos: [F + 'antiguo-hospital-de-la-orden-de-santiago_1-e1691868471669.jpg', F + '262784375_4659293924106801_3471014541187895701_n-768x512-1.jpg', F + 'hospital-pobres-300x300-1.png'],
    web: W + 'casa-museo-el-vitor/'
  }
};
})();
