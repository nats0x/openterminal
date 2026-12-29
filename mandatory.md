# Normas obligatorias de OpenTerminal

Hay que leerlas enteras antes de cambiar el código, tanto si lo cambia una persona como si lo hace un agente. Casi todas salen de un fallo que ya se dio o de algo medido en este repositorio. Cada una dice el motivo y el fichero donde está el ejemplo.

Si un encargo obliga a saltarse una norma, dilo antes de escribir código.

1. [Cómo se trabaja](#1-cómo-se-trabaja)
2. [Cómo está hecho](#2-cómo-está-hecho)
3. [Unidades, ejes, horas y números](#3-unidades-ejes-horas-y-números)
4. [La pantalla no se para](#4-la-pantalla-no-se-para)
5. [El conector no se cae](#5-el-conector-no-se-cae)
6. [La instalación](#6-la-instalación)
7. [Rendimiento](#7-rendimiento)
8. [El modelo y el plano](#8-el-modelo-y-el-plano)
9. [La escena](#9-la-escena)
10. [La interfaz y los textos](#10-la-interfaz-y-los-textos)
11. [Seguridad y datos de terceros](#11-seguridad-y-datos-de-terceros)
12. [Estilo y comentarios](#12-estilo-y-comentarios)
13. [Pruebas](#13-pruebas)
14. [Recetas para añadir cosas](#14-recetas-para-añadir-cosas)
15. [Antes de entregar](#15-antes-de-entregar)

## 1. Cómo se trabaja

- **Lee entero el fichero que vas a cambiar y busca quién usa la función** con `grep -rn nombre src server tests`. Una misma función puede correr una vez al abrir la página, en cada fotograma o una vez por cada una de las 20.000 órdenes, y de eso depende cómo se escribe.
- **Di lo que das por hecho.** Si el encargo se puede entender de dos maneras, pregunta antes de elegir.
- **Escribe lo mínimo que resuelve el encargo.** Sin opciones, capas ni comprobaciones que nadie haya pedido, y sin arreglar lo de al lado. Lo que veas mal fuera del encargo se cuenta, no se toca.
- **Para arreglar un fallo, escribe primero una prueba que falle.** Comprueba que falla con el código de antes y pasa con el tuyo.
- **No añadas dependencias, servicios ni otra base de datos sin acordarlo.** El visor usa three.js y Papa Parse, el conector usa `pg`, y el histórico va en PostgreSQL.
- **No publiques la web, la demo ni una versión sin el visto bueno de quien mantiene el proyecto.**
- **No escribas que algo está probado si no lo está.** OpenTerminal no se ha probado con un TOS real, y el movimiento del 3D es simulado aunque las órdenes sean de verdad.

| Orden | Cuándo |
| --- | --- |
| `bun run check` | Siempre. Estilo con Biome y tipos con TypeScript, sin errores |
| `bun run test` | Siempre. Todas las pruebas, también las que tardan. Con `run`, porque `bun test` corta las que pasan de 5 segundos |
| `bun run build` | Si cambia algo del visor |
| `bun run standalone` | Antes de publicar, para rehacer `OpenTerminal.html` |
| `bun run site` | Si cambian `web/`, `src/web/` o `docs/wiki/`. Falla si falta un recurso |
| `bun start` | Para ver la aplicación instalada, con el conector, en `http://127.0.0.1:8788` |

## 2. Cómo está hecho

| Carpeta | Qué hay | Qué no puede haber |
| --- | --- | --- |
| `src/model` | La operación: plano, grúas, camiones, barcos, tren, órdenes y ficheros del TOS | DOM, three.js, red, `Date.now()`, `Math.random()`. También lo ejecuta el conector con Bun |
| `src/scene` | Las mallas de three.js y cómo se mueven | Reglas de la operación, que van en `src/model` |
| `src/ui` | Paneles, editor, asistente y conexión con el conector | Cálculos de la operación |
| `src/i18n` | Los textos en inglés, con el español como clave | |
| `server` | Conector, lectura del TOS y del AIS, histórico, empaquetado y web | |
| `src/web`, `web`, `docs/wiki` | Web de presentación y wiki, en español e inglés | |
| `tests` | Pruebas de `node:test`, que pasa Bun | |

**La operación simulada es una función de la hora.** Con el mismo plano y la misma hora sale siempre lo mismo. Por eso se puede adelantar el reloj, repetir el pasado, calcular el histórico al pedirlo y ver lo mismo en todas las pantallas. Una función nueva del modelo recibe la hora y no guarda nada entre llamadas. La única excepción es `src/model/drive.ts`, la grúa que se lleva a mano.

**Al abrir la página**, `src/ui/live.js` pide el plano y los barcos al conector, `src/scene/plan.js` calcula la terminal, reparte los camiones y las escalas, y cada módulo de `src/scene` monta sus mallas al importarse. **En cada fotograma**, `animate` de `src/main.js` lo mueve todo a partir de la hora.

**El conector**, `server/connector.js`, es un solo proceso de Bun detrás de nginx. Tiene en memoria la lista de órdenes y la de escalas, las reparte a las pantallas y guarda los cambios en PostgreSQL. Lee del TOS por una carpeta (`folder.js`), por su base de datos (`setup.js` y `tos.js`) o por el puente (`bridge.js`).

La demo pública es la misma página compilada con `--mode demo`: `__DEMO__` vale `true` y no hay conector. `connected`, de `src/ui/connector.js`, dice si lo hay.

## 3. Unidades, ejes, horas y números

| Dato | Cómo va |
| --- | --- |
| `x` | Metros a lo largo del muelle principal, con 0 en el centro |
| `z` | Metros. 0 en el canto del muelle, positivo hacia el agua y negativo tierra adentro |
| `y` | Metros hacia arriba |
| Ángulos | Radianes. Con ángulo 0 la proa del barco mira a +X, la cabeza del camión a -X y la proa del remolcador a -Z |
| Horas | Segundos UTC desde 1970. La semana del modelo empieza el jueves a las 00:00 UTC |
| Ciclo de una STS | 150 s. Cada 12 ciclos, media hora, la bahía y el bloque vuelven a estar como al empezar |
| AIS | Nudos y grados. `locate()` los pasa a metros por segundo y radianes |
| Horas del TOS sin zona | Hora local de la terminal. El día va antes que el mes |

- **Para pasar de los ejes de un muelle a los de la escena usa `place`, y `within` para lo contrario** (`src/model/motion.js`). El Muelle 1 tiene ángulo 0 y una suma a mano parece correcta en él, pero falla en el Muelle 2 y en las dársenas.
- **La hora de la pantalla sale siempre de `src/ui/clock.js`.** `serverNow()` es la hora del servidor, y `serverTime()` la de la escena. No uses `Date.now()` para comparar con datos del conector: con el reloj del equipo 20 minutos adelantado, todos los barcos salían «Sin señal».
- **Al enseñar una hora pon la zona de la terminal**, `timeZone: zone`, con `zone` de `src/scene/stage.js`. Hay pantallas en equipos con otra zona.
- **Los números de los contenedores se reparten en `firsts`, de `src/model/sim.js`.** Una familia nueva pide su tramo ahí. `code()` distingue ocho millones de números y con dos tramos cruzados el buscador lleva a otro contenedor. Lo comprueba `tests/operation.test.js`.
- **Las estancias y los atraques van en múltiplos de 1800 s**, con seis ciclos sin grúa al principio y otros seis al final. Con otra duración aparecen y desaparecen contenedores al cambiar de barco (`src/model/calls.js`).
- **Turnos, ciclos y escalas son enteros seguidos y pueden ser negativos.** Calcula el resto con `((n % k) + k) % k`.

## 4. La pantalla no se para

Las pantallas de una sala de control pasan semanas encendidas sin que nadie las toque.

- **Nada de lo que llama `animate` puede lanzar una excepción.** Si un dato puede faltar, decídelo antes, al calcular el plano o al recibir la respuesta. El bucle de `src/main.js` sigue tras un fallo y recarga la página si dura medio minuto, pero es la última red.
- **Lo que corre al cargar la página no puede fallar ni tardar.** Un error en `src/scene/plan.js` o en `src/ui/live.js` deja la página en blanco, sin editor ni asistente con que arreglarlo.
- **Todo bucle que busca hueco, turno o nombre lleva un tope y una salida válida para cuando no lo encuentra.** Un plano en el que no cabía la semana dejaba la página colgada en cada arranque (`src/model/proforma.js`).
- **Un fallo no puede parecerse a «no hay nada».** Distingue el 204 del error, avisa y vuelve a intentarlo. Si el plano no se lee, `live.js` lo dice y lo sigue pidiendo en lugar de enseñar otra terminal.
- **Toda petición lleva `AbortSignal.timeout` y no empieza si la anterior sigue en curso** (`src/ui/integration.js`). Las que van a un servicio que puede no estar esperan cada vez más entre un intento y otro (`src/ui/feed.js`).
- **Compara `revision` solo por igualdad.** No es un contador para ordenar.
- **Lo que crece se poda.** Listas de avisos, marcadores, etiquetas y mapas necesitan un límite o alguien que los vacíe.
- **Los números que crecen con la hora no llegan a la tarjeta gráfica.** Un `float` de 32 bits pierde el detalle: reduce la fase antes, como `drift` en `src/scene/water.js`.
- **`localStorage` y `sessionStorage` van siempre dentro de un `try`**, también para nombrarlos. Con el almacenamiento bloqueado lanzan un error.
- **Una pantalla se recarga sola cuando cambian el plano, la zona horaria o la versión del visor**, y vuelve con sus paneles, sus ajustes, sus órdenes y su cámara (`renew` en `src/ui/live.js`, `comeBack` en `src/main.js`).
- **Lo que alguien tiene a medias se apunta en `busy`**, de `src/ui/live.js`: el dibujo, el asistente, el repaso del histórico, la carga de un barco, lo que se prueba en el plan de atraques y un fichero de órdenes. Si añades algo que se perdería al recargar, va ahí.
- **Una recarga por un fallo lleva tope.** `again` la hace como mucho una vez cada diez minutos. Sin `sessionStorage` cuenta desde que se abrió la página, porque si no podría no acabar nunca.

Lo nuevo tiene que funcionar también en estos casos:

| Caso | Qué cambia |
| --- | --- |
| Barcos reales por AIS | `real` es cierto, `port.berths` está vacío y no hay STS trabajando |
| Plano sin tren | `railway` y `G.rail` pueden faltar |
| STS apagadas o sin bloque | `lanes` se queda corto o vacío, y una escala puede no tener grúas |
| Reloj parado, acelerado o repitiendo el pasado | `clock.live`, `clock.scale` y `clock.window` |
| Página abierta desde el disco | No hay conector, `connected` es falso |
| Ventana de ancho 0 al cargar | Las medidas salen 0 y una división deja la cámara en `NaN` |

## 5. El conector no se cae

- **Un solo hilo atiende a todos.** Ningún trabajo seguido puede pararlo más de medio segundo con 20.000 órdenes y un plano de 72 bloques. Las pantallas se rinden a los 5 s y la comprobación del segundo servidor a los 2 s.
- **Nada puede lanzar fuera de un `try`** en el manejador HTTP, en un temporizador ni en una promesa sin `catch`. Una excepción sin capturar termina el proceso y vacía la lista de todas las pantallas.
- **Un texto cortado de otro mantiene vivo el original entero.** Lo que se guarda durante horas pasa antes por `loose`, en `server/connector.js`. Sin eso, cada CSV leído se quedaba en memoria.
- **Un mapa que recuerda resultados necesita claves que se repitan o un tope.** Un índice guardado por lista creció 13 MB en cada lectura porque la lista se creaba de nuevo en cada llamada (`src/model/names.js`).
- **Toda espera de red o de base lleva un plazo que se cumple en nuestro lado.** Si el otro equipo desaparece, su plazo no salta nunca.
- **Pon tope al tamaño de todo lo que llega**, no solo al número de filas: 10 MB por fichero, 20 MB por respuesta del AIS, 20.000 órdenes y 5.000 escalas.
- **Quien ponga un tope pide una fila más y avisa si llega.** Un tope mudo quita datos de la pantalla sin que nadie lo sepa.
- **Lo que es igual para todas las pantallas se prepara una vez por revisión** y se manda el mismo `Buffer` a todas (`answer` y `seen` en `server/connector.js`).
- **La revisión sube solo si algo ha cambiado y empieza en `Date.now()`.** Subirla sin motivo hace que cada pantalla baje la lista entera. Si empieza en 0, tras un reinicio puede repetir un número y la pantalla se queda con la lista vieja.
- **Los bucles esperan a terminar antes de volver a empezar**, sin `setInterval`, y miran `signal.aborted` antes de entregar (`server/setup.js`, `server/folder.js`).
- **Las órdenes y las escalas se leen por separado y una detrás de otra.** El fallo de una no para la otra.
- **Una fila mala se descarta y se cuenta.** Un fichero que alguien puede corregir se rechaza entero, con el motivo en un `.txt`.
- **Una lista vacía de la base no sustituye a la que hay.** Es más probable un fallo del TOS que una terminal vacía.
- **Si la base rechaza la contraseña, cada intento espera el doble que el anterior.** Insistir bloquea la cuenta (`refused` en `server/tos.js`).
- **El histórico no frena la lista en vivo.** `note` pone los cambios en una cola y no se espera (`server/log.js`).
- **Un fichero de ajustes roto no impide arrancar** ni entrar en el asistente a guardarlo de nuevo (`mended` en `server/state.js`, `soundPlan` en `server/setup.js`).
- **Primero se guarda en el disco y después cambia lo que está en marcha.** Si el disco falla, sigue lo que había y se puede repetir (`start` en `server/setup.js`).
- **Lo que está en la carpeta vigilada no se ha leído, y lo que está en `leidos` sí.** Un fichero se aparta después de entregar sus órdenes (`server/folder.js`).
- **Un cambio de origen se lleva las órdenes y las escalas del anterior.** Mezclar las de dos sistemas es peor que quedarse un momento sin ninguna.
- **Los avisos repetidos se escriben una vez**, sin la hora dentro del texto que se compara.

## 6. La instalación

- **nginx es la única barrera entre la red de la terminal y el conector.** El conector escucha solo en `127.0.0.1` y rechaza cualquier otro `Host`. Una ruta nueva obliga a revisar `server/openterminal.nginx.conf`: método permitido, `Host 127.0.0.1:8788`, `Authorization ""`, y `access_log off` si las pantallas la piden cada pocos segundos.
- **Los servicios de systemd llevan `Restart=always` y `RestartSec` de 5 s o más.** Con la espera de serie se agotan los reintentos en un segundo y el servicio queda parado.
- **Una escritura fuera de su carpeta necesita `ReadWritePaths`** en `server/openterminal.service`. El conector tiene 1 GB de memoria y lo que pase de ahí lo mata el sistema.
- **Toda variable de entorno se comprueba al arrancar**, y si está mal el programa para con un mensaje que dice cuál es. Un número mal escrito se convierte en `NaN`, y una espera de `NaN` es de 1 ms.
- **Una sola fuente de listas completas a la vez**, el puente o el asistente. Con dos, cada una pisa a la otra.
- **El paquete instalable lleva una lista escrita a mano** (`server/package.js`). Una dependencia o una carpeta nuevas se añaden ahí, y se comprueba arrancando el paquete descomprimido.
- **La aplicación instalada funciona sin internet.** Fuentes, iconos y código van dentro, sin CDN.
- **Un cambio en la instalación se cuenta en `docs/LINUX.md`** y, si lo ve quien la usa, en la wiki en los dos idiomas.

## 7. Rendimiento

Las pantallas son equipos modestos, muchos con gráfica integrada, y la demo la abre cualquiera desde un móvil. Medido en un ARM de bajo consumo, con la terminal de ejemplo y con el plano mayor de las pruebas:

| Qué | De ejemplo | El mayor |
| --- | --- | --- |
| Trabajo del procesador por fotograma, sin contar la tarjeta gráfica | 12,5 ms | 22,7 ms |
| Llamadas de dibujo por fotograma, imagen y sombra | 757 | 1508 |
| Triángulos por fotograma, imagen y sombra | 0,87 millones | 2,3 millones |
| Memoria de la tarjeta gráfica a 1920 x 1080 | unos 240 MB, 150 de ellos texturas | |
| Traducir los nombres de 20.000 órdenes en el conector | 0,8 s con 72 bloques | |

- **Mide antes de optimizar y después de cambiar**, con la terminal de ejemplo y con la mayor que admite el editor. Di la cifra al entregar.
- **Las llamadas de dibujo cuestan más que los triángulos.** Lo que se repite o se mueve junto va en una sola malla: `flush()` y `bake()` de `src/scene/kit.js`, o un `InstancedMesh`.
- **Nada de lo que corre en cada fotograma crea objetos, listas ni textos** que pueda guardar de una vez para otra. `V()` crea un vector en cada llamada. La basura se nota como tirones.
- **Lo que no cambia en cada fotograma no se calcula en cada fotograma.** Se hace al cambiar el turno, el minuto o el dato, como `updateLighting` en `src/scene/daylight.js`.
- **Lo que corre por píxel se mide en 4K.** Son el mar, el cielo y `lit()`. Ningún bucle suyo puede depender del tamaño del plano.
- **Buscar en una lista dentro de un bucle de otra lista no vale** con 20.000 órdenes o 5.000 escalas. Haz antes un `Map`, como `src/model/ais.js` y `src/model/names.js`.
- **Una espera a que el usuario deje de mover vale más que un cálculo rápido.** El editor calcula los dobles remolques cuando el plano lleva quieto un momento, y el ratón busca una vez por fotograma como mucho.
- **Una mejora de velocidad da exactamente lo mismo que antes.** Compáralo con cientos de planos o de listas al azar. Si cambia el resultado, es otro cambio y se cuenta aparte.

## 8. El modelo y el plano

- **Todo lo que acepta `validate()` tiene que arrancar.** Es la única barrera antes de la escena. Los fallos aparecieron en planos que daba por buenos.
- **Un campo nuevo del plano es opcional.** Se acepta `undefined` en `validate()` y en `checkShape()`, y se copia a mano en `draw()` y en «Rellenar el patio» del editor. Si es obligatorio, los planos ya guardados dejan de abrirse. Sigue como ejemplo a `double` y `duo`.
- **Una regla que impide guardar se prueba con planos de versiones anteriores**, porque `problems()` también corre al abrir.
- **Todo número que llega en un plano lleva mínimo y máximo.** La escena recorre distancias en bucles, y un valor enorme agota la memoria.
- **Los planos versión 3 y 4 usan los mismos nombres con otro significado.** Lee siempre `G.plan` o el resultado de `draw()`.
- **`dispatch(G)` cambia `G`.** Puede dar otro bloque a una grúa. Llámalo una vez por cada `terminal(plan)` y antes de leer `c.block`. Para saber si una STS está encendida en el plano mira `c.wanted`.
- **Después de `find()` o de `sort()[0]`, di qué pasa si no hay ninguno.** Solo hay 85 barcos en `src/model/fleet.js`, y una escala sin barco paraba el dibujo.
- **No copies un barco con `{ ...ship }` si luego se usa `ship.design`.** Es una propiedad calculada que la copia pierde.
- **No cambies el orden ni el número de llamadas a `random()` y `noise()`.** De esa secuencia salen los barcos y los horarios de todas las terminales guardadas.
- **Un dato de fuera que no se reconoce va a «sin sitio»**, nunca al primero de la lista. Colocarlo en el primero inventa choques.
- **Las fechas se comprueban antes de llegar a `Intl` o a un bucle.** `Intl` lanza con `Infinity`, y un bucle hasta una hora que no es un número no acaba.
- **Los tiempos de la grúa están en varios sitios.** Si cambias uno, busca los demás en `movesAt`, `cargoAt`, `ends`, el histórico y `craneTrucks`. Si no, el histórico no coincide con lo que se ve.
- **Un carril no pasa de 6 vueltas** (`turnsOf(lane)`). Con más, los contenedores aparecen encima de camiones en marcha.
- **Todo contenedor que se mueve sale de un sitio y llega a otro.** Nada desaparece al cambiar de turno. En los bloques con camiones de calle, cinco turnos traen contenedores y los cinco siguientes se los llevan: `takes()` dice cuál es cuál y `brought()` quién lo trajo (`src/model/sim.js`).
- **La grúa coge y suelta con el gancho parado, y un contenedor no se da la vuelta al cambiar de manos.** Lo comprueba `tests/calls.test.js`.
- **La vista no escribe en un carril campos con un nombre del reparto** (`phase`, `start`, `delay`, `trucks`, `boxes`, `at`, `calls`, `berth`).

## 9. La escena

**Al construir**

- **Toda pieza de `box()` sin padre queda pendiente en un lote que es de toda la escena.** Recógela con `flush()` o `bake()` en la misma función. Si no, aparece dentro de la siguiente pieza que alguien monte (`src/scene/kit.js`).
- **Una pieza con padre cuesta dos llamadas de dibujo por fotograma**, la de la imagen y la de la sombra. Un conjunto que se mueve entero se hace sin padre y se cierra con `flush(grupo)`.
- **Lo que se monta en un bloque se mira también en uno que tenga la pila al otro lado** (`b.dir`). La grúa y su carro giran juntos. En la mitad de los bloques la cabina de la RTG atravesaba sus patas (`src/scene/rtg.js`).
- **No añadas ni quites llamadas a `random()` ni a `next()`.** Tienen semilla fija: una de más cambia los contenedores, los edificios y los árboles de todas las terminales. Para algo nuevo usa una semilla propia.
- **Todo `MeshStandardMaterial` nuevo pasa por `lit()`**, o sale negro de noche, porque las farolas son un mapa y no luces. `clone()` pierde lo que añade `lit()`: copia con `own()` de `src/scene/cutaway.js`.
- **Los materiales de `mat()` y de `palettes` son de toda la escena.** No los cambies ni los liberes. Si necesitas otro aspecto, crea uno.
- **En una pieza de `bake()`, el blanco `0xffffff` es la parte que toma el color de cada instancia.** Para un blanco de verdad usa otro.
- **`addLight()` se llama al cargar el módulo y antes de `bakeLights()`.** El mapa de luces se pinta una vez, y una luz apuntada después no se ve ni da error.
- **Lo que se construye fuera de los bloques mide antes el hueco** y no pone nada si no cabe. El editor admite zonas de 6 m y un cinturón de 24.

**Al mover**

- **Pasa los puntos con `place()`, `aboard()` o `b.at()`**, nunca sumando `x` y `z`. Hay muelles girados y bloques a 90 grados.
- **Un `InstancedMesh` que se mueve lleva tres cosas**: `frustumCulled = false`, `instanceMatrix.needsUpdate = true` al escribirlo y, si se busca con el ratón, `boundingSphere = null` en cada cambio. Sin la última, el ratón deja de encontrarlo cuando se aleja de donde estaba al cargar.
- **Si algo que da sombra cambia de sitio, pide `r.shadowMap.needsUpdate = true`**, y solo cuando cambie. Sin tarjeta gráfica las sombras no se rehacen solas.
- **La ventana de la sombra se mueve con `shadeArea()`**, no escribiendo en `sun`. Va por píxeles enteros para que los bordes no tiemblen.
- **Entre `camera.avoid()` y `camera.restore()` la posición de la cámara es prestada.** No la guardes ni salgas del fotograma sin `restore()`. Los clics llegan entre fotogramas y usan la matriz del último dibujo.
- **Todo vuelo de la cámara empieza con `camera.set()`**, que olvida lo que se seguía. Si no, al cortar el vuelo la imagen salta al sitio de antes.
- **Si añades algo que la cámara pueda seguir y que se vaya**, decide qué guarda la recarga sola. Una pantalla que seguía un barco volvía mirando el mar vacío (`pagehide` en `src/main.js`).
- **Al seguir algo nuevo di si va tapado**, con `over`. Con `true` la cámara sube sola y no se puede desplazar, y sin ponerlo cuenta como `true` (`src/scene/camera.js`).
- **Se circula por la derecha**: hacia +X por el lado de +Z, y hacia +Z por el lado de -X.

**Al quitar**

- **Quien crea una textura la libera al sacar la pieza de la escena**, con su material. En una pantalla encendida semanas, una textura por cambio llena la tarjeta. Lo de un barco cuelga de su `body` y lo quita `dismantle()` (`src/scene/ships.js`).
- **Cada `tag()` tiene un solo `untag()`**, y a la vez se borra de donde se guardaba (`src/ui/tags.js`).
- **Lo que la vista de la carga toma prestado de la terminal lo devuelve `close()`**, como las farolas (`src/scene/cargo.js`).
- **Quien guarde un barco de `vessels` mira si su `pose` es `null`.** Pasa cuando se va.

**Datos que van a la par.** Si cambias uno, cambia los demás:

| Qué | Dónde está |
| --- | --- |
| La costa | `src/scene/harbour.js` y `coastOf()` en `src/model/coast.js`, de donde salen los remolcadores |
| Una naviera | `lines`, `colors`, `hulls`, `funnels` y `code()` en `src/model/sim.js`, `fleets` y `registry` en `src/scene/ships.js`, `flagships` en `src/model/stowage.js`, la lista de `src/model/fleet.js` y el logotipo de `src/scene/brands.js`. Todas van por posición |
| Una locomotora | `operators` en `src/scene/operators.js`, su forma en `kinds` de `src/scene/locos.js`, el logotipo en `liveries.js` y `plates` de `brands.js`, y su turno en `visitors` de `src/model/rail.ts` o en `haulers` de `src/model/railyard.ts`, con sus metros |
| La distancia máxima de la cámara | `ctrl.maxDistance` en `src/scene/stage.js`, `cam.far` y el radio del cielo en `src/scene/harbour.js` |
| La altura de las pilas en la bahía de trabajo | `src/scene/blocks.js` deja dos alturas porque la grúa de `src/model/sim.js` cuenta con ese hueco |
| Un fabricante | `makers` y `makerNames` en `src/model/makers.js`, su fichero en `src/scene/makers`, la lista de `yard.js` o `quay.js` de esa carpeta y sus colores en `colores.js` |
| Una clase de mercancía peligrosa | `classes` en `src/model/imo.js` y `labels` en `src/scene/danger.js` |

## 10. La interfaz y los textos

- **Poco texto y sin nada encima de la escena.** Los paneles son `<aside>` y se abren con un botón `data-panel` (`src/main.js`).
- **El texto en español es la clave de su traducción.** Todo lo que se ve pasa por `t()`, los datos que también son textos por `phrase()` y los errores del conector por `fault()`. Cada uno lleva su versión en `src/i18n/en*.js`, y `tests/i18n.test.js` falla si falta o si sobra.
- **Escribe los textos sin el punto medio y sin coletillas.** Una frase que diga lo que pasa o lo que hay que hacer.
- **En cada fotograma cambia el DOM solo si el texto es otro**, con `text()` de `src/ui/dom.js`. No reconstruyas un panel entero: se pierden el foco, el desplazamiento y el clic que está a medias.
- **Las listas largas se pintan por partes**, de 200 en 200 filas, como en `src/ui/integration.js`.
- **Todo se maneja también con el teclado**, y lo que cambia de estado lleva su `aria-`.
- **Un panel se marca como abierto cuando ya tiene todos sus datos.**
- **Una respuesta que llega tarde se descarta.** Con dos peticiones cruzadas manda la última (`turn` en `src/ui/history.js`).

## 11. Seguridad y datos de terceros

- **Nada de lo que llega de fuera entra en `innerHTML`.** Los textos van con `textContent`.
- **El TOS solo se lee.** El SQL que escribe una persona pasa por `readOnly()` y corre en una transacción de solo lectura (`src/model/sql.js`, `server/tos.js`).
- **La contraseña del TOS está solo en `tos-clave.json`**, con permiso para su usuario. No sale en registros, en respuestas ni en errores. Si un ajuste nuevo cambia a qué servidor se manda, tiene que entrar en `lock` (`server/setup.js`).
- **La clave de instalación no se escribe en el registro del servicio.** Se lee del fichero `clave-instalacion`, y solo se enseña en la pantalla de quien arranca el conector a mano.
- **La página que sirve el conector solo carga sus propios ficheros** (`policy` en `server/connector.js`). Un recurso de otra dirección, un guion escrito dentro del HTML o un `eval` no funcionan en la aplicación instalada, aunque en `npm run dev` sí.
- **Un objeto que hace de diccionario no puede encontrar lo que trae JavaScript de serie.** Un muelle llamado «constructor» dejaba vacía la lista de barcos. Usa `Object.hasOwn`, un `Map` o un objeto sin prototipo (`src/i18n/index.js`).
- **Los datos de fuera entran por `decode`, `parseInput` y `normalise` o `readCalls`.** Ahí están los límites y los mensajes que la gente entiende.
- **Las rutas del asistente piden la clave de instalación** y las del visor la cabecera `X-Quay-Client`, que impide pedirlas desde otra página.
- **Un CSV que se descarga no puede ejecutar fórmulas** (`toCsv` en `src/model/history.ts`).
- **En el repositorio no entran datos de una terminal**, ni nombres de servidores, claves o capturas con datos reales. Los ficheros de `examples/` son inventados.
- **La demo copia el trazado de una terminal real de Róterdam, con datos de OpenStreetMap** (`src/model/rotterdam.js`): muelles, bloques, calles, vías y edificios. El plano del Báltico (`src/model/baltic.js`) sale también de ahí. No lleva el nombre ni el logotipo de quien la opera, y los barcos, las órdenes y los incidentes son inventados. La licencia ODbL obliga a citar a OpenStreetMap donde se vea, en Ajustes y en el README, y a que los datos sigan con ella. Un trazado nuevo sale de datos abiertos, nunca de lo que haya enseñado un cliente.

## 12. Estilo y comentarios

- **Cada función lleva un comentario en inglés, encima, con `//`**, de una línea casi siempre y de tres como mucho. Dice lo que no se ve a la primera: unidades, qué devuelve cuando no hay nada, si corre en cada fotograma, qué efecto tiene fuera, qué hay que llamar antes, el motivo de un número raro.
- **No repitas el nombre de la función en el comentario**, y si cambias la función, cambia el comentario. Uno falso es peor que ninguno.
- **Nombres llanos y cortos en inglés, y textos de la interfaz en español.** Nada de abreviaturas propias.
- **Sigue la forma de lo que hay**: módulos de funciones, `const a = …, b = …`, sin clases ni marcos de trabajo, líneas de hasta 100 letras. Biome lo formatea.

## 13. Pruebas

- **Prueba lo que se ve desde fuera**: qué sale para una hora y un plano, qué responde el conector, qué queda en la base. El título de la prueba es una frase en español que dice la norma.
- **Una función que depende del plano se prueba con planos que no son la plantilla**: dos dársenas, muelle de 1600 m, Muelle 2, dobles remolques, un solo bloque, STS apagadas, ocho barcos y planos al azar con semilla fija. Los fallos graves estaban en planos válidos que nadie había probado.
- **Lo que se mueve se recorre en pasos de décimas de segundo** y se comprueba que nada salta, choca ni desaparece (`tests/operation.test.js`, `tests/calls.test.js`).
- **Una optimización se compara con lo de antes** en cientos de casos al azar. Tiene que dar lo mismo, no algo parecido.
- **Las pruebas del conector arrancan el proceso de verdad** con carpetas temporales y PGlite en lugar de PostgreSQL (`tests/server.test.js`, `tests/setup.test.js`).
- **Lo que queda encendido semanas se prueba también en memoria.** Repite la operación miles de veces, limpia y mide (`tests/names.test.js`).
- **Ninguna prueba depende de la hora, de la red ni del orden.** Si necesita la hora, se la pone.
- **Una prueba que falla a veces se arregla**, no se repite hasta que pase.

## 14. Recetas para añadir cosas

**Un dato nuevo en las órdenes.** Se añade a `aliases` de `src/model/adapter.js` con los nombres de columna que usan los TOS. Después van la etiqueta en `labels` o `berthFields` y en `src/ui/setup-columns.js`, la traducción, `docs/TOS.md`, la página de ficheros de la wiki en los dos idiomas y `examples/example.csv`. Ningún nombre de columna puede servir a dos datos.

**Un dato nuevo en las escalas.** Lo mismo con `callAliases` de `src/model/schedule.js`. Si es una hora, también en `hours`. Comprueba que un fichero de órdenes con buque y llegada se sigue leyendo como de órdenes, porque un listado de escalas sustituye al anterior.

**Un mensaje o una versión EDIFACT.** Se añade a `releases` y `moves` de `src/model/edifact.js`, y sus segmentos a `used`. Hace falta un ejemplo inventado en `examples/` y una prueba. La orden y su confirmación llevan el mismo `id`, o la primera se queda pendiente para siempre.

**Otro motor de base de datos.** Entra en `engines` y `createUser` de `src/model/sql.js`, y en `packages`, `drivers`, `causes` y `writes` de `server/tos.js`. La conexión es de solo lectura, con plazo, y se cierra siempre. No se anuncia hasta probarlo contra una base de verdad.

**Una ruta del conector.** Se escribe en `reply` de `server/connector.js`, con el método, la cabecera del visor o la clave, y la respuesta lista por revisión si la piden todas las pantallas. Después, `server/openterminal.nginx.conf` y una prueba en `tests/server.test.js`.

**Un dato que las pantallas piden cada pocos segundos.** Lleva revisión y responde 204 si no ha cambiado. En la pantalla, plazo, una sola petición a la vez, aviso si falla y el último dato bueno a la vista.

**Un paso o un ajuste del asistente.** Se valida en `shape` de `server/setup.js`, se guarda en `draft` y no afecta a nadie hasta **Empezar** o **Guardar los cambios**. Un ajuste guardado por una versión anterior tiene que seguir valiendo.

**Un panel.** Un `<aside id>` en `index.html`, su botón con `data-panel` y `data-icon`, y un módulo en `src/ui` que recibe lo que necesita y devuelve cómo abrirse y cómo actualizarse. Lo que corre en cada fotograma sale al momento si el panel está cerrado. `data-app` lo quita de la demo.

**Un movimiento nuevo de una máquina.** La posición sale de una función de la hora en `src/model`, con su prueba de que no salta. La escena solo la dibuja. Si se ve en el 3D, tiene que salir igual en el histórico (`src/model/history.ts`), a menos de 1800 s del inicio de su turno.

**Un dato nuevo en el plano.** Opcional, con mínimo y máximo, en `checkShape`, `validate`, `draw` y el relleno del editor. Prueba que se abre un plano guardado antes del cambio.

**Una familia de contenedores.** Su tramo en `firsts` y su caso en la prueba «Ningún contenedor lleva el número de otro».

**Una grúa de otro fabricante.** Una función por pieza en `src/scene/makers`, con las medidas y los apoyos que devuelven las demás, y su línea en la tabla de arriba. Las pruebas `tests/yardcranes.test.js` y `tests/quaycranes.test.js` recorren todas: ni una pieza puede tocar la pila, el camión ni la carga. Sin fabricante se dibuja la de siempre. El nombre va en texto, sin logotipos.

**Lo que guarda un bloque.** Su nombre en `cargos` de `src/model/makers.js` y en `cargoNames` de `src/ui/editor.js`, sus reglas en un fichero de `src/model` y su dibujo en `src/scene`, con el contorno que le toca en `src/scene/limits.js`. Una regla nueva entre bloques va en `problems()`.

**Un texto.** En español en el código, dentro de `t()`, y en inglés en `src/i18n/en*.js`. Las frases del conector con valores necesitan además su patrón en `src/i18n/phrase.js`.

**Otro idioma.** Su diccionario en `src/i18n`, su entrada en `languages`, `words` y `locale` de `src/i18n/index.js`, y su carpeta en la wiki. `tests/i18n.test.js` lo recorre entero.

**Una página de la wiki.** El mismo nombre de fichero en `docs/wiki/es` y `docs/wiki/en`, con los mismos apartados, y su línea en `groups` de `server/wiki.js`. `server/markdown.js` no entiende listas anidadas, citas ni barras dentro de una celda.

**Una dependencia.** Solo si está acordada. Si la usa el conector, también en el filtro de `server/package.js`. Su licencia va en `public/`.

## 15. Antes de entregar

1. `bun run check` y `bun run test` pasan enteros.
2. Hay una prueba que falla sin tu cambio.
3. Has probado los casos de la tabla del [apartado 4](#4-la-pantalla-no-se-para) que tocan a tu cambio.
4. Si corre en cada fotograma, en cada lectura o en cada petición, lo has medido con el plano y la lista más grandes.
5. Si falla la red, la base o el fichero, se ve un aviso, no se pierde lo que había y se recupera solo.
6. Los textos están en los dos idiomas, y la guía y la wiki cuentan lo que ha cambiado.
7. Cada función nueva lleva su comentario, y los de las que has cambiado siguen siendo ciertos.
8. Un plano, unos ajustes y una lista guardados antes de tu cambio se siguen abriendo.
9. No hay datos de una terminal, claves ni rutas de tu máquina en lo que entregas.
10. Has dicho qué no has podido probar.
