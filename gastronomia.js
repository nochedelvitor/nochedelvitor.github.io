/*! © Noche de El Vítor — Todos los derechos reservados. Prohibida su copia o reutilización. nochedelvitor.es */
// Recetas de la fiesta y bares y restaurantes de Horcajo de Santiago.
(function () {
const P = 'https://patrimonio.horcajodesantiago.es/';
window.VITOR_SABORES = [
  {
    id: 'pipirrana', grupo: 'fiesta', nombre: 'Pipirrana horcajeña', cuando: 'Cena del 7 de diciembre', foto: 'img/pipirrana.jpg',
    texto: 'Un guiso, no una ensalada: el quitafríos que se cena la noche del Vítor para aguantar la helada acompañando al estandarte. No se sirve en los bares; se prepara en casa la víspera o la misma mañana del 7.',
    raciones: '4 personas', tiempo: '1 hora y 5 minutos',
    receta: {
      ingredientes: ['1 perdiz (o cualquier otra ave)', '1 codorniz', '1 muslo de pollo', '1 codillo de cerdo', '4 chorizos (uno por persona)', '100 g de jamón serrano', '100 g de bacalao salado, en un trozo', '200 g de champiñones', '200 g de setas de cardo', '4 patatas medianas', '10 o 12 tomates secos', '3 cabezas de ajo', '½ cucharada de comino en grano', '1 cucharadita de pimienta negra en grano', '2 guindillas cayena (opcional)', 'Sal y agua'],
      pasos: [
        'Pela las patatas y cáscalas en tres trozos. Limpia los champiñones y las setas con un paño húmedo y córtalos grandes.',
        'Pon en una olla exprés todo menos las patatas, las cayenas, el comino y la sal. El bacalao va entero y sin desalar, solo enjuagado para quitarle la sal de fuera. Cubre con agua dos dedos por encima y, cuando hierva, cuenta 30 minutos.',
        'Abre la olla, prueba de sal y echa las patatas. Cuécelas destapadas a fuego medio unos 10 minutos.',
        'Maja en el mortero un trozo de patata cocida, media cabeza de ajo, un par de tomates secos y una pizca de comino. Si la quieres picante, añade aquí las cayenas.',
        'Echa el majado a la olla y deja hervir 5 minutos más. Si el caldo queda claro, maja un poco más de patata para espesarlo.',
        'Saca las carnes y los ajos, corta el chorizo en rodajas y desmenuza las aves y el codillo. Devuélvelo todo al guiso, mezcla y sirve.'
      ],
      consejo: 'Quien la hace de toda la vida no desala ni el bacalao ni el jamón. Si temes que quede salada, desálalos antes y sala al gusto. En algunas casas se sirve en dos vuelcos: primero el caldo con rebanadas de pan duro y después lo demás.'
    },
    fuente: [['El Español, Cocinillas (Inma Garrido, 2021)', 'https://www.elespanol.com/cocinillas/recetas/carne/20211207/pipirrana-horcajena-receta-guiso-manchego-quitafrios-diciembre/1002531796796_30.html'], ['Ayuntamiento de Horcajo de Santiago', 'https://horcajodesantiago.dipucuenca.es/index.php/shortcodes/accordion']]
  },
  {
    id: 'rosquillo', grupo: 'fiesta', nombre: 'Rosquillos del Vítor', cuando: 'Del 7 al 9 de diciembre', foto: 'img/rosquillos.jpg',
    texto: 'El dulce de la fiesta. Se hacen en las casas del pueblo con recetas que pasan de generación en generación, y cada familia guarda la suya.',
    caracteristicas: [
      ['Ocasión', 'Son típicos de las fiestas del Vítor, en honor a la Inmaculada Concepción, del 7 al 9 de diciembre: una de las celebraciones más queridas y concurridas de Horcajo.'],
      ['Elaboración artesanal', 'Se hacen de forma tradicional en las casas, pasando la receta de generación en generación, a menudo con su característico repulgo.'],
      ['Textura y sabor', 'Dulces y de textura densa o arenosa. Ideales con un buen chorro de anís o mistela, o para mojar en la leche.']
    ],
    receta: {
      ingredientes: ['Harina (a veces refrita en aceite muy caliente)', 'Aceite de oliva', 'Aguardiente o anís', 'Raspadura de limón', 'Azúcar'],
      sinCantidades: 'Las cantidades y el punto los pone cada casa.',
      pasos: null
    },
    fuente: [['Wikipedia: Horcajo de Santiago', 'https://es.wikipedia.org/wiki/Horcajo_de_Santiago'], ['España en Fiestas', 'https://xn--espaaenfiestas-tnb.es/fiestas-espa%C3%B1a/fiestas-castilla-mancha/fiestas-provincia-cuenca/fiestas-horcajo-santiago/fiesta-v%C3%ADtor-horcajo-santiago.html'], ['Rutas Hispanas', 'http://www.rutashispanas.es/castillalamancha/vitor.htm'], ['Rosquillos de aguardiente de Horcajo (Facebook)', 'https://www.facebook.com/100057463607418/posts/nuestros-rosquillos-de-aguardiente-t%C3%ADpicos-en-horcajo-de-santiago-y-conocidos-co/1905017119578857/'], ['Casa Museo El Vítor', P + 'casa-museo-el-vitor/casa-museo-noche-de-vitor/']]
  }
];

// Bares y restaurantes (posición tomada de Google Maps). Horario: por día de la semana (0 = domingo … 6 = sábado), tramos [abre, cierra] en horas
// decimales; 24 = medianoche. Un día que no aparece está cerrado. horario: null = sin horario conocido.
// Durante el Vítor la app no calcula si están abiertos: muestra «Horario especial».
const L = (de, a) => [de, a];
const dias = (lista, tramos) => Object.fromEntries(lista.map(d => [d, tramos]));
window.VITOR_LOCALES = [
  { nombre: 'Calimero Restaurante', lat: 39.8442465, lon: -2.9987219, direccion: 'Calle de Ángela Rosa de Silva, 1', tipo: 'Cocina mediterránea y casera',
    detalle: 'Costillas asadas, pisto manchego con huevo, bacalao al pil-pil y menú del día.',
    horarioTxt: ['Lunes a jueves, de 7:00 a 18:00', 'Viernes, de 7:00 a 00:00', 'Sábados, de 8:30 a 00:00'],
    horario: Object.assign(dias([1, 2, 3, 4], [L(7, 18)]), { 5: [L(7, 24)], 6: [L(8.5, 24)] }),
    web: ['Facebook', 'https://www.facebook.com/restaurantecalimero/?locale=es_ES'] },
  { nombre: 'Quo-Vadis', lat: 39.8448853, lon: -2.9997194, direccion: 'Calle Santa Ana, 10', tipo: 'Comida casera, tapas y menú del día',
    detalle: 'Pimientos del piquillo y carnes a la brasa.',
    horarioTxt: ['Martes a domingo, de 8:00 a 00:00'],
    horario: dias([2, 3, 4, 5, 6, 0], [L(8, 24)]) },
  { nombre: 'El Pilar Bar Cafetería', lat: 39.8418444, lon: -3.0000422, direccion: 'Calle Melchor Cano, 10', tipo: 'Bar de tapas',
    detalle: 'Ambiente acogedor para tomar algo y picar pinchos.',
    horarioTxt: ['Martes a sábado, de 9:00 a 00:00'],
    horario: dias([2, 3, 4, 5, 6], [L(9, 24)]) },
  { nombre: 'HM Döner Kebab Pizzería', lat: 39.8409592, lon: -2.9993195, direccion: 'Calle Alonso de Céspedes, 9', tipo: 'Comida rápida',
    detalle: 'Pizzas y kebab.',
    horarioTxt: ['Todos los días, de 12:00 a 16:00 y de 18:00 a 00:00'],
    horario: dias([0, 1, 2, 3, 4, 5, 6], [L(12, 16), L(18, 24)]) },
  { nombre: 'Churrería Cafetería El Vítor', lat: 39.8408354, lon: -2.9990543, direccion: 'Calle Alonso de Céspedes, 11', tipo: 'Desayunos, porras y chocolate',
    detalle: 'Para entrar en calor tras la noche del Vítor.',
    horarioTxt: ['Martes a domingo, de 6:00 a 12:30'],
    horario: dias([2, 3, 4, 5, 6, 0], [L(6, 12.5)]) },
  { nombre: 'Bar El Hogar', lat: 39.8410797, lon: -2.9978199, direccion: 'Calle Carmen, 18', tipo: 'Bar de la Asociación «El Caño»',
    detalle: 'Opciones informales y hamburguesas.',
    horarioTxt: ['Todos los días, de 10:00 a 19:00'],
    horario: dias([0, 1, 2, 3, 4, 5, 6], [L(10, 19)]) },
  { nombre: 'Meris', nuevo: true, direccion: 'Av. Castilla-La Mancha, 11', lat: 39.838899, lon: -3.0000544, tipo: 'Bar',
    detalle: 'Acaba de abrir sus puertas. Aún no aparece en Google Maps.',
    horarioTxt: ['Horario por confirmar'],
    horario: null },
  { nombre: 'Bar El Cerrillo', nuevo: true, direccion: 'Calle Ramón y Cajal, 2', lat: 39.8424253, lon: -2.9976393, tipo: 'Bar',
    detalle: 'Desayunos, vermú y la buena compañía. Reciente apertura.',
    horarioTxt: ['Consultar horario'],
    horario: null }
];
})();
