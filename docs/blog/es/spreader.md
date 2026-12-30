# Spreader: cómo se agarra un contenedor con los twistlocks

El spreader agarra un contenedor por las cuatro esquinas del techo: mete un twistlock en cada una, lo gira 90 grados y entonces la grúa iza. Si una esquina no ha entrado, los sensores deben impedir la izada. Un spreader doble, o *twin lift*, coge dos contenedores de 20 pies a la vez con ocho twistlocks.

## Las cuatro esquinas

Un contenedor lleva en cada esquina una pieza hueca de acero, el dado o cantonera. Las cuatro de arriba sirven para izarlo. Las cuatro de abajo sirven para fijarlo a un camión, al barco o al contenedor que tiene debajo. El techo es una chapa fina y no aguanta el peso de la carga.

El agujero de la cantonera es ovalado y mide [124,5 mm de largo y 63,5 de ancho, y la cabeza de un twistlock mide unos 104 por 56](https://en.wikipedia.org/wiki/Twistlock). Quedan unos 10 mm libres a cada lado a lo largo y unos 4 a lo ancho. Recta, la cabeza entra. Girada 90 grados, queda cruzada bajo el borde del agujero y ya no puede salir.

El [twistlock](../../wiki/es/glosario.md#twistlock), o *twist lock*, está además en los remolques y a bordo.

## Cómo se engancha, paso a paso

1. **Ajustar el largo.** El spreader se estira o se encoge hasta la medida del contenedor. En los que Konecranes fabrica para sus máquinas de patio, pasar de 20 a 40 pies tarda [20 segundos como mucho](https://www.konecranes.com/sites/default/files/2018-08/kc-sc-spreader-en-01.pdf).
2. **Centrar.** El maquinista para el balanceo y baja despacio. Muchos spreaders tienen en las esquinas unas aletas que bajan y los guían. En la bodega ese trabajo lo hacen las guías de la celda.
3. **Apoyar.** El spreader descansa sobre las cantoneras y las cuatro cabezas entran en sus agujeros. Un sensor en cada esquina nota el contacto.
4. **Cerrar.** Los twistlocks giran y otros sensores comprueban que han llegado al final.
5. **Izar.** Los primeros centímetros van despacio, para ver que el contenedor sube nivelado y suelto de lo que tiene debajo.

Para soltarlo, el contenedor se apoya, los twistlocks se abren y el spreader sube vacío. El resto del viaje está en [cómo funciona una grúa STS](grua-sts.md), y en la [demo](https://demo.openterminal.eu/) se ve con movimientos simulados.

## Qué dicen las luces

El maquinista puede estar a decenas de metros del contenedor y no ve las cabezas dentro de los agujeros. El código de la OIT sobre seguridad en los puertos recomienda [indicadores de que el spreader está bien apoyado y de que los twistlocks están del todo cerrados o abiertos](https://www.ilo.org/sites/default/files/wcmsp5/groups/public/@ed_dialogue/@sector/documents/normativeinstrument/wcms_546257.pdf). Suelen ser luces en el spreader, en la cabina o en ambos. Sus colores dependen del fabricante.

| Señal | Qué confirma | Qué se puede hacer |
| --- | --- | --- |
| Apoyado | Las cuatro esquinas tocan | Girar los twistlocks |
| Cerrado | Los cuatro han girado del todo | Izar con carga |
| Abierto | Los cuatro están rectos | Subir el spreader vacío |
| Ni cerrado ni abierto | Alguno se ha quedado a medias | No izar y repetir la maniobra |

## Por qué no se iza si falta una esquina

El mismo código recomienda [enclavamientos que impidan girar los twistlocks si los cuatro no están en sus esquinas, izar si no están todos cerrados o todos abiertos, y abrirlos con la carga colgada](https://www.ilo.org/sites/default/files/wcmsp5/groups/public/@ed_dialogue/@sector/documents/normativeinstrument/wcms_546257.pdf). Un enclavamiento es un bloqueo automático.

La razón está en el reparto del peso. En este ejemplo inventado, un contenedor de 28 toneladas lleva la carga bien repartida:

| Esquinas enganchadas | Cómo se reparte el peso |
| --- | --- |
| Cuatro | Unas 7 toneladas en cada una |
| Tres | Unas 14 en cada una de las dos que quedan en diagonal, y casi nada en la tercera |

Con tres esquinas, el contenedor cuelga de una diagonal. Dos twistlocks llevan el doble, la caja se inclina y se retuerce, y la carga puede correrse hacia el lado que baja. Si otra esquina cede, el contenedor cae.

Una cabeza puede no entrar porque el barco está escorado, la cantonera está deformada o ha quedado una pieza de fijación encima. El maquinista sube el spreader, lo centra y prueba otra vez. Si la cantonera está rota, hay que izar el contenedor con otros medios.

## Twin lift: dos contenedores de 20 pies

Dos contenedores de 20 pies en línea [ocupan el sitio de uno de 40](../../wiki/es/terminal.md#contenedores-de-20-40-y-45-pies). El spreader doble baja en su centro cuatro twistlocks más, y cada contenedor queda cogido por sus cuatro esquinas. Estos son dos [modelos de Konecranes para máquinas de patio](https://www.konecranes.com/sites/default/files/2018-08/kc-sc-spreader-en-01.pdf):

| Dato | Sencillo | Doble |
| --- | --- | --- |
| Twistlocks | 4 | 8 |
| Carga máxima | 40 t | 50 t |
| Peso del spreader | 7,3 t | 8,2 t |

En grúas de muelle el límite es mayor, y Liebherr da para una de sus gamas [65 toneladas con dos contenedores](https://www.liebherr.com/shared/media/maritime-cranes/downloads-and-brochures/brochures/lcc/liebherr-sts-cranes-technical-description.pdf). Antes de cogerlos juntos hay que saber cuánto pesan y que estén a la misma altura.

El error peligroso es tomar dos de 20 por uno de 40. El spreader los engancharía solo por las puntas, y al izar se abrirían por el medio. Por eso el código de la OIT recomienda [detectores de dos contenedores de 20 pies](https://www.ilo.org/sites/default/files/wcmsp5/groups/public/@ed_dialogue/@sector/documents/normativeinstrument/wcms_546257.pdf) cuando el spreader está abierto a 40.

![Un spreader amarillo, recogido a la medida de 20 pies, sobre un contenedor azul en la bodega de un barco, con otro igual a continuación](../../../web/img/wiki/tallas.jpg)

## En el patio y sobre un camión

Las grúas de patio y los shuttles usan el mismo sistema. El shuttle se coloca encima del contenedor, baja su spreader entre las patas, cierra y se lo lleva.

Sobre un camión hay otro riesgo. Si los twistlocks del remolque siguen cerrados, la grúa levanta el contenedor con el camión detrás. PEMA, TT Club e ICHCA recomiendan en las grúas de patio [sensores que paren la izada si suben las ruedas](https://www.pema.org/wp-content/uploads/2022/09/PEMA-TT-Club-ICHCA-Recommended-Minimum-Safety-Features-for-Container-Yard-Equipment_12.12.20.pdf).

## Qué se avería

El spreader recibe un golpe en cada apoyo. Fallan los sensores, los cables eléctricos y las aletas, y los twistlocks se desgastan y se revisan en busca de grietas. Un sensor averiado para la grúa aunque la esquina haya entrado bien. Entonces se repara o se cambia el spreader, sin anular el bloqueo.
