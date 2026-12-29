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

Abajo sale lo que costaría antes de verlo: a qué hora y dónde pasa, cuánto se tarda en volver al trabajo, las mismas cifras en su peor momento y los barcos siguientes que saldrían tarde. Cambia con cada cosa que eliges.

Si a esa hora no puede ser, se pasa a la siguiente en que sí, y una marca roja la señala en la línea. Con los accidentes pasa igual: si donde lo pides no caben los que acuden, ocurre en otro sitio donde sí caben y te lo dice.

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

En los dos primeros, el botón **Ver en el plan de atraques** abre el [plan de atraques](atraques.md#retrasos-y-averias-en-el-plan) con ese retraso ya puesto. Con las escalas o los barcos reales de tu terminal van directos al plan, porque en 3D no hay a quién parar.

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
| **Minutos de retraso** | Lo que tardará de más en salir el buque o el tren. Al buque se le descuentan los seis minutos que lleva de margen |

La última cifra son los movimientos por hora en ese momento, junto a los que habría sin el incidente.

## Qué es inventado

Los incidentes, sus causas y sus horas son inventados. Los pasos son los habituales en una terminal, con los medios cerca y todo a la primera: en la realidad, levantar una locomotora o revisar una grúa puede llevar horas o días. No sirve como plan de emergencia.

Lo que cae, vuelca, flota o descarrila sale de un cálculo con pesos, rozamientos y fuerzas publicados: el viento solo tira los contenedores que puede mover, y del tren se sale lo que pasa del final de la vía. Son supuestos el rebote, la carga de cada contenedor y la velocidad a la que llega el tren.
