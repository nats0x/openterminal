# Tren

Pulsa el tren o su grúa pórtico para abrir la terminal ferroviaria. Hace falta que el plano tenga al menos una vía.

![Un tren sale de la terminal con la locomotora delante, y otros esperan en sus vías](../../../web/video/tren.jpg)

![Una grúa pórtico del tren, con los vagones debajo y los contenedores al lado](../../../web/img/wiki/rmg.jpg)

## Automática

La grúa carga y descarga los trenes sola. El panel dice en qué vía trabaja y cuántos vagones lleva.

Con 4 vías o más hay hasta cuatro grúas a la vez y cada una atiende su parte del tren. El panel dice qué tren entra o sale y qué hace cada grúa.

## Locomotoras

Los trenes son de Renfe Mercancías, Alsa, Captrain, Medway, Continental Rail, Logitren y Transfesa, que mueven mercancías en España con esas mismas locomotoras. Hasta 3 vías llegan con una diésel, y desde 4 también con eléctricas, que suben el pantógrafo donde hay cable.

Cada tren lleva una sola locomotora. Hasta 3 vías entra tirando de los vagones, se suelta, los rodea por otra vía y se engancha en el otro extremo para salir delante. Desde 4 vías los rodea antes de llegar y entra empujándolos, así que ya está en el extremo por el que sale.

Así se entra también en terminales de verdad con vías sin salida, porque una locomotora que entrase delante se quedaría encerrada contra la topera. Se va despacio y alguien vigila la vía desde el primer vagón.

![Ocho locomotoras de varios operadores, cada una con su tren detrás, bajo las grúas pórtico](../../../web/img/wiki/locomotoras.jpg)

## Manual

Con el teclado:

| Tecla | Movimiento |
| --- | --- |
| Flechas izquierda y derecha | Mover el pórtico por la vía |
| Flechas arriba y abajo | Mover el carro |
| R y F | Subir y bajar |
| Espacio | Bloquear o soltar el contenedor |

En el móvil están los mismos mandos en pantalla. **Ver desde la cabina** acerca la cámara al puesto del operador.

Todo es una simulación y no hay ninguna grúa real conectada.

## Lista de trenes

En la demo está en **Barcos y trenes**, en la barra. En la aplicación instalada, en **Berthing**, junto a la lista de barcos. Cada fila tiene la hora a la que llega, que sale de su posición cuando se conoce, y su adelanto o retraso. Debajo, su locomotora está donde va ahora, con los kilómetros que le faltan hasta la terminal.

Al pulsar un tren que está de camino se ve [en marcha](tren.md#tren-en-marcha). Si ya está en la escena, la cámara va a él.

En la demo son los mismos trenes que se ven llegar en 3D, con un recorrido inventado. La lista va a la hora que se está viendo, también en **Historial**.

| Estado | Qué significa |
| --- | --- |
| En camino | Se mueve. Si se acerca, se calcula su hora |
| Parado | Sin moverse, fuera de la terminal |
| Entrando | Se acerca y está a 3 km o menos |
| En la terminal | Ha llegado |
| Salió | Ha dejado la terminal |
| Sin señal | Más de 15 minutos sin posición, o no se recibe y falta menos de una hora |
| Sin posición | Ya no se espera y no se recibe |
| Prevista | Aún no manda su posición, o no hay posiciones |

En **Atención** salen los que llevan 15 minutos o más de retraso y los que no tienen señal.

## Salidas

La pestaña **Salidas** de **Barcos y trenes** ordena por hora los próximos barcos y trenes que se van. En la aplicación instalada está en **Berthing**, en **Lista de salidas**. De cada uno dice cuántos contenedores lleva a bordo, cuándo acaba la carga a este ritmo y cuántos le faltan por llegar.

- A un barco le llegan contenedores de los trenes. Un tren carga lo que dejó el anterior en la pila.
- Pasa a **En riesgo** si alguno de sus contenedores tiene menos de una hora de margen, y dice cuál, en qué tren viene y cuánto le sobra o le falta. El margen cuenta 20 minutos para ir del tren al muelle.
- Al pulsar una fila, la cámara va al barco o al tren.

Los barcos y trenes de esta lista son los simulados, y qué contenedor va a cada barco es inventado. Los trenes salen en las terminales con [4 vías o más](tren.md#automatica). Con barcos reales por AIS la lista no sale.

## Tren en marcha

El tren va por el campo a la velocidad que lleva, con los mismos vagones y contenedores con los que entra después en la terminal. Si está parado en una estación del recorrido, se ve parado.

- **Locomotora**, **Vagones** y **Tren entero** cambian la cámara, que se gira arrastrando.
- El dibujo del tren, abajo, enseña cómo va de cargado, con los huecos libres. Arrastra por él, o usa las flechas del teclado, para ir de un contenedor a otro.
- Pulsa un contenedor para ver su matrícula, su vagón, su peso, a qué hora se descarga y con qué grúa, y si sigue en camión para un barco o se queda en la pila del tren.
- El panel dice la velocidad, los kilómetros que faltan y la hora de llegada.
- Al salir del túnel, la cámara pasa a seguirlo en la terminal.

Solo se ven así los trenes simulados. De los reales se conoce la posición, pero no la carga.

## Trenes reales (GPS)

La aplicación instalada puede enseñar los trenes que esperas y dónde está cada uno. Hacen falta tres cosas:

1. El listado de trenes esperados, con su número y su hora.
2. La posición de cada tren. La da su operador ferroviario, con el GPS de la locomotora. Ninguna fuente abierta publica la de los trenes de mercancías, así que hay que acordarlo con él.
3. El punto por el que el tren entra en la terminal y, mejor, el trazado de la línea que llega hasta él.

### Qué pedir al operador ferroviario

- El mismo número de tren en el listado y en las posiciones.
- Latitud, longitud y hora de cada posición, y la velocidad en km/h si la tiene.
- Una posición cada uno a cinco minutos, también con el tren parado.
- Una dirección que devuelva todo eso en JSON o CSV, y su clave de acceso.

### Conexión

Se prepara con variables del conector, que en el servidor están en `/etc/openterminal/openterminal.env`:

| Variable | Uso |
| --- | --- |
| `QUAY_RAIL` | La entrada del tren, como `"39.4512, -3.2534"`. Para medir por la línea, sus puntos separados por punto y coma, o un fichero con la lista o el GeoJSON. El último punto es la entrada |
| `QUAY_TRAINS` | Dirección que se consulta cada minuto. No hace falta si los datos se envían |
| `QUAY_TRAINS_KEY` | Clave de esa dirección, que va como `Authorization: Bearer`. No se escribe en ningún registro ni llega al navegador |

También se pueden enviar desde el propio servidor, con el mismo token que las órdenes:

```sh
curl -fsS http://127.0.0.1:8788/api/trains \
  -H "Authorization: Bearer $QUAY_TOKEN" --data-binary @trenes.json
```

Un ejemplo de lo que hay que mandar, con datos inventados:

```json
{
  "trains": [
    { "train": "81234", "operator": "Medway", "origin": "Valdeoca", "track": "2",
      "eta": "2026-12-29T14:30:00Z", "wagons": 26 }
  ],
  "positions": [
    { "train": "81234", "lat": 39.7021, "lon": -3.3127, "speed": 62,
      "time": "2026-12-29T13:41:20Z" }
  ]
}
```

El listado y las posiciones pueden ir juntos o por separado, en JSON, GeoJSON o CSV, y con los nombres en español. Cada listado sustituye al anterior, y uno vacío no cambia nada. Una hora sin zona es la hora local de la terminal.

### Hora estimada por posición

- **Distancia.** Por el trazado de la línea. Si no lo hay, o el tren está a más de 5 km de él, es en línea recta y la fila lo dice.
- **Velocidad.** La media de las últimas 4 horas contando las paradas, porque un tren de mercancías espera a menudo en apartaderos. Empieza como si llevara una hora a 50 km/h.
- **Sin hora.** Si el tren se aleja o lleva más de 15 minutos sin señal.
- **Posiciones que no cuentan.** Las repetidas, las de hace más de un día y las que están más lejos de lo que el tren ha podido andar.

La hora por posición y el retraso salen cuando faltan menos de dos horas, o cuando la hora prevista ya ha pasado. Más lejos no se sabe qué paradas le quedan.

### Límites

- Las paradas que quedan por hacer no se conocen. En los recorridos simulados, el error habitual es de unos 5 minutos en la última hora de viaje, de 12 en la anterior y de más de media hora antes.
- En el 3D los trenes siguen siendo simulados, aunque la lista sea real.
- El listado y las posiciones viven en memoria. Al reiniciar el conector hay que volver a enviarlos.
- Se ha probado solo con datos inventados, no con un operador ferroviario.
