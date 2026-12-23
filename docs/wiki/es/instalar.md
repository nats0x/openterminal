# Qué necesita para instalarse

OpenTerminal se instala en un servidor de la terminal y se usa desde el navegador de cada puesto. Para ponerlo en marcha, escribe a [hello@openterminal.eu](mailto:hello@openterminal.eu) y di qué terminal es y qué TOS usa.

![Cómo llegan los datos del TOS al servidor de la terminal y de ahí a cada puesto](../../../web/img/wiki/esquema.svg)

| Qué | Cuánto |
| --- | --- |
| Servidor | Debian 13 o Ubuntu 24.04, 2 núcleos, 2 GB de memoria y 20 GB de disco. Puede ser virtual |
| Red | El servidor llega al TOS. Los puestos llegan al servidor por HTTPS |
| Base de datos | PostgreSQL en el mismo servidor, para el histórico |
| Puestos | Un navegador actual con aceleración gráfica |
| Nombre y certificado | Un nombre interno y un certificado de vuestra entidad |
| Del TOS | Una carpeta con exportaciones o un usuario de base de datos de solo lectura |
| Plano | Las medidas de la terminal y los nombres de los bloques, como en el TOS |

Las medidas del servidor son una estimación holgada: con 20.000 órdenes y 100 puestos a la vez, el conector usó 153 MB en una prueba con datos inventados. El 3D lo dibuja cada puesto, no el servidor.

## Quién hace falta

- Alguien de informática, para el servidor y el certificado.
- Quien administre el TOS, para las exportaciones.
- Alguien de planificación, para el plano y los nombres de los bloques.

## Datos y accesos

- El acceso es por HTTPS y con contraseña, desde la red de la terminal.
- Los puestos solo consultan. OpenTerminal no escribe en el TOS.
- Los datos del TOS se quedan en el servidor.
- Si usas una fuente AIS de internet, el servidor le pide los barcos de la zona. No le envía tus escalas.

## Antes de enseñarlo en la sala de control

Compara durante una semana diez órdenes al azar por turno con la pantalla del TOS. Lo que más falla son los nombres de los bloques.
