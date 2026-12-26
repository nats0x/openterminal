# Nombres, códigos y modelos de los buques

`src/model/fleet.js` reúne buques portacontenedores reales de las ocho navieras de la demo, con su eslora y su número IMO. La demo elige para cada escala un buque de la naviera con la eslora más parecida a la del atraque. Las escalas son inventadas. Forman un plan semanal que se repite, con estancias de 9 a 26 horas y un 65-80 % de ocupación por atraque. Lo calcula `src/model/proforma.js` y siempre es el mismo para la misma terminal.

## Cómo se escribe en planificación

`TAGE 336E` es el código del buque y el viaje. El código son cuatro letras: las primeras del nombre propio, sin la naviera (CMA CGM Tage es `TAGE`). Si ya las usa otro buque, o el nombre es más corto, van dos letras de la naviera y dos del nombre (Ever Ace es `EVAC`). Lo forma `codeOf`.

Cada terminal pone sus propios códigos, así que el mismo buque puede llamarse de otra forma en otro sitio. La letra final del viaje es el rumbo (N, S, E, W). Muchas navieras usan como viaje el año y la semana: 650 es la semana 50 de 2026. En la demo el viaje es un número correlativo.

## Modelos

`src/model/shipmodels.js` tiene los 36 modelos que se eligen en **Diseñar**, uno por cada familia de portacontenedores que navega hoy. Cada uno sigue a un barco de referencia. La última columna dice de dónde sale el sitio de la caseta, la chimenea y las grúas de a bordo: medido en una foto o en un plano, o estimado a partir de otro de su tamaño. En la escena cada parte va a la bahía libre más cercana, porque debajo de una STS no puede haber una caseta.

| Modelo | TEU | Eslora × manga | Barco de referencia | Sitio de sus partes |
| --- | --- | --- | --- | --- |
| Feeder | 860 | 134 × 22,5 m | Sietas 168 | plano |
| Feeder con grúas | 1.118 | 148 × 23,3 m | CV1100 | estimado |
| Feeder de GNL | 1.400 | 170 × 27 m | Containerships Nord | foto |
| Feedermax con grúas | 1.700 | 184 × 25,3 m | Raquel S | foto |
| Bangkokmax | 1.930 | 172 × 27,5 m | SDARI 1900 | plano |
| Puente en la proa | 2.000 | 204 × 29,6 m | CMA CGM Mermaid | foto |
| Feeder de metanol | 2.100 | 172 × 32,2 m | Laura Maersk | foto |
| Reefer con grúas | 2.259 | 185 × 30 m | Seatrade Orange | foto |
| Handy | 2.800 | 222 × 30 m | SDARI 2800 | estimado |
| Chittagongmax con grúas | 2.806 | 186 × 35,6 m | Tsuneishi 2806 | estimado |
| Manga ancha con grúas | 3.600 | 228 × 37 m | Barcelona Express | foto |
| Panamax | 4.250 | 260 × 32,2 m | Zim Kingston | foto |
| WAFmax con grúas | 4.500 | 249 × 37,4 m | Maersk Cotonou | estimado |
| Panamax | 5.100 | 294 × 32,2 m | El más largo que cabía en las esclusas antiguas | estimado |
| Post-Panamax | 6.750 | 300 × 40 m | MSC Flaminia | foto |
| Clase S | 8.160 | 347 × 42,8 m | Sovereign Maersk | foto |
| Sammax | 8.700 | 300 × 45,6 m | Maersk Lima | foto |
| Post-Panamax | 8.750 | 335 × 42,8 m | Tsingtao Express | foto |
| Cap San | 9.600 | 333 × 48,2 m | San Nicolas Maersk | foto |
| Neo-Panamax | 10.100 | 337 × 48,2 m | MOL Bravo | foto |
| Neo-Panamax | 13.200 | 366 × 48,2 m | Hamburg Express de 2012 | foto |
| Clase E | 14.770 | 398 × 56,4 m | Emma Maersk | plano |
| Neo-Panamax | 15.000 | 366 × 51 m | El más ancho que cabe en las esclusas nuevas | estimado |
| Clase H | 15.282 | 353 × 53,5 m | Maersk Honam | estimado |
| Puente en la proa | 16.592 | 351 × 53,5 m | Ane Maersk | plano |
| Triple E | 18.270 | 399 × 58,6 m | Maersk Mc-Kinney Møller | foto |
| Evergreen G | 20.124 | 400 × 58,8 m | Ever Given | foto |
| COSCO Universe | 21.237 | 400 × 58,6 m | COSCO Shipping Universe | foto |
| OOCL Hong Kong | 21.413 | 400 × 58,8 m | OOCL Hong Kong | foto |
| Jacques Saadé | 23.112 | 400 × 61,3 m | CMA CGM Jacques Saadé | foto |
| Hamburg Express | 23.660 | 400 × 61 m | Berlin Express de 2023 | foto |
| MSC Gülsün | 23.756 | 400 × 61,5 m | MSC Gülsün | foto |
| HMM Algeciras | 23.964 | 400 × 61 m | HMM Algeciras | foto |
| Evergreen A | 24.004 | 400 × 61,5 m | Ever Ace | foto |
| ONE Innovation | 24.136 | 400 × 61,4 m | ONE Innovation | foto |
| OOCL Spain | 24.188 | 400 × 61,3 m | OOCL Spain | foto |

Las alturas de carga en cubierta son aproximadas. Un modelo lleva `line` si solo lo tiene una naviera, y entonces va con sus colores.

## Fuentes de los modelos, consultadas el 26-12-2026

- Eslora, manga y TEU: Wikipedia en inglés, [VesselFinder](https://www.vesselfinder.com) y los folletos de [Damen](https://www.marine-marchande.net/Voyage/Bruno/Henrike-Schepers/specification-container-feeders-800.pdf), [Tsuneishi](https://www.tsuneishi.co.jp/english/products/2806teu-geared/) y RINA ([CA Shanghai](https://www.rina.org.uk/res/SIG%20SHIPS%20of%202024%20CA%20Shanghai.pdf) y [Ane Maersk](https://www.rina.org.uk/res/SIG%20SHIPS%20of%202024%20Ane%20Maersk.pdf)).
- CMA CGM Mermaid: [Baird Maritime](https://www.bairdmaritime.com/shipping/boxships/vessel-review-cma-cgm-mermaid-new-lng-fuelled-boxship-boasts-aerodynamic-hull-design) y [MarineLog](https://www.marinelog.com/shipbuilding/naval-architecture/cma-cgm-takes-delivery-of-the-first-of-10-new-next-gen-feeder-vessels/).
- Maersk Cotonou: [The Motorship](https://www.motorship.com/maersk-introduces-first-customised-west-africa-boxship/405145.article).
- Sitio de las partes, pintura y logotipos: fotos de [Wikimedia Commons](https://commons.wikimedia.org).

## Fuentes de los nombres, consultadas el 22-12-2026

- Nombre, eslora e IMO: escalas del [Port de Barcelona](https://opendata.portdebarcelona.cat), datos abiertos con licencia CC BY-SA 4.0, y [Flinders Adelaide Container Terminal](https://online.flindersact.com.au/generic-vessel-schedule).
- Buques de ONE y Evergreen de las clases Bird, Maestro, Millau Bridge, Triumph, A, B y G: Wikipedia en inglés, con la eslora de la clase.
