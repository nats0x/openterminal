# Barcos reales

OpenTerminal puede enseñar qué barcos esperas, dónde está cada uno y a qué hora llegaría según su posición. Hacen falta tres cosas: un listado de escalas, una fuente de posiciones AIS y los dos extremos del muelle. Solo funciona en la aplicación instalada, con el conector. La demo pública usa barcos simulados y no pide nada.

Las horas por posición son una estimación. No sirven para navegar ni para dar órdenes a un barco.

## Puesta en marcha

1. Dibuja tu terminal en **Diseñar**, con la longitud real del muelle.
2. En un mapa en línea, pulsa con el botón derecho en cada extremo del muelle principal y copia la latitud y la longitud. Primero el extremo izquierdo y después el derecho, **visto desde el agua**.
3. Elige la fuente de posiciones del apartado siguiente.
4. Arranca el conector:

   ```sh
   npm run build
   QUAY_FOLDER=/ruta/de/la/carpeta \
   QUAY_AIS=http://192.168.1.50:8100 \
   QUAY_ENDS="60.2111324, 25.1941971; 60.2159992, 25.1859245" \
   TZ=Europe/Madrid npm start
   ```

5. Deja en la carpeta el listado de escalas y abre `http://127.0.0.1:8788`.

| Variable | Uso |
| --- | --- |
| `QUAY_AIS` | Dirección de tu AIS-catcher, `openwaters`, `aishub` o `digitraffic` |
| `QUAY_AIS_KEY` | Clave de AISHub o de Open Waters. No se escribe en ningún registro ni llega al navegador |
| `QUAY_ENDS` | Los dos extremos del muelle, separados por punto y coma |
| `TZ` | Zona horaria de la terminal, si el equipo tiene otra |

Si la distancia entre los extremos no cuadra con el muelle del plano en más de un 5 %, el panel lo avisa. Si pones los extremos al revés, los barcos atracados caen en tierra.

## De dónde salen las posiciones

Los barcos mercantes emiten su posición por radio, en abierto. Eso es el AIS.

| Fuente | Qué cuesta | Qué hay que pedir | Consulta |
| --- | --- | --- | --- |
| Receptor propio con [AIS-catcher](https://github.com/jvde-github/AIS-catcher) | Unos 200 € una vez | Permiso para poner una antena VHF en alto | Cada 10 s |
| [Open Waters AIS](https://openwaters.io/ais/) | Gratis para probar. [De pago](https://openwaters.io/ais/pricing/) para el uso diario de una empresa, o gratis si aportas tu receptor | Nada para probar | Cada minuto |
| [AISHub](https://www.aishub.net/join-us) | Gratis si compartes tu receptor | Alta y clave | Cada minuto |
| [Digitraffic](https://www.digitraffic.fi/en/marine-traffic/) | Gratis, sin clave | Nada. Solo cubre Finlandia y su entorno | Cada minuto |

Para una terminal, lo recomendable es empezar con Open Waters, que no necesita antena, y poner después un receptor propio: no depende de nadie y ve justo lo que hay delante del muelle.

### Receptor propio

- Un receptor USB RTL-SDR. El 22 de diciembre de 2026 costaba [unos 70 €](https://www.sdrstore.eu/ais-ship-tracking-with-rtl-sdr-antenna-software-setup-guide/).
- Una antena VHF marina con su cable, unos 100 €. Colócala lo más alta posible y con vista al agua: importa más que el receptor.
- Una Raspberry Pi o cualquier equipo con Linux. La Pi 4 [parte de 35 dólares](https://www.raspberrypi.com/products/raspberry-pi-4-model-b/).

Los precios son orientativos. El alcance típico es de 10 a 30 millas.

AIS-catcher es un programa aparte y gratuito. Arráncalo con su servidor web, `AIS-catcher -N 8100`, y pon su dirección en `QUAY_AIS`. OpenTerminal lee `/ships.json`. Ese servidor no pide contraseña, así que déjalo solo en la red local.

### Open Waters

Pon `QUAY_AIS=openwaters`. Sin clave admite 20 consultas de zona por minuto y OpenTerminal hace una. Si tienes un plan o una clave de colaborador, ponla en `QUAY_AIS_KEY`.

- **Uso comercial.** Es gratis mientras montas y pruebas. Una empresa que lo use en su trabajo diario [necesita un plan](https://openwaters.io/terms/commercial-use/) o aportar un receptor que les dé al menos 1.000 mensajes nuevos al día.
- **De dónde salen sus datos.** De AISHub, de receptores de voluntarios y, hasta el 31 de diciembre de 2026, de aisstream.io. En enero puede haber menos barcos: compruébalo en tu puerto.
- **Sin garantía.** El servicio no promete cobertura ni disponibilidad. El panel enseña la edad de cada posición.

### AISHub

Pide un receptor tuyo, y para dar la clave, que vea al menos 10 barcos y funcione el 90 % del tiempo, de media en siete días. Permite el uso comercial y prohíbe pasar los datos en bruto a otros. Si lo ve el público hay que poner «Data: AISHub contributors». El panel ya lo muestra. Lee sus [condiciones](https://www.aishub.net/terms).

## El listado de escalas

Un CSV o un JSON, por la carpeta vigilada o por `POST /api/jobs`, igual que las órdenes. **Cada listado sustituye al anterior**, así que tiene que venir completo.

```csv
Buque;IMO;MMSI;Indicativo;ETA;ETD;Muelle
Marburg;9387592;305978000;V2GK8;2026-12-22T04:00Z;2026-12-23T09:00Z;VD4
```

| Dato | Nombres de columna que reconoce, entre otros |
| --- | --- |
| `vessel` | Buque, Barco, Vessel name, Ship |
| `imo` | IMO, IMO number, Lloyds |
| `mmsi` | MMSI |
| `callsign` | Indicativo, Distintivo, Call sign |
| `eta` | ETA, Llegada, Fecha llegada, Estimated arrival |
| `etd` | ETD, Salida, Fecha salida, Estimated departure |
| `quay` | Muelle, Quay, Berth, Pier |
| `bollardFrom`, `bollardTo` | Bolardo inicio, Bolardo fin |
| `length` | Eslora, LOA, Length |

Hace falta la columna de ETA y una que identifique al barco. Lo mejor es el IMO, que no cambia nunca.

Si tus columnas se llaman de otra manera, guarda un JSON en la carpeta de `QUAY_MAPPING`. A la izquierda va el dato y a la derecha tu columna:

```json
{ "vessel": "Nave", "imo": "Numero", "eta": "Entra", "etd": "Sale" }
```

Los COPRAR, COARRI y BAPLIE que ya cargas añaden su buque si no está en el listado. Sus horas de llegada y salida solo se usan cuando el mensaje las trae.

### Horas

- Una hora con su zona, como `2026-12-22T04:00Z` o `+02:00`, se respeta.
- Si el nombre de la columna lleva UTC o GMT, es UTC.
- En los demás casos es la hora local de la terminal, la de `TZ`.
- El día va siempre antes que el mes: `03/12/2026 14:30` es el 3 de diciembre.

El conector escribe al arrancar la zona que usa. Si no entiende una hora, rechaza el listado entero y dice en qué registro está.

## Cómo se cuadra cada escala con su barco

Por este orden: IMO, MMSI, indicativo y nombre sin acentos ni signos. Si dos barcos encajan o los datos se contradicen, no se elige ninguno y el panel lo dice.

## El panel Barcos

| Estado | Qué significa |
| --- | --- |
| En camino | Navega. Si se acerca, se calcula su hora |
| Entrando | Se acerca y está a 3 millas o menos |
| Fondeado | Parado, y su AIS dice que está fondeado |
| Parado | Sin moverse, ni fondeado ni en el muelle |
| Atracado | En el muelle principal, o amarrado cerca según su AIS |
| Zarpó | Ha dejado el muelle o se aleja al acabar la escala |
| Sin señal | Más de 15 minutos sin posición, o no se recibe y ya debería verse |
| Fuera de alcance | Aún no se recibe y falta más de una hora |
| Más adelante | Otra escala posterior del mismo barco |
| Sin posición | La escala ya pasó y no se recibe el barco |
| Prevista | No hay fuente de posiciones, o la escala viene sin horas |

Arriba, en **Atención**, salen los que llegan o se van con 15 minutos o más de retraso, los que están sin señal y los que tienen dudas. Llevan una franja, un triángulo y el motivo escrito. El botón **Berthing** del menú lleva un punto mientras haya alguno.

La **hora por posición** va en línea recta hasta el muelle y a la velocidad actual. No cuenta canales, prácticos ni esperas, así que lejos del puerto suele salir demasiado temprana. Si el barco está parado, se aleja o no tiene señal, no se da ninguna.

Al pulsar un barco, la cámara va a él. Si está fuera de la escena, señala en el horizonte por dónde viene.

## Qué es real y qué no

Con AIS conectado, en el 3D **solo son reales los barcos**: su sitio, su rumbo, su eslora, su manga y su nombre. Los simulados no salen. El dibujo del casco es genérico y la cubierta va vacía, porque el AIS no dice qué carga llevan.

El patio, la puerta y el tren siguen simulados y la pantalla lo indica. Las grúas de muelle se quedan paradas, para que no parezca que trabajan un barco real.

Si la fuente se cae, no vuelven los barcos simulados: se quedan las últimas posiciones con su antigüedad y un aviso.

## Límites

- Se piden solo los barcos a 50 millas. Al navegador llegan los de tus escalas y los que estén en tu muelle.
- Solo se sitúa bien un muelle principal recto. Un barco en otro muelle sale como atracado, sin hora de llegada.
- Si el barco no emite dónde lleva la antena, su casco puede quedar desplazado hasta media eslora.
- Las escalas y las horas de atraque viven en memoria. Al reiniciar el conector, vuelve a dejar el listado.
- Se ha probado con escalas y posiciones reales de Vuosaari, en Helsinki, por Digitraffic. AIS-catcher y AISHub solo se han probado con respuestas de ejemplo.
