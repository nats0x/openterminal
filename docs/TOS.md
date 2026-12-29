# Conectar tu TOS

El TOS deja sus exportaciones en una carpeta y OpenTerminal las carga por su cuenta. OpenTerminal no escribe en el TOS. Por ahora no se ha probado con ningún TOS real, solo con archivos ficticios.

Para instalarlo en un servidor Linux, dar acceso a otros puestos o leer la base de datos del TOS, sigue [LINUX.md](LINUX.md).

## Puesta en marcha

1. Crea una carpeta a la que llegue el TOS. Puede ser local, compartida en red o el destino de un FTP. OpenTerminal necesita permiso para leer y mover archivos en ella.
2. Copia en ella un listado de órdenes de muestra. Sirve `examples/example.csv`.
3. Arranca el conector con `bun run build` y `bun start`, abre `http://127.0.0.1:8788` y entra en **Poner en marcha** con la clave que sale en la consola. En **Conexión** elige **Carpeta con ficheros** y sigue los pasos: ahí se dice qué columna es cada dato y qué es en el plano cada nombre del TOS.
4. Envía al administrador del TOS el texto del apartado siguiente.

## Qué pedir al administrador del TOS

> Necesitamos que el TOS deje una copia de estos archivos en la carpeta [ruta], de forma automática y cada vez que cambien:
>
> 1. COARRI y CODECO, en EDIFACT D.95B o D.00B.
> 2. Copia de los COPRAR que envían las navieras, en D.95B o D.00B.
> 3. BAPLIE de cada escala, en D.95B (2.2) o D.13B (3.1).
> 4. Un listado de órdenes de trabajo en CSV o JSON, con número de orden, contenedor, posición de origen y posición de destino. Si es posible, también tipo de movimiento, equipo, estado, naviera, buque, código ISO, temperatura de los refrigerados y clase IMDG.
> 5. Un listado completo de escalas en CSV o JSON, cada vez que cambie, con buque, IMO, MMSI, ETA, ETD, muelle y bolardos inicial y final.
>
> Los archivos se mueven a otra carpeta después de leerlos, así que tienen que ser copias. Si la subida puede pararse más de 10 segundos, subid cada archivo con la extensión `.part` y quitádsela al terminar.

No hace falta todo. Cada archivo aporta una parte:

| Archivo | Qué se ve |
| --- | --- |
| COPRAR | Contenedores por cargar y descargar |
| COARRI | Cargas y descargas hechas |
| CODECO | Entradas y salidas por la puerta |
| BAPLIE | Contenedores a bordo y su celda |
| CSV o JSON de órdenes | Posición en el patio, equipo y estado |
| CSV o JSON de escalas | Barcos esperados, con su hora y su muelle |

Los mensajes EDIFACT no traen la posición en el patio. Para ver los movimientos entre bloques hace falta el CSV o el JSON.

SMDG, la organización que mantiene las guías de estos mensajes, [recomienda](https://smdg.org/wp-content/uploads/Recommendations/Recommendation-06-SMDG-Recommended-Messages-v1-20200220.pdf) COARRI, CODECO y COPRAR en D.00B, y BAPLIE en D.13B o D.95B. En esa lista, COARRI, CODECO y BAPLIE los envía la terminal, y COPRAR lo envía la naviera.

Las columnas del listado de escalas, sus horas y cómo ver dónde está cada barco están en [BARCOS.md](BARCOS.md).

## Qué pasa con cada archivo

OpenTerminal espera a que el archivo lleve 10 segundos sin cambiar y después lo lee. No borra ninguno:

| Carpeta | Contenido |
| --- | --- |
| `leidos` | Archivos cargados, con la fecha y la hora delante del nombre |
| `errores` | Archivos que no se han podido cargar, cada uno con un `.txt` que explica el motivo |

Si un archivo tiene un error, no se carga ninguna de sus órdenes. Corrígelo y vuelve a dejarlo en la carpeta. La carpeta `leidos` no se vacía sola. En [LINUX.md](LINUX.md) está cómo borrar cada día los archivos antiguos.

| Motivo | Qué hacer |
| --- | --- |
| Asigna orden, contenedor, origen y destino | Faltan columnas por elegir. Está en el apartado siguiente. Si es un listado de escalas, mira [BARCOS.md](BARCOS.md) |
| No se entiende la hora | Una escala trae una hora con otro formato. Los admitidos están en [BARCOS.md](BARCOS.md) |
| Encajan varias plantillas | Deja solo una de las que se nombran |
| No es un archivo de texto | Es un libro de Excel. Expórtalo como CSV |
| Se esperan cuatro letras y siete cifras | Hay un número de contenedor mal escrito en el registro indicado |
| No se lee… Versiones admitidas | Pide el mensaje en una de las versiones que aparecen |
| No caben más de 20000 órdenes sin terminar | Reinicia el conector para vaciar la lista |

Se ignoran las subcarpetas, los enlaces simbólicos, los archivos vacíos y los nombres temporales, como los que acaban en `.part` o `.tmp`.

## Si tu CSV o tu JSON tiene otras columnas

OpenTerminal reconoce los nombres de columna más habituales en español e inglés. Los demás se eligen en **Poner en marcha**, con un archivo de muestra en la carpeta.

Si arrancas el conector con variables en vez de con el asistente, guarda una plantilla:

1. En **Movimientos**, pulsa **Importar**, abre un archivo de tu TOS y elige qué columna corresponde a cada dato.
2. Pulsa **Exportar mapeo**. Se descarga `mapping.json`.
3. Guárdalo en una carpeta de plantillas con el nombre que quieras, por ejemplo `ordenes-n4.json`.
4. Arranca el conector con las dos carpetas:

   ```sh
   QUAY_FOLDER=/ruta/de/la/carpeta QUAY_MAPPING=/ruta/de/las/plantillas bun start
   ```

Puedes tener varias plantillas. Para cada archivo se usa la que tiene todas sus columnas en él, y si encajan varias, la que aprovecha más. Las plantillas nuevas funcionan sin reiniciar.

## CATOS (Total Soft Bank)

Lo que dice la documentación pública:

- Total Soft Bank indica que en CATOS se pueden recibir pedidos [por EDI](https://www.tsb.co.kr/CATOS) y que está integrado con aduanas y sistemas portuarios de varios países, entre ellos España.
- Una [presentación de la empresa](https://transportevents.com/presentations/Djibouti2019/TotalSoftBank.pdf) incluye EDI entre los módulos de CATOS y menciona Open APIs, sin detallar mensajes ni versiones.
- La terminal CSP Iberian Valencia [indica](https://cspspain.com/en/valencia) que usa Catos y enumera COPRAR, COARRI, CODECO y BAPLIE entre sus mensajes EDIFACT.

Qué pedir: los cuatro mensajes EDIFACT y el listado de órdenes en CSV.

No se ha encontrado documentación pública sobre las versiones de los mensajes, la exportación a CSV ni los nombres de sus columnas. Pregúntalo al administrador o a Total Soft Bank.

## Navis N4 (Kaleris)

Lo que dice la documentación pública:

- Las listas se exportan a CSV o a Excel, según la [guía de N4 de Port Newark](https://pnct.net/content/pdf/PNCTN4%20User%20Guide.pdf), apartado 9. Elige CSV.
- Los informes también pueden salir en CSV, según la [guía de N4 de Lyttelton Port](https://www.lpc.co.nz/wp-content/uploads/2025/07/LPC-SPARCS-N4-4.0-Shipping-Lines-Guide_Jul-25.pdf), apartado Reports.
- Un artículo de Navis de 2016, [reproducido en un blog ajeno a la empresa](http://navisgroup.blogspot.com/2016/03/what-is-navis-doing-to-support-solas-in.html), nombra como mensajes de salida BAPLIE, CODECO, COARRI y 322, y como mensajes de entrada, entre otros, BAPLIE y COPRAR.

Qué pedir: COARRI, CODECO y BAPLIE de salida, copia de los COPRAR recibidos y una lista de órdenes en CSV. El mensaje 322 es de otra norma, ANSI X12, y OpenTerminal no lo lee.

Esas guías describen la exportación a mano. No se ha encontrado documentación pública sobre cómo programarla, ni sobre las columnas de una lista de órdenes de trabajo. Las columnas se pueden cambiar en cada lista, así que guarda la plantilla con un archivo de tu terminal y no las cambies después.

## OPUS Terminal (CyberLogitec)

Lo que dice la documentación pública:

- CyberLogitec [enumera](https://www.cyberlogitec.com/ko/sub/insight/article_view.php?idx=65) BAPLIE, COPARN, COPRAR, COLDLT, CODECO, COARRI, VERMAS y COPINO en el módulo de documentos EDI de OPUS Terminal. El artículo es de 2016.
- El [folleto de OPUS Terminal](https://www.cyberlogitec.com/wp-content/uploads/2018/12/CyberLogitec_OPUS_Terminal_ENG.pdf) reúne planificación, operaciones, EDI e indicadores en la misma plataforma.
- OPUS Terminal M, la versión para terminales polivalentes, [ofrece](https://www.cyberlogitec.com/en/sub/insight/article_view.php?idx=351) REST, SOAP, colas de mensajes y FTP, con subidas y descargas programadas.

Qué pedir: los cuatro mensajes EDIFACT y el listado de órdenes en CSV. Si tienes OPUS Terminal M, pregunta si el envío programado por FTP sirve para dejar los archivos en la carpeta.

No se ha encontrado documentación pública sobre las versiones de los mensajes, la exportación de listados a CSV ni los nombres de sus columnas. Pregúntalo al administrador o a CyberLogitec.

## Límites

- 20.000 órdenes a la vez y 10 MB por archivo.
- Una orden que vuelve a llegar se sustituye, y una que deja de venir en los archivos sigue en la lista. Un COPRAR repetido o corregido no reabre lo que un COARRI del mismo viaje ya había completado.
- Cuando no caben más, salen de la lista las órdenes en estado Completada o Anulada, escrito así. Los contenedores de un BAPLIE no tienen estado y se quedan hasta reiniciar el conector.
- Al reiniciar el conector, la lista empieza vacía y el histórico se conserva. Para recuperar las órdenes, copia de nuevo en la carpeta los últimos archivos de `leidos`.
- El histórico enseña hasta 20.000 cambios por consulta, los más recientes.
- El conector solo escucha en el propio equipo.
