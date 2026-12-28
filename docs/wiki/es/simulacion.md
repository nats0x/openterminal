# Simulación de incidentes

**Simulación** prueba qué pasaría en la terminal si algo sale mal, el día y a la hora que elijas. Lo ves en 3D, hacia delante y hacia atrás, desde lo que lo causa hasta que vuelve el trabajo. Es una prueba: no cambia nada de tu terminal ni manda nada a tu TOS.

![Un tren se ha llevado la topera y los bomberos han cerrado la zona, con la línea de tiempo del incidente debajo](../../../web/img/wiki/simulacion.jpg)

## Preparar una simulación

El menú hace las preguntas en orden y ya trae una respuesta en cada una, así que puedes pulsar **Ver qué pasa** desde el principio.

1. **¿Qué pasa?** Pulsa una imagen.
2. **¿Cuándo?** Elige el día, desde ayer hasta dentro de seis, y mueve la barra hasta la hora. **Ahora** vuelve a la hora actual.
3. **¿Dónde?** Según lo que pase, eliges las grúas, el barco o el sitio. Las grúas salen debajo del barco que están trabajando a esa hora, y puedes parar una, varias o todas.
4. **¿Cuánto tiempo?** Lo que dura el parón, de 15 minutos a 2 horas, o lo que se retrasa el barco, de 1 a 12 horas.

Abajo sale la prueba en una frase. Si a esa hora no puede ser, se pasa a la siguiente en que sí y te lo dice. Con los accidentes pasa igual: si donde lo pides no caben los que acuden, ocurre en otro sitio donde sí caben.

Si abres **Simulación** mientras miras un momento pasado en la [línea temporal](moverse.md#linea-temporal), el menú empieza en esa hora.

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

Si a tu terminal le falta algo para un incidente, su imagen dice qué es.

En los dos primeros, **Plan** abre el [plan de atraques](atraques.md#retrasos-y-averias-en-el-plan) con ese retraso ya puesto. Con las escalas o los barcos reales de tu terminal van directos al plan, porque en 3D no hay a quién parar.

## Línea de tiempo

| Qué quieres hacer | Con ratón o dedo | Con teclado |
| --- | --- | --- |
| Ir a un momento | Arrastra la línea | Flechas, de 5 en 5 segundos |
| Ir al principio o al final | Arrastra la línea hasta el borde | `Inicio` y `Fin` |
| Saltar al hito anterior o al siguiente | Pulsa el hito o los botones de los extremos | `RePág` y `AvPág` |
| Reproducir hacia delante o hacia atrás | Los botones del centro | `L` y `J`. Si repites, va más rápido |
| Ir más rápido | Los botones de velocidad: hasta 12× y, si dura horas, hasta 240× | `L` otra vez |
| Parar y seguir | El botón de pausa | `Espacio` |
| Probar otra cosa | **Cambiar**, junto al título | `Esc` |

Arriba a la derecha están las cámaras de cada incidente y el botón que cambia de día a noche. También puedes mover la cámara a mano, como en el [resto de la terminal](moverse.md).

## Cifras

Salen de contar lo que hace cada grúa y cada vehículo en ese momento, con el incidente y sin él.

| Cifra | Qué cuenta |
| --- | --- |
| **Grúas paradas** | Las que esperan por culpa del incidente |
| **Vehículos en cola** | Los camiones y shuttles que no pueden seguir |
| **Movimientos sin hacer** | Los que ya se habrían hecho y siguen pendientes |
| **Minutos de retraso** | Lo que tardará de más en salir el buque o el tren. Al buque se le descuentan los seis minutos que lleva de margen |

La gráfica compara los movimientos por hora con los que habría sin el incidente. Lo que queda entre las dos líneas es el trabajo perdido.

## Qué es inventado

Los incidentes, sus causas y sus horas son inventados. Los pasos son los habituales en una terminal, con los medios cerca y todo a la primera: en la realidad, levantar una locomotora o revisar una grúa puede llevar horas o días. No sirve como plan de emergencia.
