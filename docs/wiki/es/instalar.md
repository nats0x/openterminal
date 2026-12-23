# Qué necesita para instalarse

OpenTerminal se instala en un servidor de la terminal y se usa desde el navegador de cada puesto. Para ponerlo en marcha, escribe a [hello@openterminal.eu](mailto:hello@openterminal.eu) y di qué terminal es y qué TOS usa.

## Arquitectura mínima

![Arquitectura mínima: el TOS, un servidor con nginx, Node.js y PostgreSQL, y los puestos](../../../web/img/wiki/arquitectura-minima.svg)

## Arquitectura recomendada

![Arquitectura recomendada: réplica del TOS, producción, pruebas, copias en otra máquina, receptor AIS y puestos](../../../web/img/wiki/arquitectura-recomendada.svg)

## Servidor según los TEU

![Memoria, disco y órdenes de un día punta para 0,5, 1, 2, 3 y 5 millones de TEU al año](../../../web/img/wiki/requisitos.svg)

Núcleos, memoria y disco del servidor.

| M TEU al año | Mínima | Recomendada |
| --- | --- | --- |
| 0,5 | 2 núcleos, 2 GB, 25 GB | 4 núcleos, 8 GB, 40 GB |
| 1 | 2 núcleos, 2 GB, 30 GB | 4 núcleos, 8 GB, 60 GB |
| 2 | 2 núcleos, 4 GB, 35 GB | 4 núcleos, 8 GB, 80 GB |
| 3 | 2 núcleos, 4 GB, 45 GB | 4 núcleos, 16 GB, 120 GB |
| 5 | 2 núcleos, 4 GB, 60 GB | 4 núcleos, 16 GB, 160 GB |

Las cifras son un cálculo hecho con 1,5 TEU por contenedor, 2,5 órdenes por contenedor, 5 cambios por orden y un día punta un 50 % por encima de la media. La mínima guarda un año de histórico y la recomendada, cinco. En las pruebas, con hasta 20.000 órdenes inventadas y 200 puestos, el conector usó como mucho 472 MB de memoria y menos de un segundo de procesador por minuto, y por eso los núcleos no cambian con el tamaño.

OpenTerminal admite 20.000 órdenes sin terminar a la vez. A partir de 3 M TEU, pide al TOS solo las de las próximas horas.

## Qué más hace falta

| Qué | Cuánto |
| --- | --- |
| Sistema | Debian 13 o Ubuntu 24.04, en una máquina física o virtual |
| Red | Paso del servidor al TOS, y de los puestos al servidor por HTTPS |
| Puestos | Un navegador actual con aceleración gráfica |
| Nombre y certificado | Un nombre interno y un certificado de vuestra entidad |
| Del TOS | Una carpeta con exportaciones o un usuario de base de datos de solo lectura |
| Plano | Las medidas de la terminal y los nombres de los bloques, como en el TOS |

## Quién hace falta

- Alguien de informática, para el servidor y el certificado.
- Quien administre el TOS, para las exportaciones.
- Alguien de planificación, para el plano y los nombres de los bloques.

## Datos y accesos

- El acceso es por HTTPS y con contraseña, desde la red de la terminal.
- Los datos del TOS se leen con un usuario sin permiso de escritura y se quedan en el servidor.
- Si usas una fuente AIS de internet, el servidor le pide los barcos de la zona sin enviarle tus escalas.

## Antes de enseñarlo en la sala de control

Compara durante una semana diez órdenes al azar por turno con la pantalla del TOS y fíjate sobre todo en los nombres de los bloques, que es lo que más falla.
