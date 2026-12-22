# Diseñar la terminal

En **Diseñar** dibujas tu terminal sobre un plano a escala. Al pulsar **Aplicar en 3D** aparece con sus grúas, camiones y buques trabajando.

![El plano con las herramientas a la izquierda y las superficies a la derecha](../../../web/img/editor.jpg)

## Las herramientas

| Herramienta | Cómo se usa |
| --- | --- |
| **Mover** | Pulsa una pieza para ver sus medidas. Arrástrala para moverla, o arrastra sus cuadros blancos para cambiar el tamaño |
| **Calle** | Arrastra de un extremo al otro |
| **Bloque** | Arrastra la superficie. Si es más alta que ancha, queda perpendicular al muelle |
| **Zona** | Elige explanada, vacíos, edificio o aparcamiento y arrastra la superficie |
| **Buque** | Pulsa en el muelle donde atraca |
| **Vías** | Pulsa donde va la primera vía, a un lado de la puerta |

Mientras dibujas ves los metros y los m². Las piezas se pegan a las calles y a las de al lado.

La rueda acerca el plano. Para desplazarlo, arrastra un hueco vacío. En una pantalla táctil, usa dos dedos.

## La forma del muelle

Sin nada seleccionado, a la derecha hay seis muelles para empezar. Al pulsar uno, la terminal entera cambia: tierra, calles, bloques, grúas y buques. Si no te convence, **Deshacer** devuelve la que tenías.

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

### Cambiar un tramo

El muelle es una fila de tramos rectos que giran en ángulo recto. Pulsa uno en el borde del agua, o en la lista de la derecha, y podrás:

- Alargarlo o acortarlo, con sus cuadros blancos o escribiendo los metros.
- Girarlo: a lo largo, hacia tierra o hacia el agua.
- Añadir otro tramo antes o después, o quitarlo.
- Abrir una dársena en medio, si mide 330 m o más.
- Ponerle nombre. Si lo dejas vacío es Muelle 1, Muelle 2 y así, de izquierda a derecha.
- Decidir si atracan buques. Sin atraque solo queda el muro.

El patio sigue al muelle cuando cambias un tramo. Si alguna calle o algún bloque estorba, las calles y los bloques se rehacen enteros y un aviso te lo dice.

Cada muelle numera sus bolardos desde el B01. Para pasar un buque de un muelle a otro, púlsalo y elige **Muelle**.

### Cómo entran los buques

El buque llega por fuera, para delante de su muelle y dos remolcadores lo giran en aguas abiertas. Después avanza por la dársena y se arrima. En la pared izquierda entra de proa y en la derecha, de popa. Sale por el mismo camino.

![Un buque entra en la dársena con dos remolcadores](../../../web/img/muelle-forma-entrada.jpg)

Por eso una dársena necesita ancho. Con dos buques de 240 m, uno en cada pared, hacen falta unos 127 m. Si no llega, el aviso dice cuántos metros faltan.

## Fondo, calles y puerta

En el mismo panel están el fondo de la terminal, el ancho de las calles nuevas y el tipo de camión. **Rellenar el patio** pone calles y bloques iguales.

La puerta se arrastra como una pieza más. Tiene de uno a cuatro carriles por sentido.

## Patio manual, semiautomático y automático

Cada bloque tiene su manejo, así que una terminal puede mezclar los tres:

- **Manual**: RTG con maquinista en la cabina.
- **Semiautomático**: RTG sin cabina, llevada desde la sala de control.
- **Automático**: grúa sobre raíles, con el bloque vallado.

En los tres el camión carga al lado de la pila. La entrega por la cabecera del bloque, habitual en algunas terminales automáticas, no está hecha.

## Superficies

La tabla de la derecha suma los m² de calles, bloques, zonas y vías, y los TEU que caben. Los TEU son huecos: dos por contenedor de 40 pies, por filas y alturas.

## Avisos

- **En rojo**, lo que impide aplicar el plano: piezas que se pisan, se salen o quedan sobre el agua, un buque que no cabe en su muelle, una dársena estrecha o dos grúas que se tocan en una esquina.
- **En amarillo**, lo que deja algo parado: un bloque sin calle en los dos extremos o una grúa sin calles a los lados.

Pulsa un aviso para ir a la pieza.

## Límites

| Medida | De | A |
| --- | --- | --- |
| Ancho de la terminal | 200 m | 1.600 m |
| Largo de un tramo de muelle | 40 m | 1.600 m |
| Tramos de muelle | 1 | 15 |
| Ancho de un espigón | 80 m | |
| Fondo | 150 m | 1.200 m |
| Ancho de calle | 12 m | 20 m |
| Largo de un bloque | 70 m | 420 m |
| Filas de un bloque | 5 | 10 |
| Alturas de un bloque | 1 | 6 |
| Eslora | 120 m | 400 m |
| Buques | 1 | 8 |

- Las calles son rectas, a lo largo del muelle o perpendiculares.
- La puerta va en el lado de tierra, a 85 m o más de la última calle.
- Los muelles giran siempre en ángulo recto. No hay tramos en diagonal ni curvos.
- El muelle va de un lado al otro de la terminal sin volver hacia atrás, así que no puede haber una dársena dentro de otra.
- En un muelle muy cargado de grúas puede quedar alguna parada, si sus camiones no encuentran hueco entre los demás.
- Las vías no cruzan calles.

## Guardar el plano

El plano se queda en tu navegador. **Guardar archivo** crea un fichero para llevarlo a otro equipo y **Abrir** lo recupera. Los planos de versiones anteriores también se abren.

Pon a cada bloque el nombre que usa tu TOS. Así las [órdenes del TOS](tos.md) encuentran su sitio.

## Teclado

| Tecla | Qué hace |
| --- | --- |
| Flechas | Mueven un metro. Con Mayús, diez |
| Supr | Quita la pieza |
| Ctrl Z, Ctrl Y | Deshacer y rehacer |
| Ctrl D | Duplica un bloque o una zona |
| Escape | Suelta la herramienta o la pieza |
