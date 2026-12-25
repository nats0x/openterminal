# Barcos reales (AIS)

La aplicación instalada puede enseñar dónde está cada barco que esperas y a qué hora llegaría según su posición. En la demo los barcos son simulados.

Las horas por posición son una estimación, así que no sirven para navegar ni para dar órdenes a un barco.

![Un portacontenedores entra en el puerto acompañado por dos remolcadores](../../../web/img/barcos.jpg)

## Requisitos

1. Un [listado de escalas](ficheros.md#listado-de-escalas), mejor con el IMO de cada barco.
2. Una fuente de posiciones AIS.
3. La latitud y la longitud de los dos extremos del muelle.

## Fuentes de posición

Los barcos mercantes emiten su posición por radio, en abierto, con un sistema que se llama AIS.

| Fuente | Qué cuesta | Qué hay que pedir |
| --- | --- | --- |
| Receptor propio con [AIS-catcher](https://github.com/jvde-github/AIS-catcher) | Unos 200 € una vez | Permiso para poner una antena VHF en alto |
| [Open Waters AIS](https://openwaters.io/ais/) | Gratis para probar. De pago para el uso diario de una empresa | Nada para probar |
| [AISHub](https://www.aishub.net/join-us) | Gratis si compartes tu receptor | Alta y clave |
| [Digitraffic](https://www.digitraffic.fi/en/marine-traffic/) | Gratis | Nada. Solo cubre Finlandia y su entorno |

Los precios son orientativos, de diciembre de 2026. Un receptor propio alcanza de 10 a 30 millas y no depende de nadie.

## Lista de barcos

Está en **Berthing**, en **Lista de barcos**. Cada fila dice qué hace el barco, a cuánto está, su hora prevista y la que sale de su posición. Al pulsarla, la cámara va al barco. Si está fuera de la escena, señala por dónde viene.

| Estado | Qué significa |
| --- | --- |
| En camino | Navega. Si se acerca, se calcula su hora |
| Entrando | Se acerca y está a 3 millas o menos |
| Fondeado | Parado, y su AIS dice que está fondeado |
| Parado | Sin moverse, ni fondeado ni en el muelle |
| Atracado | En el muelle, o amarrado cerca según su AIS |
| Zarpó | Ha dejado el muelle |
| Sin señal | Más de 15 minutos sin posición, o no se recibe y ya debería verse |
| Fuera de alcance | Aún no se recibe y falta más de una hora |
| Más adelante | Otra escala posterior del mismo barco |
| Sin posición | La escala ya pasó y no se recibe el barco |
| Prevista | No hay fuente de posiciones, o la escala viene sin horas |

En **Atención** salen los que llevan 15 minutos o más de retraso, los que no tienen señal y los que tienen dudas.

## Hora estimada por posición

Se calcula en línea recta hasta el muelle y a la velocidad actual. No cuenta canales, prácticos ni esperas, así que lejos del puerto suele salir demasiado temprana. Si el barco está parado, se aleja o no tiene señal, no se da ninguna.

## Identificación de los barcos

Por este orden: IMO, MMSI, indicativo y nombre. Si dos barcos encajan o los datos se contradicen, no se elige ninguno y la lista lo dice.

## Datos reales y simulados

Del barco son reales su sitio, su rumbo, su eslora, su manga y su nombre. El casco es genérico y la cubierta va vacía, porque el AIS no dice qué carga lleva.

El patio, la puerta y el tren siguen simulados, y la pantalla lo indica. Las grúas de muelle se quedan paradas.

## Límites

- Se piden los barcos que están a 50 millas o menos.
- Solo se sitúa bien un muelle principal recto. Un barco en otro muelle sale como atracado, sin hora de llegada.
- Si el barco no emite dónde lleva la antena, el casco puede quedar desplazado hasta media eslora.
- Se ha probado con posiciones reales de Digitraffic y de Open Waters. AIS-catcher y AISHub, solo con respuestas de ejemplo.
