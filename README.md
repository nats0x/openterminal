<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-oscuro.svg">
  <img src="docs/img/logo.svg" width="96" height="96" alt="">
</picture>

# OpenTerminal

**Simulador 3D open source para terminales de contenedores**

[Web](https://openterminal.eu) | [Ver demo](https://demo.openterminal.eu/) | [Novedades](docs/wiki/es/novedades.md) | [Manual](docs/MANUAL.md) | [Infraestructura](#infraestructura) | [Conectar un TOS](docs/MANUAL.md#conectar-un-tos)

<img src="docs/img/gruas.webp" width="800" alt="Una grúa de muelle baja un contenedor al suelo, donde lo recoge un shuttle">

</div>

## Para qué sirve

- Ver muelle, patio, puerta y tren en la misma pantalla.
- Buscar un contenedor y repetir su movimiento en 3D.
- Situar en el plano las órdenes de tu TOS, leídas de su base de datos o de ficheros EDIFACT, CSV y JSON.
- Dibujar otra distribución de la terminal y verla en 3D.

Es un proyecto open source en fase beta, con la interfaz en español e inglés. Las órdenes se siguen dando en el TOS y el movimiento de las máquinas es simulado.

> **In English (beta):** OpenTerminal is an open source, browser-based 3D simulator of a container terminal: vessels, STS and yard cranes, shuttles, trucks, gate and rail. You draw your own layout, and it reads COPRAR, COARRI, CODECO, BAPLIE, CSV and JSON files from a terminal operating system (TOS). The interface is available in English and Spanish.

## Diseño de la terminal

Dibuja calles, bloques, edificios, buques y vías sobre el plano, con los metros y los m² de cada cosa. Cada bloque puede ser manual, semiautomático o automático.

<img src="docs/img/editor.jpg" width="800" alt="Plano en relieve de una terminal con bloques semiautomáticos y automáticos, el recorrido de sus camiones y las medidas del bloque elegido">

## Funciones

<img src="docs/img/estiba.webp" width="800" alt="Un barco navega con el costado abierto y se corta por una bahía para ver sus contenedores, en cubierta y en bodega">

**Plan de estiba**

<table>
<tr>
<td width="50%"><img src="docs/img/tren.webp" alt="Un tren entra en la terminal entre otros que esperan en sus vías"><br><b>Operativa ferroviaria</b></td>
<td width="50%"><img src="docs/img/noche.webp" alt="Anochece en la terminal y se encienden las luces del patio y de la torre"><br><b>Día y noche</b></td>
</tr>
<tr>
<td><img src="docs/img/historico.jpg" alt="Panel del histórico con la lista de movimientos"><br><b>Histórico de movimientos</b></td>
<td><img src="docs/img/tos.jpg" alt="Órdenes leídas de un fichero del TOS, con su recorrido, su máquina y su estado"><br><b>Integración con el TOS</b></td>
</tr>
<tr>
<td><img src="web/img/en-curso.jpg" alt="Lista de órdenes en curso con el tipo, el recorrido y lo que lleva hecho cada una"><br><b>Órdenes en curso</b></td>
<td><img src="web/img/berthing.jpg" alt="El plan de atraques: cada barco en su tramo de muelle, con sus horas y sus grúas"><br><b>Berthing</b></td>
</tr>
</table>

La demo funciona con datos inventados. En la aplicación instalada, las órdenes de tu TOS se ven en la lista y en el mapa, y todavía no mueven las grúas.

## Infraestructura

<table>
<tr>
<td width="50%" valign="top"><img src="web/img/wiki/arquitectura-minima.svg" alt="Arquitectura mínima: el TOS, un servidor con nginx, Bun y PostgreSQL, y los puestos"></td>
<td width="50%" valign="top"><img src="web/img/wiki/arquitectura-recomendada.svg" alt="Arquitectura recomendada: réplica del TOS, producción, pruebas, copias en otra máquina, receptor AIS y puestos"></td>
</tr>
<tr>
<td valign="top"><img src="web/img/wiki/arquitectura-redundada.svg" alt="Arquitectura redundada: dos servidores iguales leen la réplica del TOS, y los puestos entran por una IP virtual"></td>
<td valign="top"><img src="web/img/wiki/requisitos.svg" alt="Memoria, disco y órdenes de un día punta para 0,5, 1, 2, 3 y 5 millones de TEU al año"></td>
</tr>
</table>

| M TEU al año | Mínima | Recomendada |
| --- | --- | --- |
| 0,5 | 2 núcleos, 2 GB, 25 GB | 4 núcleos, 8 GB, 40 GB |
| 1 | 2 núcleos, 2 GB, 30 GB | 4 núcleos, 8 GB, 60 GB |
| 2 | 2 núcleos, 4 GB, 35 GB | 4 núcleos, 8 GB, 80 GB |
| 3 | 2 núcleos, 4 GB, 45 GB | 4 núcleos, 16 GB, 120 GB |
| 5 | 2 núcleos, 4 GB, 60 GB | 4 núcleos, 16 GB, 160 GB |

Cada columna da los núcleos, la memoria y el disco del servidor, y en la redundada cada servidor lleva los de la recomendada. El cálculo está en [Requisitos de instalación](docs/wiki/es/instalar.md).

## Empezar

**Para probarlo**, abre la [demo](https://demo.openterminal.eu/).

**Para montarlo en una terminal**, sigue [Instalar OpenTerminal en Linux](docs/LINUX.md).

**Para trabajar con el código** hace falta [Bun](https://bun.com/docs/installation) 1.5 o superior:

```sh
bun install
bun run dev
```

| Orden | Qué hace |
| --- | --- |
| `bun run dev` | Abre el visor y lo recarga con cada cambio |
| `bun run build` | Genera la aplicación en `dist/` |
| `bun run standalone` | Genera también `OpenTerminal.html`, en un solo archivo |
| `bun run site` | Genera la web completa en `site/`, con la demo |
| `bun start` | Sirve `dist/` en `http://127.0.0.1:8788` con el conector TOS |
| `bun run check` | Revisa el estilo y los tipos |
| `bun run test` | Pasa las pruebas. Con `run`, porque `bun test` corta las que pasan de 5 segundos |

## Cómo está hecho

| Carpeta | Contenido |
| --- | --- |
| `src/model` | Plano, tráfico, grúas, tren e histórico, sin nada de 3D |
| `src/scene` | Escena de Three.js |
| `src/ui` | Paneles, editor e importación |
| `server` | Conector local, servidor de posiciones y empaquetado |
| `web`, `src/web` | Web de presentación |
| `docs` | Manual, estado del proyecto e imágenes |
| `tests` | Pruebas del modelo y del conector |

Lo que está hecho y lo que falta se apunta en [docs/ESTADO.md](docs/ESTADO.md).

## Colabora

Se agradece la ayuda con el código, las traducciones, las pruebas con ficheros de un TOS y, sobre todo, el conocimiento de operaciones. Abre una [incidencia](https://github.com/nats0x/openterminal/issues) o escribe a [hello@openterminal.eu](mailto:hello@openterminal.eu). Si adjuntas ficheros de tu terminal, cambia antes los datos reales por otros inventados.

Antes de cambiar el código, lee [mandatory.md](mandatory.md). Son las normas del proyecto, también para los agentes.

## Licencia y créditos

OpenTerminal es open source. Puedes usarlo, modificarlo y distribuirlo, también en una empresa, siempre que nombres al autor, **[nats0x](https://github.com/nats0x)**, como pide la [licencia](LICENSE), una MIT con atribución.

Los logotipos de navieras y de operadores ferroviarios pertenecen a sus dueños y no se incluye licencia de marca. Los trazados proceden de Wikimedia Commons: [MSC](https://commons.wikimedia.org/wiki/File:Mediterranean_Shipping_Company_logo.svg), [Hapag-Lloyd](https://commons.wikimedia.org/wiki/File:Hapag-Lloyd.svg), [OOCL](https://commons.wikimedia.org/wiki/File:Logo_OOCL.svg), [Maersk](https://commons.wikimedia.org/wiki/File:Maersk_Group_Logo.svg), [COSCO SHIPPING](https://commons.wikimedia.org/wiki/File:COSCO_Shipping_Logo.svg), [CMA CGM](https://commons.wikimedia.org/wiki/File:CMA_CGM_logo.svg), redibujado en los contenedores, [ONE](https://commons.wikimedia.org/wiki/File:Ocean_Network_Express_logo.svg), Evergreen con [su nombre](https://commons.wikimedia.org/wiki/File:Evergreen_Logo.svg) y [su estrella](https://commons.wikimedia.org/wiki/File:Evergreen_Roundel.svg), [el nombre de COSCO en el casco](https://commons.wikimedia.org/wiki/File:COSCOCS-ver1.svg), [Renfe](https://commons.wikimedia.org/wiki/File:Logotipo_de_Renfe_Operadora_%282005-2026%29.svg), [Alsa](https://commons.wikimedia.org/wiki/File:ALSA_2019_logo.svg), [Captrain](https://commons.wikimedia.org/wiki/File:Captrain_Logo_2025.svg), [Medway](https://commons.wikimedia.org/wiki/File:Logo_MEDWAY.png) y [Logitren](https://commons.wikimedia.org/wiki/File:Logitren_logo.png). El nombre de MSC en el casco va en la letra Archivo.

Los nombres, las esloras y los números IMO de muchos buques salen de las escalas del [Port de Barcelona](https://opendata.portdebarcelona.cat), con licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es), como se detalla en [docs/BUQUES.md](docs/BUQUES.md).

Los trazados de la terminal de Róterdam, la que abre la demo, y de la del Báltico salen de [OpenStreetMap](https://www.openstreetmap.org/copyright), © colaboradores de OpenStreetMap. Los datos de `src/model/rotterdam.js` y `src/model/baltic.js` siguen con su licencia, la [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). OpenTerminal no tiene relación con quienes operan esas terminales.

Three.js y Papa Parse usan licencia MIT y la letra Archivo, la OFL. Las tres están en `public/`.
