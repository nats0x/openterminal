# Berthing

**Berthing** enseña los atraques de los próximos 3 o 7 días. El muelle va a lo ancho y el tiempo hacia abajo. La línea naranja es la hora actual.

![El plan de atraques, con cada muelle y sus escalas](../../../web/img/berthing.jpg)

## Datos de cada escala

Cada bloque es una escala. Su ancho es el muelle que ocupa el barco y su alto, el tiempo que está atracado. Dentro van el código y el viaje, el nombre, las horas, los movimientos y las STS.

Sobre cada muelle salen su longitud, su ocupación en los días que se ven y la posición de sus grúas.

![Los bolardos amarillos del borde del muelle, junto a un barco atracado](../../../web/img/wiki/bolardo.jpg)

Los bolardos son las piezas donde se amarran los cabos. Van numerados cada 20 metros y sirven para decir qué tramo ocupa un barco.

## Ficha de la escala

Al pulsar un bloque sale su ficha:

| Dato | Qué es |
| --- | --- |
| ETB y ETD | Hora prevista de atraque y de salida |
| Sitio | Muelle y bolardos, del primero al último |
| Eslora | Largo del barco en metros |
| Grúas | STS asignadas |
| Descarga y carga | Movimientos previstos de cada tipo |
| Hechos | Movimientos hechos hasta ahora |

Desde la ficha puedes ver en 3D la llegada, el trabajo o la salida de ese barco.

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

## Simulación de retrasos y averías

Arrastra hacia abajo un barco que aún no ha atracado, o pulsa un bloque y usa sus dos controles:

- **¿Y si llega tarde?** retrasa su llegada hasta 48 horas.
- **¿Y si se para una STS?** le quita una grúa durante esas horas, desde ahora o desde que empiece a trabajar.

El plan se rehace al momento. El hueco de puntos es donde estaba cada barco, las rayas son el tiempo que espera y la etiqueta negra, lo que se retrasa su salida. Arriba salen los barcos afectados, el retraso total y hasta tres decisiones que lo reducen, con lo que ahorra cada una. Púlsalas para aplicarlas y otra vez para quitarlas. **Volver al plan** lo deja como estaba.

Así se calcula:

- Los barcos atracan por orden de llegada, en cuanto queda libre su tramo de muelle.
- Entre un barco y el siguiente en el mismo tramo hay una hora, o menos si el plan ya lo tenía así.
- Cada grúa mantiene el ritmo que sale del plan: movimientos entre horas y grúas.
- Una STS más solo ayuda mientras haya una libre en ese muelle.

No cuenta mareas, prácticos, turnos ni el tiempo de mover una grúa. Es una prueba: no cambia el 3D ni tu TOS.

## Escalas de tu terminal

La aplicación instalada usa tu [listado de escalas](ficheros.md#listado-de-escalas), si lo hay.

- Un barco necesita ETA, ETD y los dos bolardos para salir dibujado en el muelle. Los demás van en **Sin sitio asignado**.
- Dos barcos que coinciden en el mismo tramo a la misma hora llevan borde rojo.
- El plan es de consulta. Las escalas se cambian en tu TOS.

## Códigos de los barcos

`TAGE 336E` es el código del buque y el viaje. En la demo el código son cuatro letras del nombre, y la última letra del viaje es el rumbo: N, S, E u W. Cada terminal pone sus propios códigos, así que el mismo barco puede llamarse de otra forma en la tuya.
