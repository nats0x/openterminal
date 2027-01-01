# Conectar un TOS

OpenTerminal lee las órdenes de trabajo y las escalas de tu TOS y las enseña con los nombres de tu plano. Puede leer su base de datos, con un usuario sin permiso de escritura, o los ficheros que deje en una carpeta.

Se prepara desde el navegador, en **Poner en marcha**. Solo está en la [aplicación instalada](instalar.md): la demo no lo trae. Se ha probado con datos inventados y todavía no con un TOS real.

## Información en pantalla

- Las órdenes salen en **Movimientos**, en la pestaña **TOS**, con su estado.
- Al pulsar una orden se marca en el plano dónde está.
- Si algo no encaja con el plano, sale un [aviso](tos.md#avisos).
- Las escalas llenan el [plan de atraques](atraques.md): horas, bolardos, viaje, servicio, grúas y movimientos previstos.
- Los cambios de cada orden quedan en el [histórico](movimientos.md).

Las grúas y los camiones del 3D no siguen esas órdenes, porque su movimiento es simulado.

## Antes de empezar

| Qué | Quién lo tiene |
| --- | --- |
| La clave de instalación | Quien haya instalado OpenTerminal. El conector la escribe al arrancar por primera vez y la guarda en `/var/lib/openterminal/clave-instalacion` |
| El plano de la terminal, o sus medidas | Operaciones |
| Servidor, puerto y nombre de la base del TOS | Quien administra el TOS |
| Un usuario de solo lectura en esa base | Lo crea quien administra el TOS, con el SQL que da el asistente |

Si vas a usar ficheros, en vez de los dos últimos hace falta una carpeta del servidor a la que llegue el TOS.

## Asistente de conexión

**Poner en marcha** se abre solo la primera vez, y después está en el menú. Cada paso se guarda al pulsar **Siguiente**, así que puedes dejarlo a medias y seguir otro día. Nada cambia para los demás puestos hasta que pulsas **Empezar**.

1. **Tu terminal.** El nombre, la zona horaria y el plano. Puedes dibujarlo ahí mismo o abrir el JSON que hayas exportado desde [Diseñar](disenar.md).
2. **Conexión.** La base de datos o la carpeta. **Probar conexión** dice si se llega, si la contraseña vale y si el usuario puede escribir.
3. **Órdenes de trabajo.** De qué consulta o fichero salen y qué columna es cada dato. Se ven unas filas reales al lado.
4. **Atraques.** Lo mismo con las escalas. Si no las tienes, este paso se puede saltar.
5. **Nombres.** Qué es en el plano cada nombre del TOS.
6. **Comprobar.** Cuántas órdenes y escalas se han leído, cuántas se sitúan y qué falta. Si cuadra, **Empezar**.

Más adelante puedes volver, con la clave de instalación, y cambiar cualquier paso. Hasta que pulses **Guardar los cambios**, sigue funcionando lo de antes. Si cambias el plano, el anterior queda en `/var/lib/openterminal/plano-anterior.json`.

## Usuario de solo lectura

Pide a quien administra el TOS un usuario que solo pueda leer, y a ser posible en una réplica en vez de en la base de producción. El nombre es libre: el asistente propone `openterminal_lectura`. La contraseña la pone cada terminal, y hay un botón para generar una fuerte.

El asistente escribe el SQL con tus datos. Estos son los que salen para leer dos vistas, `ot_ordenes` y `ot_escalas`.

### PostgreSQL

```
CREATE ROLE "openterminal_lectura" LOGIN PASSWORD 'CONTRASEÑA' CONNECTION LIMIT 5;
ALTER ROLE "openterminal_lectura" SET default_transaction_read_only = on;
GRANT CONNECT ON DATABASE "tos" TO "openterminal_lectura";
GRANT USAGE ON SCHEMA public TO "openterminal_lectura";
GRANT SELECT ON
  public.ot_ordenes,
  public.ot_escalas
  TO "openterminal_lectura";
```

### Oracle

`TOS` es el dueño de las tablas.

```
CREATE USER openterminal_lectura IDENTIFIED BY "CONTRASEÑA";
GRANT CREATE SESSION TO openterminal_lectura;
GRANT SELECT ON TOS.ot_ordenes TO openterminal_lectura;
GRANT SELECT ON TOS.ot_escalas TO openterminal_lectura;
```

### SQL Server

```
CREATE LOGIN [openterminal_lectura] WITH PASSWORD = 'CONTRASEÑA';
USE [tos];
CREATE USER [openterminal_lectura] FOR LOGIN [openterminal_lectura] WITH DEFAULT_SCHEMA = [dbo];
GRANT SELECT ON dbo.ot_ordenes TO [openterminal_lectura];
GRANT SELECT ON dbo.ot_escalas TO [openterminal_lectura];
```

### MySQL y MariaDB

Mejor si cambias el `%` por la dirección del servidor de OpenTerminal.

```
CREATE USER 'openterminal_lectura'@'%' IDENTIFIED BY 'CONTRASEÑA';
GRANT SELECT ON `tos`.ot_ordenes TO 'openterminal_lectura'@'%';
GRANT SELECT ON `tos`.ot_escalas TO 'openterminal_lectura'@'%';
```

### Contraseña

Se guarda en el servidor, en un fichero que solo puede leer el conector. No vuelve al navegador ni sale en el registro. Si cambias el servidor, la base o el usuario, hay que escribirla otra vez.

Además del permiso de la base, OpenTerminal solo admite consultas que empiecen por `SELECT` o `WITH`, y las lanza con límite de tiempo y de filas.

## Datos que se leen

### Órdenes de trabajo

| Dato | Hace falta | Ejemplo |
| --- | --- | --- |
| Orden | Sí | `WI-884213`. No puede cambiar ni repetirse |
| Contenedor | Sí | `MSCU1234566` |
| Origen y destino | Sí | `A030804`, `GATE 1` o el nombre del buque |
| Tipo | No | `DSCH`, `LOAD`, `RECV`, `DLVR`, `YARD` |
| Estado | No | `PLANNED`, `WORKING`, `COMPLETE` |
| Equipo | No | `QC-3` |
| Naviera y buque | No | `MSC`, `ROSA DEL VENTO` |
| Código ISO | No | `45R1`. De él sale el tamaño |
| Temperatura y clase IMDG | No | `-18` y `3`. Sirven para avisar de un refrigerado o una peligrosa fuera de su sitio |

Pide las órdenes pendientes y también las terminadas en la última media hora. Una orden que desaparece sin pasar por completada no queda como hecha en el histórico.

### Escalas

| Dato | Hace falta | Para qué sirve |
| --- | --- | --- |
| Buque y ETA | Sí | Que el barco salga en la lista |
| ETD, muelle y los dos bolardos | Para dibujarlo | Su sitio en el plan de atraques |
| ETB, ATA y ATD | No | El atraque previsto y las horas reales, que mandan sobre las previstas |
| IMO, MMSI e indicativo | No | Encontrar el barco por [AIS](barcos.md) |
| Eslora | No | Dibujar el barco a su medida |
| Viajes de entrada y salida, servicio y estado | No | La ficha de la escala |
| Grúas asignadas | No | La ficha de la escala. Varias van en la misma columna, separadas por comas |
| Movimientos de descarga y de carga | No | La ficha de la escala |

Las horas sin zona se toman como hora local de la terminal. Los formatos admitidos están en [Ficheros](ficheros.md).

### Tablas de origen

- **Dos vistas.** Es lo más limpio y vale para cualquier TOS. Las crea quien lo administra, con los nombres de columna que enseña el asistente en **Cómo tiene que ser la vista**.
- **Navis N4.** Hay una consulta de partida. Los nombres de tabla salen de proyectos publicados por terceros, no de Kaleris, y no se han probado en un N4 real, así que revísala con quien administre el tuyo.
- **Otra consulta.** La que escribas, siempre que empiece por `SELECT` o `WITH`.

## Nombres

Una misma grúa puede venir como `STS03`, `QC-3`, `CRANE 03`, `GT3` o `PORTAINER 3`. El asistente lista todos los nombres que llegan del TOS y propone cuál es cada uno en el plano. Para eso no mira mayúsculas, guiones, espacios, ceros a la izquierda ni los prefijos de siempre.

| En el TOS | En el plano |
| --- | --- |
| `QC-3`, `CRANE 03`, `GT3` | `STS-03` |
| `YC A03` | `RTG-A03`, o `ASC-A03` si el bloque es automático |
| `A3`, `a-03` | `A03` |
| `GATE 1`, `GARITA` | `Puerta` |
| `GATE 2` | `Puerta 2`, si hay varias |
| `BERTH 1` | `Muelle 1` |
| `12` | `B12` |
| `DSCH` | `Descarga` |
| `DISPATCHED` | `Asignada` |

Revisa sobre todo lo que salga **sin emparejar**. Puedes elegir a mano a qué corresponde o dejarlo como viene. Las tractoras no están en el plano, así que se quedan con su nombre.

Los nombres valen para todo lo que entra: la base, la carpeta y lo que se envíe por HTTP. En la lista, al pasar por encima de un nombre cambiado, se ve cómo lo escribe el TOS.

### Reglas de nombres

Cuando hay muchos nombres parecidos, escribe cómo son en el TOS y cómo tienen que quedar:

| En el TOS | En el plano | Resultado |
| --- | --- | --- |
| `QC{n}` | `STS-{n:2}` | `QC3` pasa a `STS-03` |
| `ITV {n}` | `TT-{n:3}` | `ITV 7` pasa a `TT-007` |
| `Z{n}{x}` | `{x}{n:2}` | `Z3A` pasa a `A03` |

`{n}` es un número y `{x}` cualquier texto. Si necesitas dos de cada, están `{m}` y `{y}`. `{n:2}` escribe el número con dos cifras. Debajo de la regla se ve qué nombres cambia.

Si un nombre está en la tabla y además encaja en una regla, vale el de la tabla.

### Posiciones del patio

Muchos TOS escriben la posición de un tirón. En **Cómo se parten las posiciones** se dice cuántas letras y cifras son de cada parte. `A030804`, con 3, 2, 1 y 1, es el bloque `A03`, bahía `08`, fila `0` y altura `4`.

Si vienen con separadores, como `Y-A03-08-0-4`, se cuentan los trozos: se salta uno y el siguiente es el bloque.

## Avisos

Cuando una orden no encaja con el plano, en **Movimientos > TOS** sale una línea que dice cuántas son. Al pulsarla se ven los avisos, agrupados por causa.

![La lista del TOS con sus avisos y la cámara en el bloque de uno de ellos](../../../web/img/wiki/avisos-tos.jpg)

- Pulsa un aviso y la lista se queda con sus órdenes. Si el bloque está en el plano, la cámara va hasta él y lo rodea una línea.
- Las órdenes afectadas llevan una exclamación en el icono. Al pulsar una, su ficha dice qué le pasa.
- **Emparejar el nombre** lleva al paso **Nombres** del asistente, que pide la clave de instalación. **Cambiar el plano** abre [Diseñar](disenar.md) con el bloque elegido.

OpenTerminal solo avisa. Lo que esté mal en el TOS se corrige en el TOS, y el aviso se va cuando llega la orden corregida, terminada o anulada.

| Aviso | Qué hacer |
| --- | --- |
| Hay órdenes en marcha que no dicen a dónde van, o de dónde salen | Ponles la posición en el TOS |
| «Z99» no está en el plano | Emparéjalo si en el plano tiene otro nombre, o dibújalo si falta. Si es un sitio de fuera, déjalo como viene en **Nombres** y no vuelve a avisar |
| «03A» no está en el plano y puede ser A03 | Si son el mismo bloque, emparéjalos |
| Casi ningún sitio del TOS está en el plano | Revisa en **Nombres** cómo se parten las posiciones, o el plano si es de otra terminal |
| A03 tiene 5 filas y el TOS usa hasta la 9, o hay varios bloques así | Si son muchas órdenes, el plano no mide lo mismo que la terminal: corrige las filas, las alturas o el largo del bloque. Si son dos o tres, revísalas en el TOS |
| A03-08-09-01 no existe | Revisa esa orden en el TOS |
| Un contenedor sale de dos bloques a la vez, o va a dos | Anula en el TOS la orden que sobra |
| Varios contenedores van a la misma posición, o están en ella | Corrige en el TOS la que esté mal |
| Hay órdenes que van al revés | Revisa en **Nombres** qué tipo es cada uno del TOS |
| Un bloque no tiene enchufes y el TOS pone ahí contenedores con temperatura | Si los tiene, márcalo en **Diseñar** como de refrigerados. Si no, revisa esas órdenes |
| Un bloque no es de mercancías peligrosas y el TOS las pone ahí | Lo mismo, con el tipo de carga del bloque |
| Una grúa, un muelle o un bolardo no está en el plano | Emparéjalo, o añádelo en **Diseñar** |
| Un buque tiene órdenes en curso y su escala no dice el muelle, o no sale en la lista | Completa su escala en el TOS |

### Cuándo no avisa

Cada TOS numera las bahías, las filas y las alturas a su manera. OpenTerminal deduce la del tuyo de todas las órdenes que llegan, y si no puede saberla no avisa. Por eso un fichero con pocas órdenes puede no dar avisos de posiciones.

Tampoco avisa de esto:

- Órdenes terminadas o anuladas.
- Órdenes pendientes que aún no tienen posición, ni las que están en marcha si ese TOS la decide en el último momento.
- Buques que no han llegado.
- Mensajes EDIFACT, que no traen la posición en el patio.
- Camiones y máquinas de patio.
- Refrigerados sin temperatura y peligrosas sin clase IMDG.
- Nombres que se hayan dejado como vienen en el asistente.

Los nombres del asistente no valen para un fichero abierto con **Importar**, que se compara con el plano tal como viene.

## Conexión por ficheros

En el segundo paso elige **Carpeta con ficheros** y escribe la ruta de la carpeta en el servidor. Pide al administrador del TOS copias automáticas de estos ficheros, cada vez que cambien:

1. COARRI y CODECO, en EDIFACT D.95B o D.00B.
2. Los COPRAR que envían las navieras, en D.95B o D.00B.
3. El BAPLIE de cada escala, en D.95B (2.2) o D.13B (3.1).
4. Un listado de órdenes en CSV o JSON.
5. Un listado completo de escalas en CSV o JSON.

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

Deja un listado de muestra en la carpeta antes de llegar al tercer paso, para poder elegir las columnas.

## Según tu TOS

### Navis N4 (Kaleris)

- Con la base, empieza por la consulta de N4 del asistente.
- Con ficheros, pide COARRI, CODECO y BAPLIE de salida, copia de los COPRAR recibidos y una lista de órdenes.
- N4 exporta sus listas a CSV o a Excel. Elige CSV: los libros de Excel no se leen. Las columnas cambian con cada lista, así que no las cambies después de elegirlas.
- El mensaje 322 es de otra norma, ANSI X12, y no se lee.
- Si Kaleris lleva vuestro N4 en la nube, puede que no haya acceso a la base y toque usar ficheros.

### OPUS Terminal (CyberLogitec)

- No hay documentación pública de sus tablas ni de las columnas de sus listados. Pide las dos vistas a tu administrador o a CyberLogitec.
- Con ficheros, pide los cuatro mensajes EDIFACT y la lista de órdenes en CSV.
- OPUS Terminal M, la versión para terminales polivalentes, tiene envíos programados por FTP. Pregunta si sirven para dejar los ficheros en la carpeta.

### CATOS (Total Soft Bank)

- Tampoco hay documentación pública de sus tablas. Pide las dos vistas a tu administrador o a Total Soft Bank.
- Con ficheros, pide los cuatro mensajes EDIFACT y la lista de órdenes en CSV.

## Problemas frecuentes

| Qué pasa | Qué mirar |
| --- | --- |
| Nadie responde en ese puerto, o no contesta | El puerto, y el cortafuegos entre el servidor de OpenTerminal y el del TOS |
| El usuario o la contraseña no son correctos | En MySQL, también la dirección desde la que se le deja entrar |
| La base no acepta el cifrado | Que lo activen, o quitar **Cifrar la conexión** si la red es de confianza |
| El certificado no se puede comprobar | Si es de vuestra entidad, marca **Aceptar su certificado sin comprobarlo** |
| Falta el controlador | Oracle, SQL Server y MySQL necesitan un paquete más. El asistente dice la orden para instalarlo |
| Falta una tabla, o no hay permiso | Que el SQL del usuario se ejecutó entero y en la base correcta. En Oracle, que la tabla lleve delante su dueño |
| La consulta tarda demasiado | Pide una vista más ligera o una réplica, o sube **Leer cada** |
| Las escalas salen a otra hora | La zona horaria del primer paso, o que la base guarde las horas en UTC |
| Una orden no se sitúa | Su bloque está sin emparejar en **Nombres**, o las posiciones se parten mal |
| Una escala no se dibuja en el plan | Le falta la ETD, el muelle o un bolardo |
| Se ha perdido la clave de instalación | Está en `/var/lib/openterminal/clave-instalacion`. Si borras ese fichero y reinicias, el conector crea otra |

Se ha probado contra PostgreSQL y MariaDB, con datos inventados. Las conexiones a Oracle y a SQL Server están escritas, pero sin probar, y si te atascas puedes escribir a [hello@openterminal.eu](mailto:hello@openterminal.eu).
