# Berthing

**Berthing** enseña los atraques de los próximos 30 días, desde hoy. El muelle va a lo ancho y el tiempo hacia abajo. La línea naranja es la hora actual.

![El plan de atraques, con cada muelle y sus escalas](../../../web/img/berthing.jpg)

## Datos de cada escala

Cada bloque es una escala. Su ancho es el muelle que ocupa el barco y su alto, el tiempo que está atracado. Dentro van el código y el viaje, el nombre si cabe, las horas y los movimientos.

Cada STS que trabaja en el barco es una franja de su color, con su número, desde la hora a la que entra hasta la hora a la que sale. Las STS cambian de una escala a otra, aunque sea el mismo barco.

Arriba está el número de cada STS, en su sitio del muelle y con su color, que es el mismo en los barcos y en la ficha. Deja el ratón sobre el nombre del muelle para ver su longitud y su ocupación en esos días.

![Los bolardos amarillos del borde del muelle, junto a un barco atracado](../../../web/img/wiki/bolardo.jpg)

Los bolardos son las piezas donde se amarran los cabos. Van numerados cada 20 metros y sirven para decir qué tramo ocupa un barco.

## Ficha de la escala

Al pulsar un bloque sale su ficha:

| Dato | Qué es |
| --- | --- |
| ETB y ETD | Hora prevista de atraque y de salida |
| Sitio | Muelle y bolardos, del primero al último |
| Eslora | Largo del barco en metros |
| Descarga y carga | Movimientos de cada tipo, y cuántos van hechos si está atracado |
| Naviera | La del barco |
| Ritmo de cada STS | Movimientos por hora de cada grúa |
| Último movimiento | Cuándo acaban las grúas |
| Cada STS | Movimientos que le tocan, cuántos lleva, de qué hora a qué hora y en qué bahía trabaja |

Con las escalas de tu TOS, la ficha dice qué STS tiene asignadas el barco, sin los movimientos ni las horas de cada una, y sus franjas ocupan toda la escala.

## Informe de la escala

**Informe**, junto a **Ver la carga**, sale cuando el barco ha empezado a trabajar. Compara la escala con las ocho anteriores del mismo atraque:

| Dato | Qué es |
| --- | --- |
| Contenedores por hora de cada STS | Media de las grúas que la trabajan |
| Del barco al bloque | Tiempo de un contenedor de descarga, desde que la STS lo coge hasta que queda en su bloque |
| Del bloque al barco | Lo mismo con uno de carga |
| Tiempo que esperan las STS | Parte del turno en la que están paradas o esperan un AGV |

De los tiempos y de las escalas anteriores sale la mediana. Debajo están las esperas más largas, y al pulsar una se ve [ese minuto en 3D](movimientos.md#gruas). Las escalas de tu TOS no tienen informe.

## Plan de estiba

**Ver la carga**, en la ficha, enseña el barco en alta mar con el costado abierto. Se ven todos sus contenedores, en cubierta y en bodega: cuáles se descargan, cuáles se cargan y cuáles siguen a bordo.

![Un barco en alta mar con el costado abierto y cada contenedor del color de su naviera](../../../web/img/carga.jpg)

- **El tiempo.** **Al llegar** es la carga que trae el barco y **Al salir**, la que se lleva. Si está atracado, **Ahora** enseña lo que llevan hecho las STS y avanza con la hora. Mueve el control o pulsa **Reproducir** para ver la escala entera en su muelle, con el sitio de lo que falta por cargar dibujado con líneas.
- **El color.** Por naviera, por movimiento o por grúa.
- **Una bahía.** Púlsala en el perfil del barco para cortarlo por ella y ver toda la sección. Púlsala otra vez para volver al barco entero.
- **Un contenedor.** Púlsalo para ver su bahía, su fila, su nivel, la STS que lo mueve y la hora.
- **Cada STS.** Qué bahía trabaja y cuántos movimientos lleva.

![El barco en su muelle a mitad de la escala, con lo que falta por descargar, lo que ya se ha cargado y las STS que lo mueven](../../../web/img/carga-muelle.jpg)

![El barco cortado por una bahía, con cada contenedor de cubierta y de bodega del color de su naviera](../../../web/img/carga-bahia.jpg)

La carga es de ejemplo. Suma los movimientos de la escala y respeta el orden: nada sale con otro contenedor encima, y la bodega se abre cuando su cubierta está libre. No tiene en cuenta pesos, estabilidad, puertos de destino ni mercancías peligrosas. Con las escalas de tu TOS todavía no está.

## Retrasos y averías en el plan

Los retrasos y las paradas de grúa se prueban en [Simulación](simulacion.md): elige **Un barco llega tarde** o **Se paran grúas** y pulsa **Ver en el plan de atraques** para ver cómo quedan los días siguientes.

El plan sale ya cambiado. El hueco de puntos es donde estaba cada barco, las rayas son el tiempo que espera y la etiqueta negra, lo que se retrasa su salida. Arriba salen los barcos afectados, el retraso total y hasta tres decisiones que lo reducen, con lo que ahorra cada una. Púlsalas para aplicarlas y otra vez para quitarlas. **Volver al plan** lo deja como estaba.

Así se calcula:

- Los barcos atracan por orden de llegada, en cuanto queda libre su tramo de muelle.
- Entre un barco y el siguiente en el mismo tramo hay una hora, o menos si el plan ya lo tenía así.
- Cada grúa mantiene el ritmo que sale del plan: movimientos entre horas y grúas.
- Una STS más solo ayuda mientras haya una libre en ese muelle.

No cuenta mareas, prácticos, turnos ni el tiempo de mover una grúa. Es una prueba: no cambia tu TOS.

## Escalas de tu terminal

La aplicación instalada usa tu [listado de escalas](ficheros.md#listado-de-escalas), si lo hay.

- Un barco necesita ETA, ETD y los dos bolardos para salir dibujado en el muelle. Los demás van en **Sin sitio asignado**.
- Dos barcos que coinciden en el mismo tramo a la misma hora llevan borde rojo.
- El plan es de consulta. Las escalas se cambian en tu TOS.

## Códigos de los barcos

`TAGE 336E` es el código del buque y el viaje. En la demo el código son cuatro letras del nombre, y la última letra del viaje es el rumbo: N, S, E u W. Cada terminal pone sus propios códigos, así que el mismo barco puede llamarse de otra forma en la tuya.
