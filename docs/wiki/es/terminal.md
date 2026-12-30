# Cómo funciona una terminal

Qué pasa con un contenedor desde que llega el barco hasta que sale por la puerta o en tren, con las máquinas que lo mueven.

![La terminal desde el aire, con los muelles en los bordes, el patio en medio y la ciudad al fondo](../../../web/img/wiki/terminal.jpg)

## Las cuatro zonas

| Zona | Qué se hace | Quién trabaja |
| --- | --- | --- |
| Muelle | Cargar y descargar barcos | Grúas STS |
| Patio | Guardar los contenedores hasta que salen | Grúas RTG o RMG |
| Puerta | Recibir y despachar camiones de calle | Lectura de matrículas y control |
| Tren | Cargar y descargar vagones | Grúa pórtico sobre raíles |

Entre una zona y otra, los contenedores van en máquinas que no salen a la calle:

| Máquina | Cómo lleva el contenedor |
| --- | --- |
| Camión de terminal | Sobre un remolque, con conductor |
| AGV | Encima, sin conductor |
| Shuttle | Entre sus patas. Lo coge del suelo y lo deja en el suelo, así que ninguna grúa espera |

## 1. El barco atraca

Dos remolcadores acompañan al barco hasta su sitio en el muelle, que se dice con el número de sus bolardos. Ese sitio y sus horas se deciden antes, en el [plan de atraques](atraques.md). Antes, una lancha ha llevado a bordo al práctico, que dirige la entrada.

![Un portacontenedores entra en el puerto con dos remolcadores y el muelle lo espera con las plumas levantadas](../../../web/img/barcos.jpg)

## 2. La grúa de muelle descarga

La STS baja la pluma sobre el barco. El spreader coge el contenedor por las cuatro esquinas y lo deja en un camión o en un AGV que espera debajo, o en el suelo si lo recoge un shuttle. En un barco grande trabajan varias grúas a la vez, cada una en su bahía.

![Grúas STS trabajando sobre un portacontenedores](../../../web/img/wiki/sts.jpg)

## 3. Va al patio

Un camión sigue el sentido de las calles hasta el carril del bloque que le toca y se para junto a la grúa de patio. Un shuttle lo deja en la zona de transferencia, en el extremo de un bloque automático, y un AGV espera allí a que la grúa se lo quite de encima.

Las grúas no van siempre al mismo ritmo. En la demo, una STS se retrasa o se para unos minutos y sus AGV hacen cola en la calle del muelle. Cuando recupera el tiempo, la cola pasa al bloque.

![Un shuttle con un contenedor entre sus patas, en la calle del muelle](../../../web/img/wiki/shuttle.jpg)

## 4. La grúa de patio lo apila

La RTG lo coge del camión y lo deja en su hueco. Trabaja a caballo de las filas y del carril de los camiones. En un bloque automático la grúa va sobre raíles y no hay nadie dentro.

![Una grúa RTG en su bloque, con las filas de contenedores debajo](../../../web/img/wiki/rtg.jpg)

## 5. Sale por la puerta o en tren

Un camión de calle entra por la puerta, recoge el contenedor en el bloque y se va. En una puerta con intercambio se queda fuera del patio: entra marcha atrás en un muelle numerado y un shuttle le pone el contenedor encima. Los que siguen por ferrocarril van a la grúa del tren.

![Un camión de calle sale por la puerta de la terminal](../../../web/img/wiki/puerta.jpg)

![Un shuttle deja un contenedor sobre un camión de calle en el intercambio](../../../web/img/wiki/intercambio.jpg)

La exportación hace el mismo camino al revés: entra por la puerta o en tren, espera en el patio y sube al barco. En un transbordo, el contenedor llega en un barco y se va en otro.

## Contenedores de 20, 40 y 45 pies

Un barco o un bloque los lleva mezclados, y dos de 20 ocupan el sitio de uno de 40.

| Medida | Dónde va | Cómo lo coge la grúa de muelle |
| --- | --- | --- |
| 20 pies | En el suelo, en la bodega o encima de otro de 20 | De dos en dos o de uno en uno |
| 40 pies | En el suelo, en la bodega, encima de otro de 40 o de dos de 20 que estén a la misma altura | De uno en uno |
| 45 pies | Arriba, donde sus puntas no tocan a los de al lado | De uno en uno, con el spreader abierto del todo |

Uno de 20 no va encima de uno de 40, porque a la mitad de su largo no hay esquinas donde apoyarlo.

Un camión de calle trae uno de 40, dos de 20 o uno solo de 20, que a veces viene en un remolque de su medida.

## Reefers y mercancías peligrosas

Un reefer es un contenedor frigorífico y necesita corriente. En el patio va en hileras con tomas, a las que suben los operarios a enchufarlo.

Las mercancías peligrosas llevan un rombo con su clase IMO y se guardan aparte. Hay clases que no pueden ir juntas, y por eso cada bahía guarda una sola y al lado solo tiene otra que puede ser su vecina.

![Un bloque de mercancías peligrosas, con el rombo de su clase en cada contenedor](../../../web/img/wiki/peligrosas.jpg)

## Posición de un contenedor

Cada hueco del patio tiene una dirección. `A05-08-03-2` se lee así:

| Parte | Qué es | En el ejemplo |
| --- | --- | --- |
| Bloque | El grupo de pilas | A05 |
| Bahía | La posición a lo largo del bloque | 08 |
| Fila | La posición a lo ancho | 03 |
| Altura | El nivel, contado desde el suelo | 2 |

![Un bloque visto desde su extremo, con las filas, las alturas y el carril de los camiones](../../../web/img/wiki/bloque.jpg)

Cada TOS la escribe a su manera, con guiones, con puntos o todo junto. En el barco se usa la misma idea: bahía, fila y nivel.

## Quién da las órdenes

El TOS decide qué contenedor se mueve, con qué máquina y a qué hueco. Cada una de esas decisiones es una orden de trabajo. OpenTerminal [lee esas órdenes](tos.md) y enseña dónde están.
