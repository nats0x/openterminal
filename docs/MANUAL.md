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

En **Diseñar** se dibuja la terminal sobre un plano a escala: calles, bloques, zonas, buques, vías y puerta. Cada pieza enseña sus metros y sus m² y cada bloque puede ser manual, semiautomático o automático. Las herramientas, los avisos y los límites están en [Diseñar la terminal](wiki/es/disenar.md).

Dos remolques necesitan calles de 16 m o más y bloques de al menos 104 m. Donde no caben, el camión va en sencillo y **Diseñar** dice el motivo.

Hace falta un bloque de contenedores por cada STS y otro para la puerta. El muelle puede tener hasta 30 tramos en cualquier ángulo, y cada uno recibe sus propios buques. La terminal admite hasta cuatro puertas.

El plano se guarda en el navegador. **Guardar archivo** crea un JSON para llevarlo a otro equipo. Los planos de versiones anteriores se convierten al abrirlos. **Planos** tiene diez para empezar.

## Moverse por la terminal

La primera vez sale una guía con los controles, y **Cómo moverse**, en **Ajustes**, la vuelve a abrir. Pulsa una grúa, un barco, un camión, un shuttle, el tren o la puerta: la cámara va hasta allí y lo sigue. **Salir** o la tecla Escape vuelven a la vista general. Al pulsar un contenedor sale su ficha, y si está en movimiento la cámara también lo sigue. Con **W**, **A**, **S** y **D** te desplazas por la terminal, y con **Q**, **E**, **R** y **F** giras la vista sin moverte del sitio. En **Ajustes** están las vistas desde arriba y desde el agua, la luz y las etiquetas. **Señal GPS** pone a cada máquina un anillo que late con cada posición, la flecha del rumbo y la estela de los últimos segundos: azul si la señal es buena, naranja si es baja y rojo si se ha perdido. **Máquinas con señal** abre la lista, y al pulsar una la cámara va a ella. **Límites de bloques y zonas** marca en el suelo el contorno de cada uno.

## Berthing

El plan de atraques de los próximos 3 o 7 días, con el muelle a lo ancho y el tiempo hacia abajo. Cada bloque es un barco: lo que ocupa de muelle, sus horas, movimientos y grúas. Al pulsarlo sale su ficha, con botones para ver en 3D la llegada, el trabajo o la salida.

En la aplicación instalada usa el listado de escalas de tu terminal, si lo hay. Los barcos sin bolardos salen aparte, y los que se pisan llevan borde rojo.

## Histórico

**Movimientos > Histórico** muestra los movimientos de una franja de hasta 24 horas: descargas, cargas, patio, puerta y tren. Puedes buscar por contenedor, grúa, bloque o buque, descargar la lista en CSV y volver a ver ese momento en 3D. **Volver al directo** regresa a la hora actual.

En la demo los movimientos se calculan a partir de la simulación, así que la misma franja da siempre el mismo resultado con el mismo plano. Los datos de fuera se guardan de verdad:

- El conector anota cada cambio de una orden en PostgreSQL.

## Tren

Al pulsar el tren se abre la terminal ferroviaria, con hasta diez vías y cuatro grúas pórtico. En **Automática** las grúas cargan y descargan los trenes solas. En **Manual** la conduces tú:

| Tecla | Movimiento |
| --- | --- |
| Flechas izquierda y derecha | Mover el pórtico por la vía |
| Flechas arriba y abajo | Mover el carro |
| R y F | Subir y bajar |
| Espacio | Bloquear o soltar el contenedor |

En el móvil están los mismos mandos en pantalla. **Ver desde la cabina** acerca la cámara al puesto del operador.

## Conectar un TOS

En la aplicación instalada, **Poner en marcha** guía los seis pasos: plano, conexión con la base o la carpeta del TOS, órdenes, atraques, nombres y comprobación. Se abre solo la primera vez y pide la clave que escribe el conector al arrancar. Cada paso está explicado en la [wiki](wiki/es/tos.md).

### Importar un archivo suelto

En **Movimientos**, **Importar** carga un CSV, un JSON o un mensaje EDIFACT. Con CSV y JSON puedes elegir qué columna corresponde a cada dato. El archivo se queda en la pestaña del navegador. `examples/example.csv` sirve de prueba. Las órdenes importadas se ven en la lista y en el mapa, y no mueven las grúas de la demo.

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

También admite JSON y EDIFACT. Si una orden ya existe, se sustituye entera. Un lote con errores se rechaza completo. Los nombres del TOS se cambian por los del plano, como los que llegan de la base o de la carpeta. Las órdenes viven en memoria, con un máximo de 20.000. Cuando no caben más, salen las que están en estado Completada o Anulada. El histórico queda en PostgreSQL.

### Leer la base de datos del TOS

La lee el conector con un usuario de solo lectura, preparado en **Poner en marcha**. También se puede hacer con variables y `server/bridge.js`. Las dos formas están en [LINUX.md](LINUX.md#conectar-el-tos).

### Variables del conector

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto, 8788 si no se indica |
| `QUAY_TOKEN` | Token fijo de escritura |
| `QUAY_FOLDER` | Carpeta vigilada |
| `QUAY_STATE` | Carpeta donde se guarda lo de **Poner en marcha**: ajustes, plano, contraseña del TOS y clave de instalación. Con el servicio de Linux es `/var/lib/openterminal`; si no, `.openterminal` en la carpeta del usuario |
| `QUAY_MAPPING` | Archivo exportado con **Exportar mapeo**, o carpeta con varios. En ese caso se usa el que encaja con las columnas de cada archivo |
| `QUAY_AIS`, `QUAY_AIS_KEY`, `QUAY_ENDS`, `TZ` | Posición real de los barcos. Están en [BARCOS.md](BARCOS.md) |
| `QUAY_RAIL`, `QUAY_TRAINS`, `QUAY_TRAINS_KEY` | Posición real de los trenes. Están en la [wiki](https://openterminal.eu/wiki/tren/) |
| `PGHOST`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Base de PostgreSQL del histórico. Sin `PGDATABASE`, el conector funciona pero no guarda el histórico |

El conector solo escucha en el propio equipo. No lo publiques en internet.

## Barcos

En la aplicación instalada, **Berthing > Lista de barcos** enseña cada barco esperado, qué está haciendo, a cuánto está, su hora prevista y la que sale de su posición. Los retrasos y los barcos sin señal van arriba. Al pulsar uno, la cámara va a él.

Sin conectar nada salen los barcos simulados, marcados como tales. Para ver los reales hacen falta un listado de escalas y una fuente AIS. Cómo hacerlo y qué cuesta está en [BARCOS.md](BARCOS.md). La demo pública no tiene este panel.

## Trenes

**Berthing > Lista de trenes** hace lo mismo con los trenes. Los reales necesitan un listado y la posición GPS que da el operador ferroviario, y entran por `POST /api/trains` o por la dirección de `QUAY_TRAINS`. Los del 3D siguen siendo simulados.

## Posiciones en vivo y servidor

`server/live.py` da la hora y reparte las posiciones de equipos externos. La instalación está en [server/INSTALAR.md](../server/INSTALAR.md).

Las posiciones entran por un socket local, en metros desde el centro del muelle. X crece hacia la derecha del plano y Z hacia el agua.

```python
import json, socket, time

s = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
position = {"id": "RTG-01", "x": 40, "z": -60, "ts": time.time()}
s.sendto(json.dumps(position).encode(), "/run/porttwin/feed.sock")
```

Con esos cuatro datos el equipo es un poste morado. Cada posición puede llevar además los que tengas de esta tabla, y el que no se entienda se descarta sin perder la posición:

| Dato | Qué es |
| --- | --- |
| `type` | Tipo de máquina con las siglas de TIC 4.0: `STS`, `RTG`, `RMG`, `ASC`, `SC` (straddle carrier), `RS` (reach stacker), `TH` (carretilla para llenos), `ECH` (carretilla para vacíos) y `TT` (camión de la terminal), más `SHC` (shuttle carrier) y `AGV`. Se dibuja con esa forma |
| `angle` | Rumbo en grados desde el norte del plano y en el sentido del reloj: 0 mira a tierra, 90 a la derecha, 180 al agua. En la STS es hacia donde va la pluma. Si falta, los vehículos miran hacia donde se mueven |
| `speed` | Velocidad en m/s, hasta 60. Si falta, se calcula con las dos últimas posiciones |
| `quality` | Calidad de la posición como en NMEA, de 0 a 6: 4 es buena, 0 es sin señal y las demás son bajas |
| `load` | Número del contenedor que lleva, con mayúsculas y cifras |

```python
position = {"id": "SHC-04", "x": 40, "z": -60, "ts": time.time(),
            "type": "SHC", "angle": 90, "speed": 5.5, "quality": 4, "load": "MSKU6053126"}
```

`x` y `z` son el centro de la máquina, y en las grúas el centro entre sus patas. Entre dos posiciones el equipo se mueve sin saltos, así que con una por segundo basta. Al pulsarlo, la cámara lo sigue y sale su velocidad, su carga y cuánto hace de la última posición.

Admite 100 equipos a la vez. A los 5 segundos sin datos el equipo aparece sin señal y a los 30 desaparece. El canal solo muestra posiciones y no controla máquinas. La web pública no pide contraseña para leer, así que úsala solo con datos de prueba.
