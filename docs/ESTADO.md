# Estado del proyecto

A 22 de diciembre de 2026. La web pública está en https://openterminal.eu.

OpenTerminal está en **beta**.

## Qué hay en la 1.1.0

- Farolas en los viales.
- Buques basados en clases reales, con naviera en el casco y plano de carga propio.
- Puerta de camiones con más caudal, dos carriles interiores y lectura automática.
- Lectura de COPRAR, COARRI, CODECO y BAPLIE, además de CSV y JSON.
- Web nueva con el plano interactivo y Plano 2D con el mismo dibujo.
- Seis cabinas de camión, locomotoras 333.3 y 335, y maniobra de la locomotora para salir en cabeza.
- Entorno nuevo: montaña, cabo con faro, explanadas con uso, Autoridad Portuaria y letreros con icono.
- Menú con cuatro opciones (cinco en la app). La cámara va a lo que se pulsa (grúa, barco, camión, tren o puerta) y lo sigue. Encuadres nuevos, logo OT (la T es la grúa y la O, el contenedor) y favicon.
- Buques que zarpan y atracan con remolcadores y con toda su carga. Los remolcadores tienen su pontón en el costado oeste.

## Qué se ha añadido después

Está en `main` y en la demo, sin etiqueta de versión todavía.

- Editor de planos: calles, bloques, edificios, buques y vías, con sus metros y m². Cada bloque puede ser manual, semiautomático o automático.
- Interfaz, web y wiki en español e inglés.
- Berthing, buscador de contenedores y tres buques con un plan de atraques semanal.
- Las plumas de las STS suben para que el buque entre o salga. Los tirantes se pliegan junto a la pluma.
- Lectura directa de la base de datos del TOS, también PostgreSQL, con un usuario sin permiso de escritura.
- El histórico de órdenes se guarda en PostgreSQL. Ya no se usa SQLite, y el `history.db` de la 1.1.0 no se importa.

## Integración con un TOS

- No se ha probado con ningún TOS real. BAPLIE solo se ha probado con archivos ficticios.
- Límites actuales: 20.000 órdenes a la vez y 10 MB por archivo.
- El conector carga por su cuenta los archivos de una carpeta, con una plantilla de columnas por TOS. La guía está en [TOS.md](TOS.md).
- Al llenarse la lista del conector salen las órdenes en estado Completada o Anulada. Los contenedores de un BAPLIE no tienen estado, así que se quedan hasta reiniciar. Falta decidir cuándo quitarlos.

## Barcos reales

- La aplicación instalada cuadra el listado de escalas con las posiciones AIS y las enseña en **Barcos** y en el 3D. La guía está en [BARCOS.md](BARCOS.md). La demo pública no lo lleva.
- Probado con datos reales de Vuosaari, en Helsinki. El lector de Open Waters AIS se ha probado con respuestas reales de Algeciras y Valencia guardadas en disco. Falta probarlo con un receptor AIS-catcher de verdad, con una clave de AISHub y repetir la prueba de Open Waters en enero, sin aisstream.io.
- Con AIS, el patio, la puerta y el tren siguen simulados y las STS están paradas. Falta moverlas con los datos del TOS.
- Las escalas y las horas de atraque se pierden al reiniciar el conector.

## Pendiente de revisar

- Rendimiento con buques de 400 m en una tarjeta gráfica real.
- Las STS no alcanzan todas las filas de los buques más anchos.
- Los colores de cascos y locomotoras son aproximados.
- Las amarras aparecen y desaparecen de golpe al atracar y al zarpar.
- Los contenedores de los bloques de camiones de calle se van de golpe cada cinco turnos.
- Cada escala descarga tantos contenedores como carga, y las STS trabajan toda la estancia en la misma bahía.
