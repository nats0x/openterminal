# Movimientos e histórico

**Movimientos** tiene tres pestañas: el trabajo en curso, el histórico y lo que hace cada grúa de muelle.

## En curso

Es la lista de órdenes que se están haciendo. El icono y su color dicen el tipo: descarga en naranja, carga en azul, recepción por la puerta en ocre y entrega a un camión de calle en morado. Debajo del contenedor está su naviera, y la barra enseña cuánto lleva hecho el movimiento.

![Las órdenes en curso, con el icono de su tipo, su recorrido y la barra de lo que llevan hecho](../../../web/img/en-curso.jpg)

La lista de arriba dice cuántas hay de cada tipo y deja ver uno solo. Pulsa una fila y la cámara va a ese contenedor o a esa grúa.

En la aplicación instalada, la pestaña **TOS** enseña las órdenes que llegan de tu sistema. Al pulsar una se marca en el plano dónde está su destino o su origen. Si alguna no encaja con el plano, sale un [aviso](tos.md#avisos) sobre la lista.

En la demo, **TOS de ejemplo**, debajo de la tabla, trae unas órdenes inventadas, con algunas mal a propósito para ver los avisos.

## Histórico

La lista de arriba tiene **Última hora**, **8 horas**, **24 horas**, **7 días** y **30 días**, y con **Elegir horas** pones tú el principio y el final, dentro de los últimos 30 días. Con el TOS conectado llega a una semana atrás, en franjas de hasta 24 horas.

![El histórico, con el buscador y la tabla de movimientos](../../../web/img/historico.jpg)

- Busca por contenedor, grúa, bloque o buque.
- Filtra por descarga, carga, patio, puerta, tren o buque.
- **Descargar CSV** guarda todos los resultados. En pantalla salen los 300 más recientes.

## Grúas

Enseña las últimas 8 o 24 horas de cada STS, con la parte del tiempo que ha trabajado mientras tenía barco. La gráfica marca cuándo ha esperado y por qué:

| Color | Qué pasa |
| --- | --- |
| Gris | Trabaja |
| Naranja | Espera un AGV que no ha llegado bajo la grúa |
| Oscuro | Está parada con el siguiente AGV ya debajo |

Pulsa una marca de la gráfica, o una de **Esperas más largas**, y la terminal vuelve a ese minuto con la cámara en la grúa.

Son las grúas de la simulación, también con un TOS conectado. Con barcos reales por AIS la pestaña no sale.

## Reproducción en 3D

Pulsa una fila y la terminal vuelve a ese momento en 3D. Con la barra de abajo te mueves por la franja. **Volver al directo**, o la cruz en la demo, regresa a la hora actual.

## Origen de los datos

En la demo los movimientos se calculan a partir de la simulación. La misma franja con el mismo plano da siempre el mismo resultado.

En la aplicación instalada se guarda además cada cambio de una orden de tu TOS, y sale en la misma tabla. Repetir una franja en 3D sigue enseñando el movimiento simulado.
