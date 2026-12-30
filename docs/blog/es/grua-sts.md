# Cómo funciona una grúa STS: el ciclo y sus movimientos por hora

Una grúa STS (*ship to shore*), o grúa pórtico de muelle, coge los contenedores del barco por las esquinas y los baja al muelle. Lo consigue con un carro que corre por una viga y un spreader que cuelga de él. En un puerto grande hace [entre 25 y 40 movimientos por hora, según un informe de la UNCTAD de 2017](https://unctad.org/system/files/official-document/rmt2017ch4_en.pdf), es decir, uno cada minuto y medio o dos minutos y medio.

## Las partes que se mueven

La grúa va sobre raíles a lo largo del muelle y se coloca delante de una bahía del barco. La pluma es la parte de la viga que queda sobre el agua. Por la viga corre el carro, normalmente con la cabina del maquinista, que trabaja mirando hacia abajo. Del carro cuelga el [spreader](../../wiki/es/glosario.md), un marco que se ajusta al largo del contenedor.

![La pluma azul de una grúa de muelle sobre un portacontenedores, con el spreader amarillo colgado de sus cables junto a la carga de cubierta](../../../web/img/wiki/pluma.jpg)

Estas son las medidas que [da Konecranes para sus grúas STS](https://www.konecranes.com/system/files/2024-04/7593_sts_monobox_technical_doc_v1.pdf). Cambian con el modelo y con el tamaño de los barcos que atiende.

| Dato | Margen |
| --- | --- |
| Alcance desde el raíl del lado del agua | 65 a 75 m |
| Altura máxima sobre el raíl | 52,5 a 57,5 m |
| Elevación con carga | 75 a 90 m/min |
| Elevación en vacío | 150 a 180 m/min |
| Velocidad del carro | 180 a 300 m/min |

## El ciclo de descarga, paso a paso

1. **Bajar a la bodega.** El spreader entra vacío en las guías de la celda, unos carriles verticales que lo llevan hasta el contenedor. En la mayoría de las cubiertas no hay guías y el maquinista tiene que centrarlo.
2. **Coger.** El spreader se apoya en el techo y sus cuatro twistlocks entran en las esquinas y giran. La grúa no debe izar hasta que los sensores confirman que están cerrados.
3. **Izar.** Los primeros metros van despacio, para comprobar que el contenedor sale libre. Después sube hasta librar las pilas que hay en el camino.
4. **Cruzar.** El carro va hacia tierra. Si la altura lo permite, empieza a moverse antes de acabar de subir, y frena de modo que la carga no llegue balanceándose.
5. **Dejar.** El contenedor baja sobre un camión o un AGV, o al suelo si lo recoge un shuttle. Los de cubierta suelen traer debajo piezas de fijación, que los operarios quitan en el muelle.
6. **Volver.** Los twistlocks se abren, el spreader sube vacío y el carro regresa al barco.

En la [demo](https://demo.openterminal.eu/) puedes pulsar una grúa de muelle y ver cómo descarga, con movimientos simulados. Lo que ocurre después con el contenedor está en [cómo funciona una terminal](../../wiki/es/terminal.md).

## Cuánto tarda un ciclo

Este ejemplo inventado usa las velocidades de la tabla. La grúa sube y baja 30 metros a cada lado, a la misma velocidad, y el carro recorre 50 metros de ida y 50 de vuelta.

| Parte | Recorrido | Tiempo |
| --- | --- | --- |
| Subir y bajar con carga | 60 m | 40 a 48 s |
| Subir y bajar en vacío | 60 m | 20 a 24 s |
| Carro, ida y vuelta | 100 m | 20 a 33 s |
| Total | 220 m | 80 a 105 s |

Ese total daría entre 34 y 45 ciclos por hora. Los arranques, los frenazos, el centrado y el cierre de los twistlocks lo alargan. Subir y mover el carro a la vez lo acorta. Una celda al fondo de la bodega tarda más que una de cubierta cerca del muelle.

## Dos contenedores de 20 pies a la vez

Con un spreader doble, la grúa mueve en un ciclo dos contenedores de 20 pies, uno detrás del otro, si están a la misma altura y caben en el límite de peso.

Liebherr da para una de sus gamas [40 o 50 toneladas con un contenedor y 65 con dos](https://www.liebherr.com/shared/media/maritime-cranes/downloads-and-brochures/brochures/lcc/liebherr-sts-cranes-technical-description.pdf). Un contenedor puede llegar a [36 toneladas brutas según la norma ISO 668](https://en.wikipedia.org/wiki/ISO_668), así que dos al máximo sumarían 72 y esa grúa los cogería de uno en uno. Al comparar ritmos hay que mirar si esa izada cuenta como un movimiento o como dos.

## Qué baja los movimientos por hora

La media depende de la región: el informe de la UNCTAD da [unos 20 movimientos por grúa y hora en África occidental, de 25 a 30 en Sudáfrica y de 35 a 40 en Asia](https://unctad.org/system/files/official-document/rmt2017ch4_en.pdf). Lo que más frena es esto:

- **Esperar al vehículo.** Sin un camión o un AGV debajo, el contenedor se queda colgado. Con shuttles, la grúa lo deja en el suelo y sigue.
- **Abrir la bodega.** Muchas tapas las levanta la propia grúa, y ese viaje no mueve ningún contenedor.
- **Cambiar de bahía.** La grúa entera se desplaza por el muelle.
- **El trincaje.** Hay que soltar las barras de los contenedores de cubierta antes de izarlos.
- **Las remociones.** Un contenedor que sigue viaje puede estar encima del que se descarga.

## Qué se rompe y cuándo se para

Un contenedor puede engancharse en las guías mientras sube. El tirón pasa a los cables y a la estructura, y por eso hay grúas con protección contra enganches. También se averían los twistlocks y los sensores del spreader, que recibe un golpe en cada apoyo.

El viento detiene la grúa entera. Konecranes fija el límite de trabajo en [20 m/s, unos 72 km/h](https://www.konecranes.com/system/files/2024-04/7593_sts_monobox_technical_doc_v2.pdf), y cada terminal puede parar antes. El viento puede arrastrar una grúa por el raíl, y la guía que publica PEMA recomienda [frenos, anemómetro, pasadores de tormenta y anclajes en las esquinas](https://www.pema.org/quay-cranes-minimum-safety-features-updated/).

Cuando una grúa se para, sus vehículos hacen cola y el barco puede salir tarde. La página de [simulación de incidentes](../../wiki/es/simulacion.md) explica cómo probar una avería y ver los movimientos que se pierden.
