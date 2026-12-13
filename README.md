# Noche de El Vítor 🐎

App web colaborativa para seguir en tiempo real la procesión nocturna de **El Vítor** en Horcajo de Santiago (Cuenca), la noche del 7 al 8 de diciembre.

🌐 **Web:** [nochedelvitor.es](https://nochedelvitor.es) · 📸 **Instagram:** [@nochedelvitor](https://instagram.com/nochedelvitor)

---

## ¿Qué problema resuelve?

La procesión de El Vítor no tiene horario: se sabe cuándo empieza la Salve, pero no cuándo sale el estandarte, por dónde va en cada momento ni cuándo llegará a cada ermita. El recorrido dura toda la noche y hay mucha gente alrededor de los caballos.

Esta app permite que **los propios vecinos y visitantes** informen de por dónde va la procesión y que todos lo vean en un mapa.

## Funciones

- **Mapa en directo** con la iglesia, las ermitas (Niño del Remedio, San Sebastián, Santa Ana, El Carmen y El Rosario) y los bares y restaurantes.
- **Avisos colaborativos por zona**: la posición del estandarte se confirma cuando coinciden suficientes avisos en poco tiempo y poco espacio, y se estima de forma continua según el ritmo real de la procesión.
- **Fotos geolocalizadas** que aparecen como miniaturas en el mapa.
- **Moderación**: filtros automáticos de contenido, denuncias y panel de moderador con confirmación manual de los momentos clave.
- **Peñas**: alta con logotipo, álbum propio de fotos, collage descargable y diploma para quienes completan el recorrido.
- **Mapa de calor** de avisos y fotos.
- **Cuenta atrás** hasta la próxima Salve.

## Uso real

- **Edición 2026** (7 y 8 de diciembre): primera edición en funcionamiento durante toda la procesión, con avisos y fotos de los asistentes.
- Antes se hizo un ensayo general con voluntarios para ajustar los criterios de confirmación.
- Los aprendizajes sobre el recorrido (doble paso cerca de El Carmen, velocidad media de la procesión, baja participación de madrugada…) están documentados para mejorar el cálculo de posición en próximas ediciones.

## Tecnología

- HTML, CSS y JavaScript sin frameworks
- [Supabase](https://supabase.com) para la base de datos en tiempo real, el almacenamiento de fotos y los avisos
- Publicada con GitHub Pages y el dominio `nochedelvitor.es`

## Estado y hoja de ruta

El proyecto está **mantenido activamente** y en preparación para la edición de 2027:

- [ ] Narrativa del recorrido por tramos
- [ ] Modo «Voy con el estandarte» (posición automática de quien acompaña la procesión)
- [ ] Mapa de calor de móviles conectados
- [ ] Burbujas que muestran quién está avisando, para fomentar la participación

## Contacto

Para incidencias, sugerencias o retirada de fotos: **elvitor.horcajo@gmail.com**
También puedes abrir un *issue* en este repositorio.

## Licencia

El código se publica bajo la [licencia MIT](LICENSE).
Las fotografías y contenidos de la fiesta pertenecen a sus autores y **no** están incluidos en esa licencia.

---

© 2026 Noche de El Vítor · Desarrollo: AMD
