# Estado del proyecto

A 22 de diciembre de 2026. La web pública está en https://openterminal.eu.

## Ramas

| Rama | Contenido |
| --- | --- |
| `main` | El código actual, con el movimiento nuevo de las RTG. Todavía no está publicado |
| `proxima` | Lo anterior más los cambios de la lista siguiente. Tampoco está publicado |

## Qué añade `proxima`

- Farolas en los viales.
- Buques basados en clases reales, con naviera en el casco y plano de carga propio.
- Puerta de camiones con más caudal, dos carriles interiores y lectura automática.
- Lectura de COPRAR, COARRI, CODECO y BAPLIE, además de CSV y JSON.
- Web nueva con el plano interactivo y Plano 2D con el mismo dibujo.
- Seis cabinas de camión, locomotoras 333.3 y 335, y maniobra de la locomotora para salir en cabeza.
- Entorno nuevo: montaña, cabo con faro, explanadas con uso, Autoridad Portuaria y letreros con icono.
- Buques que zarpan y atracan con remolcadores y con toda su carga.
- Barra con ocho vistas, encuadres nuevos, logo de la grúa de muelle y favicon.

## Integración con un TOS

- No se ha probado con ningún TOS real. BAPLIE solo se ha probado con archivos ficticios.
- Límites actuales: 20.000 órdenes a la vez y 10 MB por archivo.
- El conector carga por su cuenta los archivos de una carpeta, con una plantilla de columnas por TOS. La guía está en [TOS.md](TOS.md).
- Al llenarse la lista del conector salen las órdenes en estado Completada o Anulada. Los contenedores de un BAPLIE no tienen estado, así que se quedan hasta reiniciar. Falta decidir cuándo quitarlos.

## Pendiente de revisar

- Rendimiento con buques de 400 m en una tarjeta gráfica real.
- Las STS no alcanzan todas las filas de los buques más anchos.
- Los colores de cascos y locomotoras son aproximados.
- Las amarras y los contenedores del bloque se reponen de golpe entre escalas.
- Con el relevo de buques, cada STS baja de 24 a unos 13 movimientos por hora de media.
