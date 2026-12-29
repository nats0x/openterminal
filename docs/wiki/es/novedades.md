# Novedades

Qué ha cambiado en OpenTerminal, con lo más reciente primero.

## 29 de diciembre de 2026

### Las STS de cada barco en Berthing

![El plan de atraques, con cada STS como una franja de su color dentro del barco y la ficha de una escala](../../../web/img/berthing.jpg)

[Berthing](atraques.md) llega a los próximos 30 días, es más grande y lleva menos texto. Dentro de cada barco, cada STS es una franja de su color, desde la hora a la que entra hasta la hora a la que sale. Las STS cambian de una escala a otra, y al pulsar una salen los movimientos que lleva cada grúa y la bahía en la que trabaja.

### Teclas y hora de la terminal en la demo

Las teclas del 1 al 8 abren los [botones de la barra](moverse.md), y solo queda abierto uno a la vez. La hora está arriba a la izquierda con la zona horaria de la terminal, que cambia sola entre verano e invierno. En **Historial**, el día se elige en un calendario, a la izquierda de la línea. Todas las ventanas se cierran con el mismo botón, siempre en su esquina de arriba a la derecha.

Los paneles se abren desde la barra, en el centro, y la ayuda para moverse ocupa mucho menos. Al soltar una máquina, un barco o un contenedor con Escape, la cámara se queda donde está.

### Un mes de movimientos

El [histórico](movimientos.md#historico) llega a los últimos 30 días, y se pueden ver, buscar y descargar todos a la vez.

### Carreteras con curvas y rotonda

La carretera de los remolcadores y los prácticos acaba en una rotonda y entra en la del puerto con curvas anchas. Su muelle es más sobrio, y la calle del muelle gira en la esquina de la terminal en lugar de cortarse. La puerta de la demo es la gran marquesina, que también es la de un plano nuevo.

### Un botón para mover las piezas

En [Diseñar](disenar.md#herramientas), al pulsar una pieza se elige y no se mueve. Para cambiarla de sitio o de tamaño está el botón **Mover** de su panel, y **Listo** al acabar. Al arrastrar sin pulsarlo se desplaza el plano, también encima de las piezas.

### Pre-gate con rotonda en la demo

![El circuito de los camiones fuera de la valla: el pre-gate, el aparcamiento de espera y la rotonda antes de la puerta](../../../web/img/wiki/circuito.jpg)

Los camiones de calle pasan por un [pre-gate](disenar.md#puertas-pre-gates-y-recorrido) antes de llegar a la puerta. Dejan el puente, giran hacia el control y entran en una rotonda, en la que se puede dar la vuelta y salir sin llegar a la puerta. Junto al control hay un aparcamiento para los que llegan antes de su hora.

En las curvas, los carriles de estas carreteras se separan para que dos camiones quepan a la vez.

### Puente curvo a la ciudad

![El puente curvo que lleva a la ciudad, con sus dos paseos y el vano más fino entre pila y pila](../../../web/img/wiki/puente-curvo-nuevo.jpg)

El puente curvo empieza y acaba la curva poco a poco, tiene un paseo a cada lado y es más fino entre pila y pila. Al llegar a la ciudad se ensancha hasta la avenida.

## 28 de diciembre de 2026

### Una terminal real en la demo

![La terminal desde el aire, con los dos muelles en L y los bloques en fila detrás](../../../web/img/wiki/roterdam.jpg)

La [demo](https://demo.openterminal.eu/) se abre con el trazado de una terminal real de Róterdam, sacado de [OpenStreetMap](https://www.openstreetmap.org/copyright). Los dos muelles, los 27 bloques automáticos y la puerta están donde dice ese mapa, con menos de 25 m de diferencia, salvo que los bloques empiezan 50 m más cerca del muelle: sus grúas son el doble de anchas que estas, y aquí ese hueco quedaba vacío. Las vías van detrás de los bloques, más a la izquierda que las reales, y los edificios de detrás están más cerca. Los barcos, las órdenes y los incidentes son inventados.

### Una sola barra en la demo

![La demo con toda la pantalla para la terminal y una barra abajo, con la hora y un botón para cada cosa](../../../web/img/wiki/barra.jpg)

La demo tiene toda la pantalla para la terminal y una barra abajo, con un dibujo y un nombre en cada botón. **Historial** abre la [línea temporal](moverse.md#linea-temporal), con un botón para cada uno de los últimos siete días, y la ficha solo sale cuando eliges un contenedor. **Movimientos** y **Ajustes** tienen menos botones: el tipo de orden y las horas se eligen en una lista.

### Grúas de muelle con dos vigas

![La pluma de una grúa de muelle vista desde el barco, con sus dos vigas y el carro entre ellas](../../../web/img/wiki/pluma.jpg)

La grúa de Kalmar, que es la de la demo, lleva ahora dos vigas con un hueco en medio, y el carro corre entre ellas. Las ruedas de todas las máquinas tienen la llanta clara y el eje de color, para que se distingan del suelo.

### El puerto alrededor de la terminal

![La policía portuaria junto a una rotonda, y detrás el puente curvo que lleva a la ciudad](../../../web/img/wiki/puente-curvo.jpg)

Un puente curvo sale del lado derecho del puerto hacia la ciudad, y en cada acceso hay un control de la policía portuaria. Al otro lado de las vías hay una zona portuaria con sus naves, sus silos y su varadero. La base de remolcadores y prácticos tiene ahora taller, pantalán y barcos amarrados. En la puerta, el logo va junto al nombre.

### Camiones hasta el tren

![Un camión con su contenedor bajo la grúa del tren, en los carriles que van junto a la calle](../../../web/img/wiki/camion-tren.jpg)

Los camiones entran por un ramal a los [carriles de las grúas del tren](disenar.md#limites), dejan o recogen su contenedor y salen por el otro extremo.

### Las grúas automáticas recorren todo el bloque

![Grúas automáticas en mitad del patio, lejos de donde entregan los contenedores](../../../web/img/wiki/asc-fondo.jpg)

En los bloques con dos grúas automáticas, las pilas van seguidas de un extremo al otro. La que atiende a los barcos o a los camiones se queda cerca de ellos, y la otra trabaja en el resto del bloque. Si ninguna tiene vehículos, se turnan para ir al fondo. Antes no pasaban de los primeros contenedores. En [Simulación](simulacion.md#incidentes) hay un incidente nuevo, **Se avería una grúa del patio**: la averiada se aparta a su extremo y la otra llega hasta el final del bloque para hacer su trabajo.

### Seis puertas nuevas

![Las seis puertas: gran arco, velas tensadas, dientes de sierra, tejado de teja, edificio puente y de contenedores](../../../web/img/wiki/puertas.jpg)

La puerta puede tener un gran arco, velas tensadas, un tejado en dientes de sierra con placas solares, uno de teja con su reloj, un edificio por encima de los carriles o estar hecha de contenedores. Se elige [en su panel](disenar.md#puertas-pre-gates-y-recorrido), con un dibujo de cada una.

### Línea temporal

![La terminal como estaba horas antes, con la línea temporal debajo](../../../web/img/wiki/linea-temporal.jpg)

La barra de abajo enseña las últimas 24 horas. Al arrastrarla hacia atrás, la terminal [se ve en 3D como estaba entonces](moverse.md#linea-temporal), y puedes parar o ir más rápido. En directo ya no hay velocidades: va a la hora real.

### Simulación el día y a la hora que elijas

![El menú de simulación, con las preguntas en orden y la prueba escrita abajo](../../../web/img/wiki/simulacion-menu.jpg)

El [menú de simulación](simulacion.md#preparar-una-simulacion) pregunta qué pasa, cuándo, dónde y cuánto dura, y escribe la prueba en una frase. Puedes parar una grúa de muelle, varias o todas, y ver en 3D lo que tarda en llegar un barco con retraso.

### Bloques y calles en ángulo

![Un muelle en ángulo con sus calles y sus bloques en línea con él](../../../web/img/wiki/bloques-angulo.jpg)

En [Diseñar](disenar.md#medidas-de-un-bloque), los bloques y las calles se inclinan hasta 45 grados a cada lado para seguir a un muelle que no es recto. Además, un lado del patio puede llegar [más atrás que la puerta](disenar.md#fondo-y-patio) y las vías van de donde digas a donde digas. En **Planos** tienes un ejemplo, la terminal del Báltico.

### AGV hasta el extremo del bloque

Los AGV entran ahora de frente en la [zona de transferencia](disenar.md#medidas-de-un-bloque) de los bloques automáticos, esperan debajo de la grúa y salen marcha atrás. Antes solo podían ir los shuttles.

### Ficha del contenedor

![La ficha de un contenedor, con su origen, su destino y la máquina que lo lleva](../../../web/img/wiki/ficha.jpg)

La [ficha](moverse.md#ficha-del-contenedor) dice de dónde sale el contenedor, a dónde va y qué máquina lo lleva ahora. Lo demás está en **Más datos**.

## 27 de diciembre de 2026

### Simulación de incidentes

![Un tren se ha llevado la topera y los bomberos han cerrado la zona, con la línea de tiempo del incidente debajo](../../../web/img/wiki/simulacion.jpg)

La [demo](https://demo.openterminal.eu/) simula [siete incidentes](simulacion.md) inventados: una grúa STS que se avería, un contenedor que cae bajo una STS, una pila volcada por una grúa de patio, un tren que no para, vacíos que tira el viento, contenedores que caen al mar y el choque de un shuttle con un camión. Con la línea de tiempo vas hacia delante y hacia atrás, desde lo que lo causó hasta que la terminal vuelve a trabajar, y ves cuántos movimientos por hora se pierden.

### Terminal de la demo

![La terminal de la demo desde el aire, con las oficinas junto al mar y el patio detrás](../../../web/img/wiki/terminal-demo.jpg)

La [demo](https://demo.openterminal.eu/) se abre con una terminal nueva: el recinto de oficinas va entre jardines junto al mar, los servicios se reparten por el patio y las grúas de patio son blancas, para distinguirlas de las del muelle.

### Edificios de la terminal

![La torre de control y las oficinas, entre jardines y árboles](../../../web/img/wiki/edificios.jpg)

En [Diseñar](disenar.md#formatos-de-edificio) hay 31 formatos de edificio, entre ellos oficinas, comedor, enfermería, centro de formación, bomberos, nave frigorífica y puesto de inspección. Los de oficinas y personal tienen su propia calle desde la carretera del puerto y no pasan por donde trabajan las grúas.

### Avisos del TOS

![La lista del TOS con sus avisos y la cámara en el bloque de uno de ellos](../../../web/img/wiki/avisos-tos.jpg)

Si una orden trae un bloque que no está en el plano, una posición que no cabe en él o ningún destino, la lista del TOS [lo avisa](tos.md#avisos) y la cámara va a su bloque. También avisa de contenedores que están en dos sitios a la vez, de refrigerados sin enchufe y de grúas, muelles y buques que no están en el plano.

### Recorrido de los camiones

![Una puerta elegida en el plano, con los dos pre-gates por los que pasan sus camiones y el camino dibujado](../../../web/img/wiki/recorrido.jpg)

Los [pre-gates](disenar.md#puertas-pre-gates-y-recorrido) se ponen donde estén en tu puerto, hasta 12. En cada puerta eliges por cuáles pasan los camiones, en qué orden y por qué puerta salen, y el plano dibuja su camino hasta el bloque.

### Calles

![Una calle nueva que va de cruce a cruce, antes de ponerla, sobre el plano en relieve](../../../web/img/wiki/calles.jpg)

En [Diseñar](disenar.md#calles) una calle se pone de un toque y llega de cruce a cruce. Si la arrastras puede doblar una esquina, y también puede ser de un solo sentido. Cuando un bloque o un buque se queda sin acceso, un botón pone la calle que le falta. Al mover una calle, la siguen las que acaban en ella.

### Panel de los bloques

![El panel de un bloque, con su dibujo, su grúa y sus contenedores](../../../web/img/wiki/panel-bloque.jpg)

El [panel de un bloque](disenar.md#medidas-de-un-bloque) lo dibuja con su grúa y sus contenedores, y sus filas y alturas se eligen pulsando en el dibujo. El manejo, el contenido, las zonas de transferencia y el fabricante de la grúa tienen botones que enseñan cada opción.

### Fluidez de la cámara

Al mover la cámara, la imagen va a 60 fotogramas por segundo en los equipos que pueden, el doble que antes.

## 26 de diciembre de 2026

### Modelos de portacontenedores

![Buques de varios modelos en el muelle, con un deflector alto en la proa del primero](../../../web/img/wiki/modelos-barco.jpg)

En [Diseñar](disenar.md#modelos-de-buque) eliges el modelo de cada buque entre 36 reales, desde un feeder de 860 TEU hasta los de 24.000. Cada uno tiene su eslora, su manga y sus alturas de carga, con la caseta, las chimeneas, la proa y las grúas de a bordo del barco de verdad.

### Logotipos de las navieras

![Tres buques seguidos, con el nombre de su naviera en el casco y su logotipo en la chimenea](../../../web/img/wiki/logos-navieras.jpg)

Los cascos y las chimeneas de Maersk, MSC, Hapag-Lloyd, ONE, Evergreen, CMA CGM, COSCO y OOCL llevan el nombre, el emblema y los colores de su naviera.

### Muelles en cualquier ángulo

![Una terminal con los muelles en uve y buques atracados en los dos lados](../../../web/img/wiki/muelles-angulo.jpg)

En [Diseñar](disenar.md#tramos) cada tramo de muelle lleva su ángulo en grados y puede volver hacia atrás, con buques a los dos lados. La terminal llega a 7.000 m de ancho y 5.000 m de fondo, y los muelles de los lados pueden seguir hasta la valla.

### Varias puertas

![Una terminal con dos puertas, cada una con su avenida y su puente](../../../web/img/wiki/dos-puertas.jpg)

La terminal puede tener hasta cuatro puertas, cada una con sus carriles, su tipo y su acceso por carretera. Los camiones de calle entran por la que les queda más cerca de su bloque.

### Pre-gate

![Un pre-gate con su arco, sus kioscos y el aparcamiento de camiones](../../../web/img/wiki/pregate.jpg)

Cada puerta puede tener un [primer control](disenar.md#puertas-pre-gates-y-recorrido) fuera de la valla, con un arco que lee la matrícula y el contenedor, kioscos para los conductores y un aparcamiento para los que llegan antes de su hora.

### Terminales reales que puedes dibujar

![Una terminal grande en Diseñar, con varios muelles en ángulo](../../../web/img/wiki/plano-grande.jpg)

En [Diseñar](disenar.md) puedes dibujar estas 89 terminales de 39 países con la forma y las medidas reales de sus muelles. La galería de planos trae solo terminales inventadas.

| País | Terminales |
| --- | --- |
| Alemania | Altenwerder, Burchardkai y Eurogate (Hamburgo), Bremerhaven, Eurogate (Wilhelmshaven) |
| Australia | DP World, Hutchison y Patrick (Sídney), East Swanson y West Swanson (Melbourne) |
| Bélgica | ACT, Antwerp Gateway, Europa, MPET y Noordzee (Amberes), CSP (Zeebrugge) |
| Brasil | BTP (Santos), Navegantes, Suape |
| Canadá | Cast (Montreal), Deltaport (Vancouver), Fairview (Prince Rupert) |
| China | Beilun (Ningbo), Nansha (Cantón), Shekou y Yantian (Shenzhen), Xiamen, Yangshan (Shanghái), Zhoukou |
| Colombia | Contecar (Cartagena de Indias) |
| Corea del Sur | Busan |
| Cuba | Mariel |
| Egipto | SCCT (Puerto Saíd) |
| Emiratos Árabes Unidos | Jebel Ali T1 (Dubái) |
| España | APM Terminals y BEST (Barcelona), APM Terminals y TTI (Algeciras) |
| Estados Unidos | APM Terminals (Mobile), Leatherman y Wando Welch (Charleston), Sand Island (Honolulu), Tampa, Terminal 5 y Terminal 18 (Seattle) |
| Estonia | Muuga (Tallin) |
| Filipinas | MICT (Manila) |
| Francia | Le Verdon (Burdeos), Terminal de l'Europe (Le Havre) |
| Grecia | El Pireo |
| India | Visakhapatnam |
| Indonesia | JICT (Yakarta) |
| Italia | Cagliari, Darsena Toscana (Livorno), PSA Pra' (Génova) |
| Japón | Oi (Tokio), Port Island (Kobe) |
| Kenia | Mombasa |
| Malta | Malta Freeport |
| Marruecos | Tánger Med TC1, TC2, TC3 y TC4 |
| Nueva Zelanda | Tauranga |
| Países Bajos | APM Maasvlakte II, Delta II, ECT Delta, ECT Delta norte, Euromax y RWG (Rotterdam), Holland Cargo (Ámsterdam) |
| Pakistán | SAPT (Karachi) |
| Panamá | CCT (Colón) |
| Perú | Muelle Sur (Callao) |
| Polonia | Baltic Hub (Gdansk) |
| Portugal | Terminal XXI (Sines) |
| Reino Unido | Felixstowe, Southampton |
| Rumanía | Constanza |
| Singapur | Brani, Keppel, Pasir Panjang |
| Sri Lanka | Jaya (Colombo) |
| Sudáfrica | Ngqura |
| Taiwán | CCT (Taichung), Terminal 5 y Terminal 7 (Kaohsiung) |
| Togo | LCT (Lomé) |
| Yibuti | Doraleh |

Comprobadas con los contornos de © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright).

## 25 de diciembre de 2026

### Plan de estiba en alta mar

![Un barco en alta mar con el costado abierto y cada contenedor del color de su naviera](../../../web/img/carga.jpg)

[Ver la carga](atraques.md#plan-de-estiba) enseña el barco navegando, con la carga que trae o con la que se lleva. Al reproducir la escala va a su muelle, donde trabajan las STS.

### Contenedores de 20, 40 y 45 pies

![El spreader coge dos contenedores de 20 pies a la vez en la bodega de un barco](../../../web/img/wiki/tallas.jpg)

Los bloques y los barcos [los llevan mezclados](terminal.md#contenedores-de-20-40-y-45-pies), y el spreader se abre a la medida de cada uno. Los de 20 van de dos en dos o de uno en uno, también en los camiones de calle, que a veces traen un remolque corto.

### Operadores ferroviarios

![Locomotoras de varios operadores, cada una al final de su vía](../../../web/img/wiki/locomotoras.jpg)

Once locomotoras con los colores de Renfe Mercancías, Alsa, Captrain, Medway, Continental Rail, Logitren y Transfesa.

### Editor en 3D

![El catálogo de Diseñar, con la miniatura de cada bloque sobre el plano en relieve](../../../web/img/wiki/catalogo.jpg)

En [Diseñar](disenar.md) el plano se gira y se inclina, y los bloques y edificios salen de un catálogo con miniaturas. Al moverlos se ven las distancias, puedes cambiar varios a la vez y hay diez planos para empezar.

### Zona de intercambio de camiones

![Un shuttle deja un contenedor sobre un camión de calle en el intercambio](../../../web/img/wiki/intercambio.jpg)

Los camiones entran marcha atrás en su muelle y el shuttle les pone el contenedor encima.

### Cámara con teclado

**Q** y **E** giran a los lados y **R** y **F** suben y bajan la vista sin moverte del sitio. Con el ratón se gira más despacio, y la primera vez sale una guía con [todos los controles](moverse.md).

### Rendimiento en el móvil

La nitidez baja sola si el teléfono va justo, y la página cabe entera a lo ancho.

### Orilla y túneles

Hay rocas en todo el borde del agua, una carretera hasta los remolcadores y túneles de tren con su monte y su portal.

## 24 de diciembre de 2026

### Terminales con varios muelles

![La terminal con varios muelles desde el aire](../../../web/img/wiki/terminal.jpg)

Hay dos planos nuevos: uno con cuatro muelles, que es el que abre la demo, y otro automático con 2.350 m de muelle.

### Shuttles y AGV

![Un shuttle con un contenedor entre sus patas, en la calle del muelle](../../../web/img/wiki/shuttle.jpg)

Entre el muelle y el patio pueden ir shuttles o AGV en vez de camiones, y los bloques automáticos tienen zonas de transferencia en sus extremos.

### Reefers y mercancías peligrosas

![Un bloque de reefers, con sus hileras de tomas y una luz por contenedor](../../../web/img/wiki/reefers.jpg)

Los reefers tienen sus tomas, con una luz que dice si llega la corriente, y las mercancías peligrosas llevan el rombo de su clase IMO. Desde Ajustes se marcan en el suelo [los límites de cada bloque](moverse.md#camara-luz-y-etiquetas).

### Fabricantes de grúas

![Grúas de muelle sobre un portacontenedores](../../../web/img/wiki/sts.jpg)

Puedes elegir modelos de Konecranes, ZPMC, Kalmar, Liebherr y Künz, y el color de las grúas de muelle y de patio.

### Señal GPS de las máquinas

![Las máquinas con su anillo de señal, su rumbo y su estela](../../../web/img/wiki/gps.jpg)

Se ven la posición, el rumbo y la calidad de la señal de cada máquina, y una lista con su velocidad y su carga. La aplicación instalada también puede recibir las posiciones de máquinas de verdad.

### Tipos de puerta

![La puerta de la terminal con sus carriles](../../../web/img/wiki/puerta.jpg)

La puerta puede ser de cabinas, un pórtico automático, una gran marquesina o un intercambio con shuttles, con hasta seis carriles por sentido, y los edificios se eligen entre diez formatos.

### Terminal ferroviaria de diez vías

![Una grúa pórtico del tren, con los vagones debajo](../../../web/img/wiki/rmg.jpg)

La [terminal ferroviaria](tren.md) llega a diez vías con trenes de 700 m, desvíos, señales y catenaria.

### Ciudad, montañas y puerto

El entorno es nuevo, con una ciudad, un puente atirantado, montañas y un puerto para los remolcadores y los prácticos.

### Tiempo de arranque

La terminal se prepara en un tercio menos de tiempo.

## 23 de diciembre de 2026

### Plan de estiba en 3D

![Un barco con el costado abierto a mitad de la escala](../../../web/img/carga-muelle.jpg)

[Ver la carga](atraques.md#plan-de-estiba) enseña el barco en su muelle con el costado abierto, con lo que descarga, lo que carga y la bahía de cada STS.

### Simulación de retrasos y averías

![El plan de atraques con cada muelle y sus escalas](../../../web/img/berthing.jpg)

En [Berthing](atraques.md#retrasos-y-averias-en-el-plan) puedes retrasar un barco o parar una STS y ver a qué barcos afecta y qué decisiones lo reducen.

### Muelles en L, en U y espigones

![Dos dársenas dibujadas en el editor](../../../web/img/muelle-forma-editor.jpg)

El muelle se dibuja [por tramos](disenar.md#forma-del-muelle) y los barcos entran en las dársenas con sus remolcadores.

### Movimientos con iconos

![Las órdenes en curso, con el icono de su tipo y su recorrido](../../../web/img/en-curso.jpg)

Cada tipo de movimiento tiene su icono y su color.

### Servidores redundados

Con la [arquitectura redundada](instalar.md#arquitectura-redundada), el segundo servidor sigue solo cuando el primero falla.

## 22 de diciembre de 2026

### Conexión con la base de datos del TOS

Un asistente [la conecta](tos.md) desde el navegador en seis pasos, con un usuario que solo puede leer.

### Editor de la terminal

El primer editor de planos, con calles, bloques, edificios, buques y vías en metros.

### Berthing

[Berthing](atraques.md) enseña los barcos de los próximos días, con sus horas, sus bolardos y sus grúas.

### Barcos reales por AIS

La aplicación instalada enseña los barcos en [su posición real](barcos.md).

### Español e inglés

La aplicación, la web y esta guía están en los dos idiomas.

### Mensajes EDIFACT

Se pueden abrir los [mensajes](ficheros.md) COPRAR, COARRI, CODECO y BAPLIE.
