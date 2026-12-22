# Nombres y códigos de los buques

`src/model/fleet.js` reúne buques portacontenedores reales de las ocho navieras de la demo, con su eslora y su número IMO. La demo elige para cada escala un buque de la naviera con la eslora más parecida a la del atraque. Las escalas son inventadas. Forman un plan semanal que se repite, con estancias de 9 a 26 horas y un 65-80 % de ocupación por atraque. Lo calcula `src/model/proforma.js` y siempre es el mismo para la misma terminal.

## Cómo se escribe en planificación

`TAGE 336E` es el código del buque y el viaje. El código son cuatro letras: las primeras del nombre propio, sin la naviera (CMA CGM Tage es `TAGE`). Si ya las usa otro buque, o el nombre es más corto, van dos letras de la naviera y dos del nombre (Ever Ace es `EVAC`). Lo forma `codeOf`.

Cada terminal pone sus propios códigos, así que el mismo buque puede llamarse de otra forma en otro sitio. La letra final del viaje es el rumbo (N, S, E, W). Muchas navieras usan como viaje el año y la semana: 650 es la semana 50 de 2026. En la demo el viaje es un número correlativo.

## Fuentes, consultadas el 22-12-2026

- Nombre, eslora e IMO: escalas del [Port de Barcelona](https://opendata.portdebarcelona.cat), datos abiertos con licencia CC BY-SA 4.0, y [Flinders Adelaide Container Terminal](https://online.flindersact.com.au/generic-vessel-schedule).
- Buques de ONE y Evergreen de las clases Bird, Maestro, Millau Bridge, Triumph, A, B y G: Wikipedia en inglés, con la eslora de la clase.
