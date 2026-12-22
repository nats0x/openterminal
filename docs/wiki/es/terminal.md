# Cómo funciona una terminal

Qué pasa con un contenedor desde que llega el barco hasta que sale por la puerta o en tren, con las máquinas que lo mueven.

![La terminal entera desde el agua, con el muelle delante, el patio detrás y la puerta al fondo](../../../web/img/wiki/terminal.jpg)

## Las cuatro zonas

| Zona | Qué se hace | Quién trabaja |
| --- | --- | --- |
| Muelle | Cargar y descargar barcos | Grúas STS |
| Patio | Guardar los contenedores hasta que salen | Grúas RTG o RMG |
| Puerta | Recibir y despachar camiones de calle | Lectura de matrículas y control |
| Tren | Cargar y descargar vagones | Grúa pórtico sobre raíles |

Entre una zona y otra, los contenedores van en camiones de terminal, que no salen a la calle.

## 1. El barco atraca

Dos remolcadores acompañan al barco hasta su sitio en el muelle, que se dice con el número de sus bolardos. Ese sitio y sus horas se deciden antes, en el [plan de atraques](atraques.md).

![Un portacontenedores entra en el puerto con dos remolcadores y el muelle lo espera con las plumas levantadas](../../../web/img/barcos.jpg)

## 2. La grúa de muelle descarga

La STS baja la pluma sobre el barco. El spreader coge el contenedor por las cuatro esquinas y lo deja en un camión que espera debajo. En un barco grande trabajan varias grúas a la vez, cada una en su bahía.

![Grúas STS trabajando sobre un portacontenedores](../../../web/img/wiki/sts.jpg)

## 3. El camión lo lleva al patio

El camión sigue el sentido de las calles hasta el carril del bloque que le toca y se para junto a la grúa de patio.

## 4. La grúa de patio lo apila

La RTG lo coge del camión y lo deja en su hueco. Trabaja a caballo de las filas y del carril de los camiones.

![Una grúa RTG en su bloque, con las filas de contenedores debajo](../../../web/img/wiki/rtg.jpg)

## 5. Sale por la puerta o en tren

Un camión de calle entra por la puerta, recoge el contenedor en el bloque y se va. Los que siguen por ferrocarril van a la grúa del tren.

![Un camión de calle llega a la puerta de la terminal](../../../web/img/wiki/puerta.jpg)

La exportación hace el mismo camino al revés: entra por la puerta o en tren, espera en el patio y sube al barco. En un transbordo, el contenedor llega en un barco y se va en otro.

## Cómo se dice dónde está un contenedor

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
