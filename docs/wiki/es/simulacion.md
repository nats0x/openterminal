# Simulación de incidentes

**Simulación** prueba qué pasaría en la terminal si algo sale mal, el día y a la hora que elijas. Lo ves en 3D, hacia delante y hacia atrás, desde lo que lo causa hasta que vuelve el trabajo. Es una prueba: no cambia nada de tu terminal ni manda nada a tu TOS.

![Un vagón se ha salido de la vía junto a la topera y la zona está acordonada, con la línea de tiempo del incidente debajo](../../../web/img/wiki/simulacion.jpg)

## Preparar una simulación

Todo tiene ya una respuesta, así que puedes pulsar **Simular** desde el principio.

1. **Qué pasa.** Pulsa una tarjeta. Solo salen los incidentes que pueden pasar en tu terminal.
2. **Cuándo.** Se abre con la fecha y la hora actuales. Pulsa el día para elegir otro en el calendario, hasta un año atrás o adelante, y arrastra el punto naranja sobre la línea hasta la hora. Las barras son los movimientos de las grúas de muelle a lo largo de ese día. **Ahora** vuelve a la hora actual. Si un barco llega tarde, solo se elige el día, porque la hora es la de su escala.
3. **Dónde.** Según lo que pase, eliges las grúas, el barco, el bloque, la vía o la bahía. Las grúas salen por el barco que están trabajando a esa hora, y puedes parar una, varias o todas.
4. **Con qué contenedor.** Si se para una sola grúa, cae un contenedor en el muelle o chocan un shuttle y un camión, la lista tiene los que pasan por ahí desde media hora antes hasta hora y media después, con su hora, número, naviera y tamaño. Al elegir uno, la hora es la suya.
5. **Cuánto tardan.** Lo que tarda en llegar la ayuda y lo que dura la reparación, o lo que se retrasa el barco. Con **A medida** escribes otro tiempo.

Abajo sale lo que costaría antes de verlo: una línea con la hora a la que pasa, sus fases y la hora a la que se vuelve al trabajo, las mismas cifras en su peor momento y los barcos siguientes que saldrían tarde. Cambia con cada cosa que eliges.

Si a esa hora no puede ser, se pasa a la siguiente en que sí. La franja roja de la línea del día va desde que ocurre hasta que se vuelve al trabajo. Con los accidentes pasa igual: si donde lo pides no caben los que acuden, ocurre en otro sitio donde sí caben y te lo dice.

| Incidente | Qué tiempos se eligen |
| --- | --- |
| **Se paran grúas**, **Se avería una grúa del patio** | Cuándo llega mantenimiento y cuánto dura la reparación |
| **Un barco llega tarde** | El retraso, de media hora a un día |
| **Cae un contenedor en el muelle** | Cuándo llegan los bomberos y cuánto se tarda en revisar la grúa |
| **Cae un contenedor en el patio**, **Chocan un shuttle y un camión** | Cuándo llega mantenimiento y cuánto se tarda en revisar la máquina |
| **Un tren no frena** | Cuándo llegan los bomberos |
| **El viento tira contenedores** | Cuánto dura el viento fuerte |
| **Caen contenedores al mar** | Cuándo llega la grúa flotante |

Si abres **Simulación** mientras miras un momento pasado en la [línea temporal](moverse.md#linea-temporal), empieza en esa hora.

## Incidentes

| Incidente | Qué pasa |
| --- | --- |
| **Se paran grúas** | Las grúas de muelle que elijas se averían con un contenedor en el gancho y sus camiones esperan hasta que mantenimiento las repara. Cada una se para al llegar a ese punto de su trabajo, como mucho cinco minutos después de la primera. Si los camiones que esperan cortan el paso a otros, se paran también esos y sus grúas |
| **Un barco llega tarde** | Su muelle se queda vacío, con las grúas esperando, hasta que llega. Los barcos que van detrás en ese sitio esperan también |
| **Se avería una grúa del patio** | En un bloque con dos grúas automáticas, una se para a mitad de camino. Las dos van por los mismos raíles y no pueden pasarse, así que se la llevan despacio a su extremo. Hasta que mantenimiento la repara, la otra recorre el bloque entero y ordena también sus contenedores. Los shuttles o AGV de la averiada esperan |
| **Cae un contenedor en el muelle** | Un contenedor se suelta y cae en la calle de la grúa. Se cierra la zona, acuden los bomberos y una ambulancia, y una reach stacker lo retira |
| **Cae un contenedor en el patio** | La carga golpea una pila y tira un contenedor. Nadie entra en el bloque hasta que se corta la corriente |
| **Chocan un shuttle y un camión** | Un shuttle golpea el remolque de un camión en el intercambio de la puerta, que se para hasta que los dos salen de allí y mantenimiento revisa el shuttle |
| **Un tren no frena** | Un tren se lleva la topera y descarrila. Se cierra su vía y siguen las demás |
| **El viento tira contenedores** | El viento pasa del límite, las grúas paran y suben las plumas, y una racha tira los vacíos de arriba |
| **Caen contenedores al mar** | Varios contenedores caen de un buque. Se baliza el agua, se cierra una barrera anticontaminación y una grúa flotante los recupera |

En los dos primeros, si el barco sale tarde, el botón **Ver en el plan de atraques** abre el [plan de atraques](atraques.md#retrasos-y-averias-en-el-plan) con ese retraso ya puesto. Con las escalas o los barcos reales de tu terminal van directos al plan, porque en 3D no hay a quién parar.

## Línea de tiempo

| Qué quieres hacer | Con ratón o dedo | Con teclado |
| --- | --- | --- |
| Ir a un momento | Arrastra la línea | Flechas, de 5 en 5 segundos |
| Ir al principio o al final | Arrastra la línea hasta el borde | `Inicio` y `Fin` |
| Saltar al hito anterior o al siguiente | Los botones a los lados de la pausa | `RePág` y `AvPág` |
| Reproducir hacia delante o hacia atrás | El botón redondo, solo hacia delante | `L` y `J`. Si repites, va más rápido |
| Ir más rápido | Los botones de velocidad: hasta 12× y, si dura horas, hasta 240× | `L` otra vez |
| Parar y seguir | El botón redondo | `Espacio` |
| Probar otra cosa | La flecha, junto al título | `Esc` |

Encima de las cifras están las cámaras de cada incidente y el botón que cambia de día a noche. También puedes mover la cámara a mano, como en el [resto de la terminal](moverse.md).

## Cifras

Salen de contar lo que hace cada grúa y cada vehículo en ese momento, con el incidente y sin él.

| Cifra | Qué cuenta |
| --- | --- |
| **Grúas paradas** | Las que esperan por culpa del incidente |
| **Vehículos en cola** | Los camiones y shuttles que no pueden seguir |
| **Movimientos sin hacer** | Los que ya se habrían hecho y siguen pendientes |
| **Minutos de retraso** | Lo que tardará de más en salir el buque o el tren. Al buque se le descuentan los seis minutos que lleva de margen. Si sus grúas se reparten el trabajo, al lado sale lo que se retrasaría **sin reparto** |

La última cifra son los movimientos por hora en ese momento, junto a los que habría sin el incidente.

## Reparto del trabajo entre grúas

Cuando se paran grúas de muelle, las demás del mismo barco pueden coger parte de lo que les quedaba, y el barco sale antes que si cada una siguiera solo con lo suyo. La simulación busca el reparto con el que sale antes y dice cuál es el primer cambio: a qué hora, qué grúa coge movimientos, cuántos y de cuál.

- Las grúas van por los mismos raíles y no se cruzan. Entre dos que trabajan hay al menos tres bahías, unos 38 metros.
- La averiada no se mueve de su sitio. Mientras no se repara, nadie la pasa ni trabaja en las bahías que tapa.
- Cada vez que una grúa va a las bahías de otra, o vuelve a las suyas, pierde tres minutos.
- Ninguna va más deprisa. Los movimientos sin hacer son los mismos con reparto o sin él, y lo que cambia es quién los hace.
- La que acaba su turno antes que el barco termina lo suyo y no coge más. Si es la que se para, acaba más tarde, y el barco solo se retrasa si llega a acabar después que las demás.
- Con una sola grúa, o si se paran todas a la vez, no hay reparto y el barco se retrasa lo que dure la parada.

Lo mismo se aplica cuando las grúas de muelle se paran por otro incidente: un contenedor que cae, una grúa del patio averiada o el viento.

**En 3D no se ve el reparto.** Cada grúa sigue en su bahía, porque el recorrido de sus camiones pasa por ella. Los cambios se calculan para después de lo que ves, salvo que esperar tanto retrase el barco.

El cálculo compara muchos repartos y se queda con el mejor que encuentra. En casos pequeños casi siempre es el mejor posible, y en barcos con muchas grúas puede haber otro algo mejor. No cuenta con grúas libres ni de otros barcos, ni mira si el patio da abasto.

## Qué es inventado

Los incidentes, sus causas y sus horas son inventados. Los pasos son los habituales en una terminal, con los medios cerca y todo a la primera: en la realidad, levantar una locomotora o revisar una grúa puede llevar horas o días. No sirve como plan de emergencia.

Lo que cae, vuelca, flota o descarrila sale de un cálculo con pesos, rozamientos y fuerzas publicados: el viento solo tira los contenedores que puede mover, y del tren se sale lo que pasa del final de la vía. Son supuestos el rebote, la carga de cada contenedor y la velocidad a la que llega el tren.

También son inventados las bahías en las que está el trabajo de cada grúa, que se reparte según los contenedores que hay en cubierta, la distancia entre grúas y los tres minutos de cada cambio. El reparto no sirve para operar una terminal real. Con los barcos reales de tu terminal no hay reparto, porque no se sabe qué le queda a cada grúa.
