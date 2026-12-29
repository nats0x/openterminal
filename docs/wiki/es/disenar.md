# Diseño de la terminal

En **Diseñar** dibujas tu terminal sobre un plano a escala. Al pulsar **Aplicar en 3D** aparece con sus grúas, camiones y buques trabajando.

![El plano en relieve, con las herramientas a la izquierda y las medidas del bloque elegido a la derecha](../../../web/img/editor.jpg)

## Herramientas

| Herramienta | Cómo se usa |
| --- | --- |
| **Elegir** | Pulsa una pieza para ver sus medidas. Para cambiarla de sitio pulsa **Mover** en su panel y arrástrala, o arrastra sus cuadros blancos para cambiar el tamaño. Al acabar, pulsa **Listo** |
| **Varias** | Rodea las piezas que quieras elegir, o púlsalas una a una |
| **Calle** | Pulsa donde falta una y se pone la que cabe, de cruce a cruce. También puedes arrastrar para dibujarla y doblar la esquina sin soltar |
| **Bloque** | Elige uno del catálogo y pulsa donde va |
| **Zona** | Elige en el catálogo una nave, unas oficinas, una explanada o la que necesites y pulsa donde va |
| **Buque** | Pulsa en el muelle donde atraca |
| **Vías** | Pulsa donde va la primera vía, a un lado de la puerta |
| **Pre-gate** | Pulsa fuera de la valla, donde está el control |

Con un bloque o una zona del catálogo, el plano enseña cómo quedaría debajo del puntero. Si no cabe entre las calles y las piezas de al lado, se ajusta al hueco. Para darle otra medida, arrastra la superficie. Con **Mayús** pones varias seguidas.

![Una nave del catálogo antes de ponerla en su sitio](../../../web/img/wiki/catalogo.jpg)

Mientras dibujas o mueves ves los metros, los m² y la distancia hasta las piezas de al lado. Las piezas se pegan a las calles y entre ellas, y una línea marca con cuáles quedan a ras. Ninguna sale de la terminal: si la llevas más allá, se queda en el borde.

### Selección múltiple

Con varias elegidas puedes moverlas juntas con **Mover**, alinearlas, repartirlas con los mismos huecos, duplicarlas, quitarlas o cambiar las medidas que tienen en común. Con la herramienta **Elegir** se añaden más pulsándolas con **Mayús**.

### Vista

| Qué quieres hacer | Con ratón | En pantalla táctil |
| --- | --- | --- |
| Desplazarte | Arrastrar | Arrastrar |
| Acercarte o alejarte | Rueda | Pellizcar |
| Girar e inclinar | Arrastrar con el botón derecho | Los botones de abajo a la derecha |

Con el plano inclinado se ve la altura de las pilas, las grúas y los edificios, y se dibuja igual que desde arriba.

## Planos de ejemplo

**Planos** abre una galería con una terminal en blanco, la de ejemplo, una automática, la de Róterdam que abre la demo, la del Báltico, una con varios muelles y otra por cada forma de muelle. Al pulsar una cambia la terminal entera: tierra, calles, bloques, grúas y buques. Si no te convence, **Deshacer** devuelve la que tenías.

![La galería de planos para empezar](../../../web/img/wiki/planos.jpg)

## Forma del muelle

| Forma | Qué es |
| --- | --- |
| **Recta** | Un solo frente |
| **En L** | El frente y un muelle hacia tierra en un lado |
| **En U** | Una dársena con buques en las dos paredes |
| **Dos U** | Dos dársenas con una lengua de patio en medio |
| **Recta y U** | Un frente largo y una dársena al final |
| **Espigón** | Un muelle que sale al agua, con buques a los dos lados |

![Dos dársenas dibujadas en el editor](../../../web/img/muelle-forma-editor.jpg)

**Invertir izquierda y derecha** da la vuelta al plano, por ejemplo para tener la L a la izquierda.

![La misma terminal en 3D](../../../web/img/muelle-forma-dos-u.jpg)

### Tramos

El muelle es una fila de tramos rectos, cada uno con su ángulo. Pulsa uno en el borde del agua, o en la lista de la derecha, y podrás:

- Cambiarle el largo y el ángulo. Pulsa **Mover** y arrastra sus cuadros blancos, que se pegan a los ángulos rectos, o escribe los metros y los grados: 0 va a lo largo, 90 hacia tierra y −90 hacia el agua.
- Ponerlo a lo largo, hacia tierra, hacia el agua o hacia atrás, en **Dirección**.
- Añadir otro tramo antes o después, o quitarlo.
- Abrir una dársena en medio, si mide 330 m o más.
- Ponerle nombre. Si lo dejas vacío es Muelle 1, Muelle 2 y así, de izquierda a derecha.
- Decidir si atracan buques o si solo queda el muro.

El patio sigue al muelle cuando cambias un tramo. Si alguna calle o algún bloque estorba, las calles y los bloques se rehacen enteros y un aviso te lo dice.

Cada muelle numera sus bolardos desde el B01. Para pasar un buque de un muelle a otro, púlsalo y elige **Muelle**.

### Maniobra de entrada

El buque llega por fuera, para delante de su muelle y dos remolcadores lo giran en aguas abiertas. Después avanza por la dársena y se arrima. En la pared izquierda entra de proa y en la derecha, de popa, y sale por el mismo camino.

![Un buque entra en la dársena con dos remolcadores](../../../web/img/muelle-forma-entrada.jpg)

Por eso una dársena necesita ancho. Con dos buques de 240 m, uno en cada pared, hacen falta unos 127 m. Si no llega, el aviso dice cuántos metros faltan.

## Modelos de buque

La herramienta **Buque** abre un catálogo con 36 modelos reales de portacontenedores, dibujados a la misma escala. Elige uno y pulsa en el muelle.

![El catálogo de buques al lado del plano, con tres modelos distintos atracados](../../../web/img/wiki/catalogo-buques.jpg)

| Capacidad | Modelos |
| --- | --- |
| Hasta 3.000 TEU | Feeder, Feeder con grúas, Feeder de GNL, Feeder de metanol, Feedermax con grúas, Bangkokmax, Chittagongmax con grúas, Reefer con grúas, Handy, Puente en la proa |
| De 3.000 a 9.000 TEU | Manga ancha con grúas, WAFmax con grúas, Panamax, Post-Panamax, Sammax, Clase S |
| De 9.000 a 17.000 TEU | Cap San, Neo-Panamax, Clase E, Clase H, Puente en la proa |
| Más de 18.000 TEU | Triple E, Evergreen G, COSCO Universe, OOCL Hong Kong, Jacques Saadé, Hamburg Express, MSC Gülsün, HMM Algeciras, Evergreen A, ONE Innovation, OOCL Spain |

Cada modelo tiene su manga y sus alturas de carga, y lleva en su sitio la caseta, las chimeneas, el deflector de la proa y las grúas de a bordo. Los que solo tiene una naviera van con sus colores.

Hay nombres que dicen dónde está su límite: los puertos de Bangkok y Chittagong, los de África occidental en el WAFmax, los de Sudamérica en el Sammax y las esclusas de Panamá, las antiguas en el Panamax y las nuevas en el Neo-Panamax.

El buque se pone con la eslora habitual de su modelo o, si no hay sitio, con la más corta de su clase. **Modelo**, en el panel del buque, lo cambia por otro. Si el nuevo no cabe donde está, pasa al hueco libre más cercano, y si admite menos STS se quitan las que sobran.

Con **Según la eslora** el buque no sigue ningún modelo, y puedes darle cualquier medida entre 120 y 400 m.

## Fondo y patio

Sin nada elegido, en el panel están el fondo de la terminal, el ancho de las calles nuevas y las máquinas que van del muelle al patio. **Rellenar el patio** pone calles y bloques iguales. En las terminales con varios muelles se eligen las filas de bloques que hay detrás de ellos, y con 0 los muelles de los lados llegan hasta la valla.

Si un lado del patio llega más atrás que la valla de la puerta, elígelo en **Más fondo a un lado**. Salen dos datos más: dónde empieza, desde el centro de la terminal, y hasta dónde llega. Los bloques y las calles de ese lado pueden ocupar ese suelo, y la carretera del puerto pasa por detrás.

Ahí también se elige el color de las grúas de muelle y el de las de patio, entre los más vistos en los puertos o cualquier otro. Con **Color de cada fabricante** puesto en Ajustes, cada grúa con marca lleva el de la suya.

## Calles

Con la herramienta **Calle** se ve debajo del puntero la que cabe en ese hueco, unida a las que ya hay. Al pulsar se queda puesta. Si después la mueves, las que acaban en ella la siguen.

![Una calle nueva que va de cruce a cruce, antes de ponerla, sobre el plano en relieve](../../../web/img/wiki/calles.jpg)

En su panel eliges si es de dos sentidos o de uno solo. Las de uno llevan flechas, y los camiones que iban en contra buscan otro camino. Si un bloque, las grúas de un buque o el intercambio se quedan sin camiones por eso, sale un aviso.

En **Ángulo** pones los grados que se inclina, hasta 45 a cada lado. Una calle inclinada se mueve sola y se une a las que cruza.

Cuando a un bloque o a un buque le falta una calle, su panel tiene el botón **Poner la calle que falta**.

## Puertas, pre-gates y recorrido

La puerta se mueve como una pieza más. Tiene de uno a seis carriles por sentido.

**Añadir otra puerta**, en el panel de la puerta, abre una más en la valla, hasta cuatro. Cada una tiene sus carriles, su tipo y su acceso por carretera, y los camiones de calle entran por la que les queda más cerca de su bloque, o por otra si esa ya tiene muchos. El intercambio y las oficinas van solo en la primera.

Un **pre-gate** es un primer control fuera de la valla. Un arco lee la matrícula y el contenedor, el conductor se identifica en un kiosco y el camión sigue hasta la puerta. Al lado hay un aparcamiento para los que llegan antes de su hora. Puedes poner hasta 12 donde estén en tu terminal, delante de la puerta, a un lado o a varios cientos de metros, y la carretera se traza sola para pasar por ellos.

**Recorrido de los camiones**, en el panel de cada puerta, dice por qué pre-gates pasan los suyos y en qué orden. Dos puertas pueden compartir el mismo. Con más de una puerta, **Salida de los camiones** elige por cuál se van, salvo en la del intercambio, donde entran y salen por la misma.

Al elegir una puerta o un bloque, el plano dibuja el camino que hacen sus camiones de ida y de vuelta.

![Una puerta elegida en el plano, con los dos pre-gates por los que pasan sus camiones y el camino dibujado](../../../web/img/wiki/recorrido.jpg)

En **Tipo** se elige cómo es, con un dibujo de cada una: cabinas, pórtico automático sin cabinas, gran marquesina, gran arco, velas tensadas, dientes de sierra, tejado de teja, edificio puente, de contenedores o intercambio con shuttles. Este último necesita a un lado de la puerta un terreno de 85 × 117 m para los muelles donde los camiones se cargan y descargan, y el plano avisa si no cabe. Los shuttles llevan los contenedores a dos bloques del patio, que dejan de recibir camiones, por una calle propia que también necesita sitio libre hasta la última calle.

**Oficinas**, en el panel de la puerta, cambia el edificio que hay junto a ella.

## Formatos de edificio

**Formato**, en el panel de una zona de edificio, elige cómo es. El catálogo de la herramienta **Zona** los enseña en los mismos grupos.

![La torre de control y las oficinas, entre jardines y árboles](../../../web/img/wiki/edificios.jpg)

| Grupo | Formatos |
|---|---|
| Oficinas | Sede de cristal, torre curva de vidrio, oficinas en voladizo, dos edificios con pasarela, oficinas con celosía, con patio, en terrazas y en contenedores, edificio portuario de ladrillo, pabellón de cubierta verde y módulos prefabricados |
| Edificios de personal | Torre de control, torre de control redonda, comedor y vestuarios, enfermería, centro de formación y aparcamiento en altura |
| Edificios de trabajo | Nave sencilla, taller de máquinas, nave de consolidación, almacén automático, nave frigorífica, lavado y reparación de contenedores, inspección con escáner, puesto de inspección fronteriza, escáner de contenedores, parque de bomberos, combustible e hidrógeno y carga de AGV |
| Instalaciones | Subestación eléctrica y estación de bombeo |

Cada uno se adapta al ancho, al fondo y a la altura de su zona, y en una zona larga caben varios seguidos.

## Acceso de los edificios

Los edificios de gente, como las oficinas o la torre de control, y los aparcamientos no se unen a las calles donde trabajan las grúas. Tienen una calle de personal que sale de la carretera del puerto, con aceras, árboles y una barrera, y una valla los separa del patio. Los que están juntos comparten calle.

Los de trabajo, como el taller, la consolidación o la inspección, tienen su vial hasta una calle del patio. Una instalación, como la subestación, no tiene ninguno.

Un edificio de gente sin paso libre hasta la carretera queda dentro de su valla, con una acera hasta la calle más cercana y un paso de peatones cuando al otro lado hay sitio.

**Acceso**, en el panel de la zona, cambia lo que hace un edificio o un aparcamiento: por fuera de la valla, por una calle del patio o solo a pie.

## Medidas de un bloque

El panel de un bloque lo dibuja a escala, visto desde un extremo, con su grúa y sus contenedores. Al pulsar una casilla, el bloque pasa a tener esas filas y esas alturas. Los TEU y los m² cambian a la vez.

En **Ángulo** se gira, hasta 45 grados a cada lado, para ponerlo en línea con un muelle que no es recto. Al pulsar **Mover**, sus cuadros blancos lo estiran a lo largo de su propio lado.

![El panel de un bloque, con su dibujo, su grúa y sus contenedores](../../../web/img/wiki/panel-bloque.jpg)

## Patio manual, semiautomático y automático

Cada bloque tiene su manejo, así que una terminal puede mezclar los tres:

- **Manual**: RTG con maquinista en la cabina.
- **Semiautomático**: RTG sin cabina, llevada desde la sala de control.
- **Automático**: grúa sobre raíles, con el bloque vallado.

El camión carga al lado de la pila. Un bloque automático puede tener también zonas de transferencia en sus extremos, para los shuttles o AGV del muelle o para camiones de calle, y entonces los contenedores entran y salen por ahí. Con una en cada extremo lleva dos grúas, y cada una trabaja en su mitad. Donde estaba el carril de camiones caben tres filas más.

## Contenido de los bloques

En **Contenido** eliges si el bloque es de carga general, de reefers o de mercancías peligrosas. Los reefers llevan sus tomas y sus luces, y también puedes poner solo unas filas en un extremo de un bloque general. Para eso pulsa una bahía en el dibujo de **Extremos**. Las mercancías peligrosas se reparten por clases, una en cada bahía.

Entre las zonas están **Conexión reefer** y **Zona IMO**, que guardan lo mismo sin una grúa propia.

## Fabricantes de grúas

**Fabricante de la grúa** da al bloque elegido el modelo de Konecranes, ZPMC, Kalmar, Liebherr o Künz, según su manejo. Las grúas de muelle y los shuttles o AGV se eligen en el panel sin nada elegido, donde también está la STS sin cabina, con control remoto de ABB.

## Superficies

Sin nada elegido, al final del panel están los m² de calles, bloques, zonas y vías, y los TEU que caben. Los TEU son huecos: dos por contenedor de 40 pies, por filas y alturas.

## Avisos

El primer aviso se lee abajo, sobre el plano, y cada pieza afectada lleva una señal.

- **En rojo**, lo que impide aplicar el plano: piezas que se pisan, se salen o quedan sobre el agua, un buque que no cabe en su muelle, una dársena estrecha o dos grúas que se tocan en una esquina.
- **En amarillo**, lo que deja algo parado: un bloque sin calle en los dos extremos o una grúa sin calles a los lados.

Pulsa el aviso para ir a la pieza. Si hay más, cada pulsación pasa al siguiente.

## Límites

| Medida | De | A |
| --- | --- | --- |
| Ancho de la terminal | 200 m | 7.000 m |
| Fondo | 150 m | 5.000 m |
| Largo de un tramo de muelle | 40 m | 4.000 m |
| Tramos de muelle | 1 | 30 |
| Ancho de un espigón | 80 m | |
| Puertas | 1 | 4 |
| Pre-gates | 0 | 12 |
| De un pre-gate a la valla | 75 m | 600 m |
| Calles, bloques y zonas | | 150 de cada |
| Ancho de calle | 12 m | 20 m |
| Largo de un bloque | 52 m | 420 m |
| Filas de un bloque | 5 | 10 |
| Filas de un bloque con zona de transferencia | 8 | 13 |
| Alturas de un bloque | 1 | 6 |
| Eslora | 120 m | 400 m |
| Buques | 1 | 8 |
| Vías de tren | 0 | 10 |
| Grúas de tren, desde 4 vías | 1 | 4 |

- El muelle, las calles y los bloques pueden ir en ángulo. Los edificios, las vías y las puertas van rectos.
- Las puertas van en el lado de tierra, en la misma valla, a 85 m o más de la calle a la que llegan.
- Un muelle curvo se dibuja con varios tramos rectos.
- El muelle va de un lado al otro de la terminal y no puede cruzarse consigo mismo.
- En un muelle muy cargado de grúas puede quedar alguna parada, si sus camiones no encuentran hueco entre los demás.
- Las vías no cruzan calles. Van de la puerta a un lado de la terminal o, con **Entre dos puntos**, de donde digas a donde digas.
- Los trenes y sus grúas salen del largo que queda entre los topes y la curva. Con sitio de sobra los trenes llegan a 700 m, y si falta hay menos grúas.
- Para que los camiones entren hasta el tren, dibuja una calle junto a las vías que pase por los dos extremos de sus grúas y llegue a la puerta. Los ramales salen solos.

## Guardar el plano

El plano se queda en tu navegador. En **Planos**, **Guardar archivo** crea un fichero para llevarlo a otro equipo y **Abrir** lo recupera, también a medio dibujar. Los planos de versiones anteriores también se abren. En la aplicación instalada, **Volver al plano común** abre el de todos los puestos, y al aplicarlo se quita el tuyo.

Pon a cada bloque el nombre que usa tu TOS. Así las [órdenes del TOS](tos.md) encuentran su sitio.

## Teclado

| Tecla | Qué hace |
| --- | --- |
| 1 a 8 | Cambian de herramienta, en el orden de los botones |
| Q, E | Giran el plano |
| R, F | Inclinan el plano y lo enderezan |
| N, Mayús N | Eligen la pieza siguiente o la anterior, también las puertas, las vías y los muelles |
| Intro | Pone la pieza de la herramienta en medio de la vista |
| G | Da un cuarto de vuelta al bloque, la zona o el pre-gate, y cambia el sentido de la calle |
| Flechas | Después de pulsar **Mover**, llevan la pieza un metro. Con Mayús, diez |
| Supr | Quita lo elegido |
| Ctrl A | Elige todos los bloques, las zonas y las calles |
| Ctrl D | Duplica bloques y zonas |
| Ctrl Z, Ctrl Y | Deshacer y rehacer |
| Escape | Termina de mover la pieza. Después, suelta la herramienta o la pieza |
