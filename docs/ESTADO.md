# Estado del proyecto

A 29 de diciembre de 2026. La web pública está en https://openterminal.eu.

OpenTerminal está en **beta**.

## Qué hay

Lo que se ha añadido cada día está en [Novedades](wiki/es/novedades.md). La última versión con etiqueta es la 1.8.0, del 30 de diciembre.

- Editor de planos en relieve, con catálogo, distancias y doce planos para empezar.
- Terminales de hasta 7 km, con muelles en cualquier ángulo, hasta cuatro puertas y bloques manuales, semiautomáticos y automáticos.
- Hasta doce pre-gates, con el recorrido de los camiones de cada puerta, y calles que llegan de cruce a cruce.
- Diez tipos de puerta, elegidos con un dibujo de cada uno.
- Treinta y un formatos de edificio, con su calle desde la carretera del puerto.
- Simulación de nueve incidentes el día y a la hora que se elijan, con su línea de tiempo, lo que cuestan y el reparto del trabajo entre las grúas que quedan.
- Línea temporal para ver en 3D las últimas 24 horas.
- Demo con el trazado de una terminal real de Róterdam.
- Treinta y seis modelos reales de portacontenedores, y los cascos y chimeneas de ocho navieras.
- Camiones, shuttles o AGV entre el muelle y el patio, y puerta con intercambio.
- Contenedores de 20, 40 y 45 pies mezclados en bloques, barcos, camiones y trenes.
- Reefers con sus tomas y mercancías peligrosas con su clase IMO.
- Terminal ferroviaria de hasta diez vías, con once locomotoras de siete operadores.
- Lista de trenes esperados, con su posición y su hora de llegada.
- Berthing con los próximos 30 días y las STS de cada barco, la carga del barco en 3D y pruebas de retrasos y averías.
- Señal GPS de cada máquina y posiciones de fuera con el tipo, el rumbo y la carga.
- Lectura de COPRAR, COARRI, CODECO y BAPLIE, de CSV y JSON, y de la base de datos del TOS con un usuario sin permiso de escritura.
- Avisos de las órdenes del TOS que no cuadran con el plano o entre sí.
- Histórico de órdenes en PostgreSQL. El `history.db` de la 1.1.0 no se importa.
- Aplicación, web y wiki en español e inglés.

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

- Las STS no alcanzan todas las filas de los buques más anchos.
- Los colores de cascos y locomotoras son aproximados.
- Las amarras aparecen y desaparecen de golpe al atracar y al zarpar.
- En la escena, cada STS trabaja toda la estancia en la misma bahía.
