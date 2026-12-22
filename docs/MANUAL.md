# Manual de OpenTerminal

El detalle de cada parte. Para empezar, basta con el [README](../README.md).

- [Configurar tu terminal](#configurar-tu-terminal)
- [Moverse por la terminal](#moverse-por-la-terminal)
- [Berthing](#berthing)
- [Histórico](#histórico)
- [Tren](#tren)
- [Conectar un TOS](#conectar-un-tos)
- [Barcos](#barcos)
- [Posiciones en vivo y servidor](#posiciones-en-vivo-y-servidor)

## Configurar tu terminal

Abre **Diseñar** y escribe las medidas. Las calles, el puente, las farolas, las señales y el vallado se colocan solos según la superficie.

| Medida | Límites |
| --- | --- |
| Muelle | De 200 a 1.600 m |
| Filas de bloques | De 2 a 12 |
| Columnas | De 1 a 7, según el largo del muelle |
| Ancho de calle | De 12 a 17 m |
| Carriles de puerta | De 1 a 4 por sentido |
| Buques | De 1 a 8, con esloras de 120 a 400 m |
| Alturas por bloque | De 1 a 6 |
| Cola por RTG | De 0 a 3 camiones |
| Vías de tren | De 0 a 3 |
| Camiones de terminal | Un remolque o doble remolque |
| Dúo tráiler de calle | Sí o no. Llega en parte de los bloques con puerta |

Dos remolques necesitan calles de 16 m o más y bloques de al menos 122 m. Donde no caben, el camión va en sencillo y **Diseñar** dice el motivo.

En el plano puedes pulsar un bloque o un buque para editarlo y arrastrar buques, calles verticales y la puerta. Si una medida no cabe, el editor la ajusta. Hace falta un bloque de contenedores por cada STS y otro para la puerta.

Con **Segundo muelle lateral** la terminal hace esquina y el Muelle 2 recibe sus propios buques. El buque, las grúas y sus bloques salen de los que quedan libres, así que la puerta atiende menos bloques. Hacen falta al menos cuatro filas; con menos, sus grúas quedan paradas.

El plano se guarda en el navegador. **Exportar** crea un archivo JSON para llevarlo a otro equipo. Los planos de la versión anterior se convierten al abrirlos y conservan los nombres y el sentido de las STS.

## Moverse por la terminal

Pulsa una STS, una RTG, un barco, un camión, el tren o la puerta: la cámara va hasta allí y lo sigue. **Salir** o la tecla Escape vuelven a la vista general. Al pulsar un contenedor sale su ficha, y si está en movimiento la cámara también lo sigue. En **Ajustes** están las vistas desde arriba y desde el agua, la luz y las etiquetas.

## Berthing

El plan de atraques de los próximos 3 o 7 días, con el muelle a lo ancho y el tiempo hacia abajo. Cada bloque es un barco: lo que ocupa de muelle, sus horas, movimientos y grúas. Al pulsarlo sale su ficha, con botones para ver en 3D la llegada, el trabajo o la salida.

En la aplicación instalada usa el listado de escalas de tu terminal, si lo hay. Los barcos sin bolardos salen aparte, y los que se pisan llevan borde rojo. Es solo de consulta.

## Histórico

**Movimientos > Histórico** muestra los movimientos de una franja de hasta 24 horas: descargas, cargas, patio, puerta y tren. Puedes buscar por contenedor, grúa, bloque o buque, descargar la lista en CSV y volver a ver ese momento en 3D. **Volver al directo** regresa a la hora actual.

En la demo los movimientos se calculan a partir de la simulación, así que la misma franja da siempre el mismo resultado con el mismo plano. Los datos de fuera se guardan de verdad:

- El conector local anota cada cambio de una orden en `history.db`.
- El servidor guarda las posiciones externas durante siete días.

## Tren

La vista **Tren** enseña la terminal ferroviaria y su grúa pórtico sobre raíles. En **Automática** la grúa carga y descarga los trenes sola. En **Manual** la conduces tú:

| Tecla | Movimiento |
| --- | --- |
| Flechas izquierda y derecha | Mover el pórtico por la vía |
| Flechas arriba y abajo | Mover el carro |
| R y F | Subir y bajar |
| Espacio | Bloquear o soltar el contenedor |

En el móvil están los mismos mandos en pantalla. **Ver desde la cabina** acerca la cámara al puesto del operador.

## Conectar un TOS

En **Conectar TOS** puedes cargar un CSV, un JSON o un mensaje EDIFACT. Con CSV y JSON puedes elegir qué columna corresponde a cada dato. El archivo se queda en la pestaña del navegador. `examples/example.csv` sirve de prueba. Las órdenes importadas se ven en la lista y en el mapa, y no mueven las grúas de la demo.

Son obligatorios `id`, `container`, `origin` y `destination`. Son opcionales `type`, `operator`, `equipment`, `status`, `stage` y los datos de atraque:

| Campo | Significado | Ejemplo |
| --- | --- | --- |
| `vessel` | Buque | Barcelona Express |
| `vesselLengthM` | Eslora en metros | 228 |
| `quay` | Muelle | Muelle 1 |
| `quayLengthM` | Longitud del muelle en metros | 620 |
| `bollardFrom` | Primer bolardo | B02 |
| `bollardTo` | Último bolardo | B16 |

La zona se reconoce por el nombre del bloque o por su prefijo. `A03-008-03-04` se sitúa en A03.

### Mensajes EDIFACT

Son los mensajes estándar que las terminales intercambian con las navieras. Se leen los campos descritos en los manuales públicos de SMDG:

| Mensaje | Versiones | Qué se carga |
| --- | --- | --- |
| COPRAR | [D.95B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-COPRAR162.pdf) y [D.00B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-COPRAR213.pdf) | Órdenes de carga y descarga |
| COARRI | [D.95B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-COARRI162.pdf) y [D.00B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-COARRI213.pdf) | Cargas y descargas hechas |
| CODECO | [D.95B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-CODECO162.pdf) y [D.00B](https://smdg.org/wp-content/uploads/MIGs/ContainerMsgs/SMDG-CODECO213.pdf) | Entradas y salidas por la puerta |
| BAPLIE | [D.95B](https://smdg.org/wp-content/uploads/MIGs/BAPLIE/Baplie221-03.pdf) (2.2) y [D.13B](https://smdg.org/wp-content/uploads/MIGs/BAPLIE/BAPLIE3.1.1-02.pdf) (3.1) | Contenedores a bordo y su celda |

En `examples/` hay mensajes ficticios para probar. Se ha comprobado contra los manuales, no con archivos de un TOS real. Otras versiones y otros tipos de aviso se rechazan con un mensaje.

- Si llega el COARRI de un contenedor que ya estaba en un COPRAR con el mismo viaje, la orden pasa a Completada en el conector.
- La carga suelta y los contenedores sin matrícula no se cargan, y se indica cuántos son.
- Estos mensajes no traen la posición en el patio. En el mapa se localiza el buque si se llama igual en el plano.
- El límite es de 20.000 contenedores y 10 MB por archivo.

### Carpeta vigilada

El TOS deja sus exportaciones en una carpeta y el conector las carga por su cuenta:

```sh
QUAY_FOLDER=/ruta/de/la/carpeta npm start
```

Los archivos leídos pasan a `leidos` y los que fallan a `errores`, con el motivo en un `.txt`. La guía para pedir los archivos al administrador del TOS, con un apartado para CATOS, Navis N4 y OPUS Terminal, está en [TOS.md](TOS.md).

### Enviar órdenes al conector

`npm start` muestra un token temporal. Con él se envían las órdenes desde el mismo equipo:

```sh
read -rs -p "Token " QUAY_TOKEN
curl -fsS http://127.0.0.1:8788/api/jobs \
  -H "Authorization: Bearer $QUAY_TOKEN" \
  -H 'Content-Type: text/csv' --data-binary @examples/example.csv
```

También admite JSON y EDIFACT. Si una orden ya existe, se sustituye entera. Un lote con errores se rechaza completo. Las órdenes viven en memoria, con un máximo de 20.000. Cuando no caben más, salen las que están en estado Completada o Anulada. El histórico queda en disco.

### Leer la base de datos del TOS

`server/bridge.js` consulta la base cada minuto con un usuario de solo lectura. Funciona con PostgreSQL, Oracle, SQL Server, MySQL y MariaDB. Está explicado paso a paso en [LINUX.md](LINUX.md#poner-en-marcha-el-puente).

### Variables del conector

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto, 8788 si no se indica |
| `QUAY_TOKEN` | Token fijo de escritura |
| `QUAY_FOLDER` | Carpeta vigilada |
| `QUAY_MAPPING` | Archivo exportado con **Exportar mapeo**, o carpeta con varios. En ese caso se usa el que encaja con las columnas de cada archivo |
| `QUAY_TOS_DB` | Copia de las órdenes en un archivo SQLite, para pruebas sin servidor. Usa la consulta de `server/tos.sql` |
| `QUAY_AIS`, `QUAY_AIS_KEY`, `QUAY_ENDS`, `TZ` | Posición real de los barcos. Están en [BARCOS.md](BARCOS.md) |
| `OPENTERMINAL_HISTORY` | Ruta del histórico, `history.db` si no se indica |

El conector solo escucha en el propio equipo. No lo publiques en internet.

## Barcos

En la aplicación instalada, **Berthing > Lista de barcos** enseña cada barco esperado, qué está haciendo, a cuánto está, su hora prevista y la que sale de su posición. Los retrasos y los barcos sin señal van arriba. Al pulsar uno, la cámara va a él.

Sin conectar nada salen los barcos simulados, marcados como tales. Para ver los reales hacen falta un listado de escalas y una fuente AIS. Cómo hacerlo y qué cuesta está en [BARCOS.md](BARCOS.md). La demo pública no tiene este panel.

## Posiciones en vivo y servidor

`server/live.py` da la hora, reparte las posiciones de equipos externos y guarda su histórico. La instalación está en [server/INSTALAR.md](../server/INSTALAR.md).

Las posiciones entran por un socket local, en metros desde el centro del muelle. X crece hacia la derecha del plano y Z hacia el agua.

```python
import json, socket, time

s = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
position = {"id": "RTG-01", "x": 40, "z": -60, "ts": time.time()}
s.sendto(json.dumps(position).encode(), "/run/porttwin/feed.sock")
```

Admite 100 equipos a la vez. A los 5 segundos sin datos el equipo aparece sin señal y a los 30 desaparece. El canal solo muestra posiciones y no controla máquinas. La web pública no pide contraseña para leer, así que úsala solo con datos de prueba.
