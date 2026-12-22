# Conectar un TOS

El TOS deja sus exportaciones en una carpeta y OpenTerminal las carga por su cuenta. OpenTerminal no escribe en el TOS.

Está probado con ficheros de ejemplo y todavía no con un TOS real. La conexión es de la aplicación instalada: la demo no la trae.

## Qué se ve

- Las órdenes salen en **Movimientos**, en la pestaña **TOS**, con su estado.
- Al pulsar una orden se marca en el plano dónde está.
- El listado de escalas llena el [plan de atraques](atraques.md).
- Los cambios de cada orden quedan en el [histórico](movimientos.md).

Las grúas y los camiones del 3D no siguen esas órdenes. Su movimiento es simulado.

## Qué pedir al administrador del TOS

Copias automáticas de estos ficheros, cada vez que cambien:

1. COARRI y CODECO, en EDIFACT D.95B o D.00B.
2. Los COPRAR que envían las navieras, en D.95B o D.00B.
3. El BAPLIE de cada escala, en D.95B (2.2) o D.13B (3.1).
4. Un listado de órdenes en CSV o JSON, con número de orden, contenedor, origen y destino. Mejor si trae también tipo, equipo, estado, naviera y buque.
5. Un listado completo de escalas en CSV o JSON, con buque, IMO, MMSI, ETA, ETD, muelle y bolardos.

No hace falta todo. Cada fichero aporta una parte:

| Fichero | Qué se ve |
| --- | --- |
| COPRAR | Contenedores por cargar y descargar |
| COARRI | Cargas y descargas hechas |
| CODECO | Entradas y salidas por la puerta |
| BAPLIE | Contenedores a bordo y su celda |
| Listado de órdenes | Posición en el patio, equipo y estado |
| Listado de escalas | Barcos esperados, con su hora y su muelle |

Los mensajes EDIFACT no traen la posición en el patio. Para ver los movimientos entre bloques hace falta el listado de órdenes. Los campos y los límites están en [Ficheros](ficheros.md).

## Los nombres de los bloques

Cada bloque del plano tiene que llamarse igual que en el TOS. Si no, la orden sale en la lista y no se puede situar.

La posición se busca por el principio del texto. Con un bloque llamado `A03` valen `A03`, `A03-008-03-04` y `A03.08.03`.

## Navis N4 (Kaleris)

- Pide COARRI, CODECO y BAPLIE de salida, copia de los COPRAR recibidos y una lista de órdenes.
- N4 exporta sus listas a CSV o a Excel. Elige CSV: los libros de Excel no se leen.
- Las columnas cambian con cada lista. Guarda la [plantilla](ficheros.md#si-tus-columnas-se-llaman-de-otra-manera) con un fichero tuyo y no las cambies después.
- El mensaje 322 es de otra norma, ANSI X12, y no se lee.

## OPUS Terminal (CyberLogitec)

- Pide los cuatro mensajes EDIFACT y la lista de órdenes en CSV.
- OPUS Terminal M, la versión para terminales polivalentes, tiene envíos programados por FTP. Pregunta si sirven para dejar los ficheros en la carpeta.
- No hay documentación pública de las columnas de sus listados. Pregúntalo a tu administrador o a CyberLogitec.

## CATOS (Total Soft Bank)

- Pide los cuatro mensajes EDIFACT y la lista de órdenes en CSV.
- No hay documentación pública de las versiones de los mensajes ni de las columnas. Pregúntalo a tu administrador o a Total Soft Bank.

## Leer la base de datos

Si los ficheros llegan tarde o no traen la posición del patio, OpenTerminal puede leer una base PostgreSQL, Oracle, SQL Server, MySQL o MariaDB con un usuario de solo lectura. Mejor si es una réplica y no la base de producción.

Se ha probado con PostgreSQL y MariaDB, con datos inventados. Oracle y SQL Server están sin probar. Para prepararlo, escribe a [hello@openterminal.eu](mailto:hello@openterminal.eu).
