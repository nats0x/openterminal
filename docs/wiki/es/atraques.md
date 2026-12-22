# Plan de atraques

**Berthing** enseña los atraques de los próximos 3 o 7 días. El muelle va a lo ancho y el tiempo hacia abajo. La línea naranja es la hora actual.

![El plan de atraques, con dos muelles y sus escalas](../../../web/img/berthing.jpg)

## Leer un bloque

Cada bloque es una escala. Su ancho es el muelle que ocupa el barco y su alto, el tiempo que está atracado. Dentro van el código y el viaje, el nombre, las horas, los movimientos y las STS.

Sobre cada muelle salen su longitud, su ocupación en los días que se ven y la posición de sus grúas.

![Los bolardos amarillos del borde del muelle, junto a un barco atracado](../../../web/img/wiki/bolardo.jpg)

Los bolardos son las piezas donde se amarran los cabos. Van numerados cada 20 metros y sirven para decir qué tramo ocupa un barco.

## Abrir una escala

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

## Con las escalas de tu terminal

La aplicación instalada usa tu [listado de escalas](ficheros.md#listado-de-escalas), si lo hay.

- Un barco necesita ETA, ETD y los dos bolardos para salir dibujado en el muelle. Los demás van en **Sin sitio asignado**.
- Dos barcos que coinciden en el mismo tramo a la misma hora llevan borde rojo.
- El plan es de consulta. Las escalas se cambian en tu TOS.

## Códigos de los barcos

`TAGE 336E` es el código del buque y el viaje. En la demo el código son cuatro letras del nombre, y la última letra del viaje es el rumbo: N, S, E u W. Cada terminal pone sus propios códigos, así que el mismo barco puede llamarse de otra forma en la tuya.
