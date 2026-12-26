# Ficheros EDIFACT, CSV y JSON

OpenTerminal lee cuatro mensajes EDIFACT y listados en CSV o JSON. En la aplicación instalada llegan por una carpeta o se abren a mano en **Movimientos > Importar**.

## Mensajes EDIFACT

| Mensaje | Versiones | Qué se carga |
| --- | --- | --- |
| COPRAR | D.95B y D.00B | Órdenes de carga y descarga |
| COARRI | D.95B y D.00B | Cargas y descargas hechas |
| CODECO | D.95B y D.00B | Entradas y salidas por la puerta |
| BAPLIE | D.95B (2.2) y D.13B (3.1) | Contenedores a bordo y su celda |

Se siguen los manuales públicos de [SMDG](https://smdg.org/). Las demás versiones se rechazan con un aviso.

- El COARRI de un contenedor que ya estaba en un COPRAR del mismo viaje completa esa orden, y un COPRAR repetido o corregido no la reabre.
- La carga suelta y los contenedores sin matrícula no se cargan, y se indica cuántos son.
- Las horas de llegada y salida solo se usan cuando el mensaje las trae.

## Listado de órdenes

| Campo | Obligatorio | Ejemplo |
| --- | --- | --- |
| `id` | Sí | `WI-884213`. No puede repetirse ni cambiar |
| `container` | Sí | `MSCU1234566`. Cuatro letras y siete cifras |
| `origin` | Sí | `A03-008-03-04` |
| `destination` | Sí | `Barcelona Express` |
| `type` | No | `Descarga`, `Carga`, `Entrada`, `Salida`, `Patio` |
| `status` | No | `Pendiente`, `Completada`, `Anulada` |
| `stage` | No | Fase de la orden |
| `equipment` | No | `STS-03` |
| `operator` | No | `MSC` |
| `iso` | No | `22G1`, `45R1`, `L5G1`. De él sale si es de 20, 40 o 45 pies |
| `temperature` | No | `-18`. La de un refrigerado que va enchufado |
| `hazard` | No | `3`, `5.1`. Clase IMDG de la mercancía peligrosa |
| `vessel` | No | `Barcelona Express` |
| `vesselLengthM` | No | `228` |
| `quay` | No | `Muelle 1` |
| `quayLengthM` | No | `620` |
| `bollardFrom`, `bollardTo` | No | `B02` y `B16`. Van los dos o ninguno |

Un ejemplo con lo mínimo:

```
id;container;origin;destination
WI-884213;MSCU1234566;Barcelona Express;A03-008-03-04
```

Si una orden trae vacío el origen o el destino, ese dato sale como **Sin indicar**. Le tiene que quedar uno de los dos.

Los nombres de origen y destino se escriben como en tu TOS. Cómo se lee una posición está en [Cómo funciona una terminal](terminal.md#posicion-de-un-contenedor).

![Un bloque visto desde su extremo: bahías a lo largo, filas a lo ancho y alturas](../../../web/img/wiki/bloque.jpg)

## Listado de escalas

| Campo | Columnas que reconoce, entre otras |
| --- | --- |
| `vessel` | Buque, Barco, Vessel name |
| `imo` | IMO, IMO number |
| `mmsi` | MMSI |
| `callsign` | Indicativo, Call sign |
| `eta` | ETA, Llegada, Estimated arrival |
| `etd` | ETD, Salida, Estimated departure |
| `quay` | Muelle, Quay, Berth |
| `bollardFrom`, `bollardTo` | Bolardo inicio, Bolardo fin |
| `length` | Eslora, LOA |
| `etb` | Atraque, Hora atraque, Estimated berthing |
| `ata`, `atd` | Llegada real, Salida real, Actual arrival, Actual departure |
| `voyageIn`, `voyageOut` | Viaje entrada, Viaje salida, Inbound voyage |
| `service` | Servicio, Service code |
| `status` | Estado, Visit status |
| `cranes` | Grúas, Assigned cranes |
| `discharge`, `load` | Descarga, Carga, Discharge moves, Load moves |

Hace falta la ETA y una columna que identifique al barco. Lo mejor es el IMO, que no cambia nunca.

Cada listado de escalas sustituye al anterior, así que tiene que venir completo.

## Horas

- Una hora con su zona, como `2026-12-22T04:00Z` o `+02:00`, se respeta.
- Si el nombre de la columna lleva UTC o GMT, es UTC.
- En los demás casos es la hora local de la terminal.
- El día va antes que el mes: `03/12/2026 14:30` es el 3 de diciembre.

## Formato del CSV y del JSON

- El CSV puede ir separado por coma, punto y coma, tabulador o barra vertical. La primera línea lleva los nombres de las columnas, sin repetir y sin huecos.
- El JSON es una lista de objetos, o un objeto con la lista en `jobs`, `orders`, `calls` o `data`.
- Se leen textos en UTF-8 y en la codificación de Windows. Los libros de Excel no se leen: guárdalos como CSV.

## Nombres de columna propios

Se reconocen los nombres más habituales en español e inglés. Para los demás:

1. Abre un fichero tuyo en **Movimientos > Importar**.
2. Elige qué columna corresponde a cada dato.
3. Pulsa **Exportar mapeo** y guarda la plantilla.

Puedes tener una plantilla por cada tipo de fichero. Se usa la que encaja con sus columnas.

## Límites

- 20.000 órdenes a la vez y 10 MB por fichero.
- Hasta 100 columnas y 120 caracteres por dato.
- Una orden que vuelve a llegar sustituye a la anterior.
- Una orden que deja de venir sigue en la lista. Cuando no caben más, salen las que están en estado `Completada` o `Anulada`.
- Si un fichero tiene un error, no se carga nada de él.

## Mensajes de error

| Mensaje | Qué hacer |
| --- | --- |
| Asigna orden, contenedor, origen y destino | Falta la plantilla de columnas |
| Encajan varias plantillas | Deja solo una de las que se nombran |
| No es un archivo de texto | Es un libro de Excel. Guárdalo como CSV |
| Se esperan cuatro letras y siete cifras | Hay una matrícula mal escrita en ese registro |
| No se lee… Versiones admitidas | Pide el mensaje en una de esas versiones |
| Hay cabeceras vacías o repetidas | Revisa la primera línea del CSV |
