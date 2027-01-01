# Cuánto pesa un contenedor de 20 y 40 pies, vacío y cargado

Un contenedor de 20 pies vacío pesa unas 2,2 toneladas y uno de 40, unas 3,8. Cargados, su máximo suele estar entre 30,5 y 36 toneladas. La tara y el máximo exactos de cada uno están pintados en su puerta.

## Tara, carga máxima y peso bruto

- **Tara.** Lo que pesa el contenedor vacío, con todo lo que lleva fijo. En un frigorífico incluye la máquina de frío.
- **Carga máxima.** Lo que se puede meter dentro, contando los palés y el material de sujeción.
- **Peso bruto.** La tara más la carga. El peso bruto máximo es el límite que no se puede pasar.

Las taras de la tabla son [valores aproximados que cambian con el fabricante](https://en.wikipedia.org/wiki/Intermodal_container). El límite de la norma ISO 668 [subió en 2016 de 30.480 a 36.000 kg](https://en.wikipedia.org/wiki/ISO_668), pero en cada contenedor vale el que lleva marcado. La carga máxima es la resta.

| Contenedor | Tara aproximada | Carga si el máximo es 30.480 kg | Carga si el máximo es 36.000 kg |
| --- | --- | --- | --- |
| 20 pies | 2.200 kg | 28.280 kg | 33.800 kg |
| 40 pies | 3.800 kg | 26.680 kg | 32.200 kg |
| 40 pies *high cube* | 3.935 kg | 26.545 kg | 32.065 kg |

Con el mismo límite, en uno de 20 cabe algo más de peso que en uno de 40, porque su tara es menor. Por eso la carga densa, como la piedra o el metal, suele ir en los de 20, y la que ocupa mucho y pesa poco, en los de 40.

## Dónde se lee el peso en el contenedor

El peso bruto máximo y la tara van en el extremo de las puertas, [en letras de al menos 50 mm de alto](https://www.bic-code.org/mandatory-operational-marks/). Suelen poner MAX GROSS o MGW para el máximo y TARE para la tara. Algunos añaden NET o PAYLOAD, la carga máxima.

La placa CSC, la del convenio de seguridad de los contenedores, suele ir [remachada por fuera en la puerta izquierda](https://www.bic-code.org/csc-combined-data-plate/). Repite el peso bruto máximo y añade la carga de apilamiento, que es el peso que el contenedor aguanta encima.

![Un bloque del patio visto desde su extremo, con las puertas de los contenedores a la vista y pilas de distinta altura junto al carril de los camiones](../../../web/img/wiki/bloque.jpg)

## Cómo se sabe lo que pesa uno cargado

La marca de la puerta da el límite, y el peso real hay que calcularlo o medirlo. Desde julio de 2016, el convenio SOLAS exige [el peso bruto verificado antes de cargar el contenedor en un barco](https://www.imo.org/en/ourwork/safety/pages/verification-of-the-gross-mass.aspx). Se conoce como [VGM](../../wiki/es/glosario.md#vgm) y el responsable es el embarcador.

1. **Obtener el peso.** Se pesa el contenedor ya lleno y cerrado, o se pesan los bultos, los palés y la sujeción y se suma la tara. El segundo método necesita la aprobación de la autoridad del país.
2. **Comunicarlo.** El embarcador manda el dato a la naviera y a la terminal.
3. **Planificar.** Con ese peso se decide el hueco en el patio y el sitio a bordo.

Sin ese dato, el contenedor no embarca y puede perder el barco.

La carretera puede limitar más que el contenedor. En los viajes entre países de la UE, la Directiva 96/53 permite [40 toneladas al camión completo, o 44 a ciertos conjuntos con contenedor en transporte intermodal](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A01996L0053-20190814). En un ejemplo inventado, si la cabeza y el remolque pesan 14 toneladas, quedan entre 26 y 30 para el contenedor con su carga.

## Qué cambia cuando lo levanta una grúa

Una grúa pórtico de patio sobre ruedas de Konecranes sube a [31 metros por minuto con toda la carga y a 62 sin ella](https://www.konecranes.com/sites/default/files/2024-11/7681_rtg_technical_document_v7.pdf). Subir 12 metros lleva unos 23 segundos en el primer caso y 12 en el segundo, sin contar arranque ni frenada.

![Una grúa de patio sobre ruedas baja su spreader amarillo sobre un contenedor de 20 pies que está en un camión, junto a las pilas](../../../web/img/wiki/rtg.jpg)

El peso también decide si se cogen dos de 20 a la vez. Liebherr da para una gama de grúas de muelle [65 toneladas con dos contenedores](https://www.liebherr.com/shared/media/maritime-cranes/downloads-and-brochures/brochures/lcc/liebherr-sts-cranes-technical-description.pdf). Dos de 30,5 suman 61 y caben. Dos de 36 suman 72 y van de uno en uno.

Importa además dónde está la carga. Una regla práctica del sector es no poner [más del 60 % del peso en la mitad del largo](https://unece.org/sites/default/files/2026-07/ECE-TRANS-WP.24-2026-08E.pdf). Si se pasa, unas esquinas del [spreader](spreader.md) llevan más peso que otras, el contenedor puede subir inclinado y el maquinista puede tener que bajarlo. Depende de cuánto se pase y de si el spreader puede compensar la desviación. En la [demo](https://demo.openterminal.eu/) se ve cómo trabajan estas grúas, con movimientos simulados.

## Qué cambia cuando se apila en el patio

El peso de una pila baja por los postes de las esquinas, no por el techo ni por las paredes. El contenedor de abajo lleva el de todos los demás.

En una pila de cinco, con todos a 30.480 kg, el de abajo soporta 121.920 kg. Está por debajo de los 213.360 kg de carga de apilamiento que pide como mínimo la norma ISO 1496 actual. Según la [revisión del Código CTU presentada en 2026](https://unece.org/sites/default/files/2026-07/ECE-TRANS-WP.24-2026-08E.pdf), un contenedor con menos de ese valor no es apto sin restricciones para el transporte marítimo. La [edición de 2014](https://unece.org/fileadmin/DAM/trans/doc/2014/wp24/CTU_Code_January_2014.pdf) ponía ese límite en 192.000 kg, que también queda por encima del ejemplo. La placa da la carga de apilamiento para 1,8 veces la gravedad, porque el movimiento del barco aumenta el esfuerzo. Un poste golpeado aguanta menos, y por eso un contenedor dañado se aparta.

El suelo recibe la pila entera: unas 152 toneladas en cuatro apoyos, 38 en cada uno. Si el firme cede, la pila se inclina. La altura permitida depende del pavimento, de la grúa y del viento de cada terminal.

El orden también cuenta:

- **Exportación.** Se suele agrupar por peso, barco y destino. Los pesados van abajo en el barco, y si en el patio están debajo de los ligeros hay que hacer remociones.
- **Vacíos.** Uno de 40 vacío ofrece al viento el mismo costado que uno lleno y pesa unas ocho veces menos. Con mal tiempo se bajan alturas o se sujetan las pilas. En la [simulación de incidentes](../../wiki/es/simulacion.md), una racha tira los vacíos de arriba.
