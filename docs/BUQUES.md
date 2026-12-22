# Nombres y códigos de los buques

`src/model/fleet.js` reúne buques portacontenedores reales de las ocho navieras de la demo, con su eslora y su número IMO. La demo elige para cada escala un buque de la naviera con la eslora más parecida a la del atraque. Las escalas son inventadas.

## Cómo se escribe en planificación

`CTD 650E` es el código del buque y el viaje. El código tiene tres o cuatro letras y lo pone cada terminal, así que el mismo buque puede llamarse de otra forma en otro sitio. La letra final es el rumbo (N, S, E, W). Muchas navieras usan como viaje el año y la semana: 650 es la semana 50 de 2026. En la demo el viaje es un número correlativo.

Los códigos escritos en la lista son los que publican la terminal de Adelaida o Evergreen. El resto los forma `codeOf` con la inicial de la naviera y dos letras del nombre: son nuestros, no oficiales.

## Fuentes, consultadas el 22-12-2026

- Nombre, eslora e IMO: escalas del [Port de Barcelona](https://opendata.portdebarcelona.cat), datos abiertos con licencia CC BY-SA 4.0.
- Códigos, y eslora e IMO de esos buques: [Flinders Adelaide Container Terminal](https://online.flindersact.com.au/generic-vessel-schedule).
- `ACES`, código del Ever Ace: [Evergreen Line](https://www.evergreen-line.com/vesselparticulars/jsp/VSL_VesselProfile.jsp?shipCode=ACES).
- Buques de ONE y Evergreen de las clases Bird, Maestro, Millau Bridge, Triumph, A, B y G: Wikipedia en inglés, con la eslora de la clase.
