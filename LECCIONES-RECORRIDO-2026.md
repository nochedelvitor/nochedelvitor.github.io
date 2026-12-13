# Lecciones del recorrido · El Vítor


---

## Plan para la versión 2027 (añadido 13-12-2026)

Base: la app de 2026 (motor de posición probado) + la "Plantilla de Tramos" (PDF de Antonio, 13-12-2026) + ideas del prompt de arquitectura. Nada de esto se toca en la app en espera; es para 2027.

### Nivel 1 — Sin coste, reutilizando lo que ya hay (recomendado)
- **Narrativa por tramo** en los popups del mapa y en una guía del recorrido (textos del PDF).
- **Perfil de velocidad por tramo** para afinar el motor (que el estandarte avance de forma realista cuando hay pocos avisos, en vez de una única velocidad media).
- **Puntos delicados ya conocidos**: doble paso por el Carmen; final muy lento Isabel la Católica/Cerrillo; subida a pie por las escaleras de Cuevas del Boleo.

### Nivel 2 — Solo versión oficial con Ayuntamiento y presupuesto
- **Validación por IA** de cada foto (detectar estandarte, caballeros, etc.) usando las "pistas visuales" por tramo del PDF. Coste: modelo de visión en la nube + servidor; no cabe en el alojamiento gratuito.
- **EXIF forense** anti-WhatsApp, pero SOLO como refuerzo cuando exista, nunca como filtro obligatorio (si no, rechazaría muchas fotos buenas; recordar que en 2026, 246 fotos de peñas llegaron sin GPS). La señal de confianza sigue siendo el **GPS en vivo al tomar la foto**.
- Cuidado con privacidad: menores en fotos, datos del dispositivo, atribución "Avistado por X" con anonimato por defecto.

### Parámetros globales 2026 (referencia del filtro cinemático)
- Distancia ≈ 7,5 km. Duración ≈ 22 h 42 min. Velocidad media ≈ 6,4 m/min (contando paradas). Tolerancia propuesta ±40%. Parada ≈ 30 min en cada ermita.

### Tramos del recorrido (resumen de la Plantilla de Tramos 2026)
1. **Salida de la iglesia** (día 7): salve a las 20:00 (~3 min); el estandarte sale de la sacristía y permanece 90–120 min; luego cruza a la Puerta del Sol (~150 s) y se entrega al caballero ~21:30/22:00. Interior dorado, brazos en alto.
2. **Puerta del Sol → Ermita del Niño del Remedio** (~4:30/5:00): lenta por iglesia, Cerrillo, Abate Hervás y plaza de España; **fuegos** cerca de la plaza; tras la pólvora más rápida hasta el Museo del Vítor (c/ Carmen) ~00:00; muy lenta por Cantarranas hasta la ermita.
3. **→ Ermita de San Sebastián** (~7:30/8:00): por Cantarranas; **subida a pie e individual por las escaleras de Cuevas del Boleo**; algo más rápida (menos gente).
4. **→ Ermita de Santa Ana** (~9:30/10:00, día 8): **el tramo más rápido**; a veces al paso por Av. Ángela Rosa de Silva.
5. **→ Ermita del Carmen** (~11:00/11:30): rápido pero **doble paso**: pasa por el lado derecho sin parar y da una vuelta (Santa Luciana, Concepción, Corral) antes de volver a la ermita.
6. **→ Ermita del Rosario** (~14:00): tramo corto pero **lento** (mediodía, mucha gente, pasacalle de la banda); fuente de la Barbacana y Alonso de Céspedes.
7. **→ Entrega en la iglesia** (~19:30/20:00): varias partes; carretera de Pozorrubio rápida; c/ Mártires ~16:00; **final muy lento** por Cerrillo, Santísimo e Isabel la Católica; rodea la iglesia hasta la Puerta del Sol, preparan el estandarte y se entrega al portador a pie, que lo mete en la iglesia hasta la sacristía. Fin.

(El PDF completo "Plantilla de Tramos" tiene además las pistas visuales por tramo para la IA y el texto narrativo íntegro para el público.)

---

## Comparación plantilla vs. realidad 2026 (añadido 13-12-2026)

Tiempos reales tomados de las notificaciones que el moderador envió en directo durante la fiesta (tabla `push_cola`), no de los avisos del público.

**Anclajes reales 2026:**
- Salve 20:00 (día 7) · En la puerta 20:04 · Entrega al caballero 21:21.
- Niño del Remedio 02:07 · San Sebastián 05:43 · Santa Ana 08:05 · El Carmen 10:24 · El Rosario 14:11.
- Vuelta a la iglesia (Puerta del Sol) 19:34 · En la sacristía (fin) 20:03 (día 8).
- Duración salida→sacristía ≈ 22 h 42 min (coincide con el parámetro global).

**Plantilla (previsto) vs. real:**
| Punto | Previsto | Real | Dif. |
|---|---|---|---|
| Entrega al caballero | 21:30–22:00 | 21:21 | ~10–40 min antes |
| Niño del Remedio | 04:30–05:00 | 02:07 | ~2 h 30 min antes |
| San Sebastián | 07:30–08:00 | 05:43 | ~2 h antes |
| Santa Ana | 09:30–10:00 | 08:05 | ~1 h 30 min antes |
| El Carmen | 11:00–11:30 | 10:24 | ~1 h antes |
| El Rosario | 14:00 | 14:11 | en punto (+11 min) |
| Entrega en la iglesia | 19:30–20:00 | 19:34 / 20:03 | clavado |

**Conclusión:** la narrativa (el carácter de cada tramo) coincide con la realidad; los **tiempos no**. Este año la procesión fue **más rápida de lo previsto durante la noche** (hasta ~2 h 30 min antes en el Niño del Remedio), el desfase se fue cerrando por la mañana, y desde el Rosario (mediodía) hasta la entrega coincidió casi al minuto. De noche hay poca gente y avanza suelto; el mediodía y la entrega están atados al reloj (~20:00).

**Para 2027 (motor):**
- El perfil de velocidad por tramo debe cargar **más velocidad en los tramos de madrugada** (Remedio, San Sebastián) y mantener lentos el mediodía (Rosario) y el final (Cerrillo/Isabel la Católica).
- Es de noche cuando llegan **menos avisos** del público (2–10 por franja de 15 min en 2026, ninguno marcado "de confianza"): es justo cuando el motor más necesita el perfil para no quedarse clavado.

**Otros factores a tener en cuenta para interpretar los tiempos (añadido 13-12-2026):**
- **Climatología** (lluvia, frío, nevadas): afecta tanto al ritmo de la procesión como a la asistencia y, por tanto, al número de avisos y fotos. Conviene anotar el tiempo que hizo en cada edición junto a los tiempos.
- **Día de la semana en que cae la fiesta** (7–8 dic): si hay días no laborables después, hay más gente —sobre todo al principio— y suele ir más lento en los primeros tramos. 
- Por eso la ventaja de este año (más rápido de noche) puede ser en parte propia de 2026 (clima y calendario), no una regla fija: el perfil de velocidad por tramo debería poder **ajustarse cada año** según el tiempo previsto y el calendario, no quedar clavado a los tiempos de 2026.
