# Glosario

Términos de terminal de contenedores, tal como se usan en OpenTerminal.

## Grúas y equipos

### STS

*Ship to shore*. Grúa de muelle que carga y descarga el barco. Se mueve a lo largo del muelle sobre raíles. También se llama portainer.

![Grúas STS sobre un portacontenedores atracado](../../../web/img/wiki/sts.jpg)

### RTG

*Rubber tyred gantry*. Grúa pórtico de patio sobre neumáticos. Trabaja a caballo de un bloque y puede cambiar a otro.

![Una RTG a caballo de su bloque](../../../web/img/wiki/rtg.jpg)

### RMG

*Rail mounted gantry*. Grúa pórtico sobre raíles, para patio o para tren.

![Una RMG sobre las vías del tren](../../../web/img/wiki/rmg.jpg)

### ASC

*Automatic stacking crane*. RMG de patio que trabaja sin operador a bordo.

### Spreader

Marco que baja la grúa para coger el contenedor por sus cuatro esquinas.

### Twistlock

Pieza giratoria que fija el contenedor por la esquina, en el spreader, en el camión o a bordo.

### Carro

Parte de la grúa que se mueve a lo largo de la viga y de la que cuelga el spreader. En inglés, *trolley*.

### Pluma

Parte de la viga de una STS que queda sobre el agua. Se levanta para que el barco entre y salga.

### Boje

Conjunto de ruedas de acero que lleva cada pata de una STS o de una RMG. Rueda sobre raíles, como un tren.

![La pata de una STS, con sus bojes sobre el raíl del muelle](../../../web/img/wiki/boje.jpg)

### Camión de terminal

Cabeza tractora que lleva contenedores entre el muelle y el patio sin salir de la terminal.

### Camión de calle

Camión externo que entra por la puerta a dejar o a recoger un contenedor.

![Camiones de calle en los carriles de salida de la puerta](../../../web/img/wiki/camion.jpg)

### Shuttle

Máquina sobre neumáticos que lleva el contenedor entre sus patas y trabaja entre el muelle y el patio. Lo coge del suelo y lo deja en el suelo. En inglés, *shuttle carrier*.

![Un shuttle con un contenedor](../../../web/img/wiki/shuttle.jpg)

### AGV

*Automated guided vehicle*. Vehículo sin conductor que lleva el contenedor encima entre el muelle y el patio.

### Dúo tráiler

Cabeza tractora con dos semirremolques unidos por un dolly. Lleva dos contenedores de 40 pies.

## Patio

### Bloque

Grupo de contenedores apilados que atiende una grúa de patio. Su nombre tiene que coincidir con el del TOS.

![Un bloque con sus filas y alturas](../../../web/img/wiki/bloque.jpg)

### Bahía

Corte transversal de un bloque o de un barco. En el barco, las bahías impares son de 20 pies y las pares de 40.

### Fila

Posición a lo ancho dentro de una bahía.

### Altura

Nivel en la pila, contado desde el suelo. En el barco, los niveles de cubierta empiezan en 80 u 82.

### Zona de transferencia

Extremo de un bloque automático donde los shuttles, los AGV o los camiones dejan y recogen los contenedores.

### Explanada

Zona del patio sin grúa de bloque.

### Remoción

Movimiento de un contenedor que estorba para llegar a otro que está debajo.

### Estancia

Días que un contenedor pasa en el patio. En inglés, *dwell time*.

### Reefer

Contenedor frigorífico. Necesita enchufe en el patio y a bordo.

![Un bloque de reefers con sus tomas](../../../web/img/wiki/reefers.jpg)

### Mercancía peligrosa

Carga que puede arder, explotar, corroer o intoxicar. El código IMDG la reparte en nueve clases, y el contenedor lleva el rombo de la suya en los cuatro costados.

### Puerta

Control por el que entran y salen los camiones de calle. En inglés, *gate*.

![La puerta con sus carriles de entrada y salida](../../../web/img/wiki/puerta.jpg)

### Pre-gate

Primer control de los camiones de calle, antes de llegar a la puerta. El conductor se identifica allí y, si llega antes de su hora, espera en un aparcamiento.

![Un pre-gate con su arco, sus kioscos y el aparcamiento](../../../web/img/wiki/pregate.jpg)

### Intercambio

Zona junto a la puerta donde los shuttles cargan y descargan los camiones de calle, que así no entran en el patio.

![El intercambio, con los camiones en sus muelles numerados](../../../web/img/wiki/intercambio.jpg)

## Muelle y barcos

### Bolardo

Pieza del muelle donde se amarran los cabos. Van numerados y dicen qué tramo ocupa un barco, por ejemplo B02 – B16.

![Bolardos en el borde del muelle](../../../web/img/wiki/bolardo.jpg)

### Dársena

Zona de agua entre muelles donde los barcos atracan y maniobran.

### Práctico

Marino que conoce el puerto y sube a bordo para dirigir la entrada y la salida del barco.

### Remolcador

Barco pequeño y con mucha fuerza que empuja o tira de otro para atracarlo y desatracarlo.

### Eslora

Largo del barco, en metros. En inglés, *length overall* o LOA.

### Manga

Ancho del barco, en metros.

### Calado

Profundidad de la parte sumergida del barco, en metros.

### Escala

Visita de un barco a la terminal, desde que llega hasta que zarpa.

### Ventana de atraque

Horas reservadas en el muelle para la escala de un barco.

### Viaje

Número que la naviera da a cada recorrido. Acaba en el rumbo: N, S, E o W.

### ETA

*Estimated time of arrival*. Hora prevista de llegada al puerto.

### ETB

*Estimated time of berthing*. Hora prevista de atraque.

### ETD

*Estimated time of departure*. Hora prevista de salida.

### Berthing

Atraque. En OpenTerminal es el nombre del [plan de atraques](atraques.md).

### Estiba

Reparto de los contenedores a bordo.

### Celda

Sitio de un contenedor en el barco: bahía, fila y altura.

### Trincaje

Sujeción de los contenedores de cubierta con barras y tensores. OpenTerminal no lo calcula.

### IMO

Número de siete cifras que identifica al barco durante toda su vida.

### MMSI

Número de nueve cifras de la radio del barco. Cambia si cambia de bandera.

### AIS

*Automatic identification system*. Señal de radio con la que un barco emite su posición, su rumbo y su velocidad.

## Contenedores

### TEU

*Twenty-foot equivalent unit*. Medida de capacidad: un contenedor de 20 pies es 1 TEU y uno de 40 son 2.

### High cube

Contenedor de 9 pies y 6 pulgadas de alto, un pie más que el normal.

### Matrícula

Cuatro letras y siete cifras, como MSCU1234566. La última cifra es de control.

### VGM

*Verified gross mass*. Peso bruto verificado del contenedor. El convenio SOLAS lo exige antes de cargarlo. OpenTerminal no lo lee.

### Movimiento

Cada vez que una grúa coge y deja un contenedor. El ritmo de una STS se mide en movimientos por hora.

### Transbordo

Contenedor que llega en un barco y se va en otro sin salir de la terminal.

## Sistemas y mensajes

### TOS

*Terminal operating system*. Programa con el que la terminal planifica y da las órdenes. Navis N4, OPUS Terminal y CATOS son tres de ellos.

### Orden de trabajo

Encargo de mover un contenedor de un sitio a otro con una máquina. En Navis N4 se llama *work instruction*, y en otros sistemas *job order*.

### EDIFACT

Norma de Naciones Unidas para los mensajes entre navieras, terminales y puertos.

### SMDG

Grupo de usuarios que mantiene las guías de los mensajes de contenedores.

### COPRAR

Orden de carga o descarga que recibe la terminal.

### COARRI

Aviso de que un contenedor se ha cargado o descargado.

### CODECO

Aviso de que un contenedor ha entrado o ha salido por la puerta.

### BAPLIE

Plano de estiba del barco, con la celda de cada contenedor.
