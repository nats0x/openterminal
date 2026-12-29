<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-oscuro.svg">
  <img src="docs/img/logo.svg" width="96" height="96" alt="">
</picture>

# OpenTerminal

**Open source 3D simulator of container terminals, in the browser**

[Live demo](https://demo.openterminal.eu/) | [Website](https://openterminal.eu/en/) | [Wiki](https://openterminal.eu/en/wiki/) | [What's new](docs/wiki/en/novedades.md) | [Install](docs/wiki/en/instalar.md) | [Español](README.es.md)

<a href="https://demo.openterminal.eu/"><img src="docs/img/gruas.webp" width="800" alt="A quay crane lowers a container to the ground, where a shuttle picks it up"></a>

</div>

The [demo](https://demo.openterminal.eu/) opens in your browser, with no sign-up.

## What you can do

- See quay, yard, gate and rail on the same screen, working at the same time.
- Find a container and replay its move in 3D, up to a month back.
- Draw your own terminal and walk around it in 3D.
- Stop a crane, delay a ship or let the wind topple a stack, and see what happens to the operation.
- Open COPRAR, COARRI, CODECO and BAPLIE files, or CSV and JSON, and place the orders of your TOS on the plan.

OpenTerminal is in beta. The moves of the machines are simulated, orders are still given in the TOS, and it has not been tested with a real TOS yet. The interface is in English and Spanish.

If you find it useful, a star helps other people find it.

## Terminal design

Draw streets, blocks, buildings, ships and tracks on the plan, with the metres and square metres of each one. Every block can be manual, semi-automatic or automatic.

<img src="web/img/editor-en.jpg" width="800" alt="Plan of a terminal with its blocks, streets and quay, and the measures of the chosen block">

## Features

<img src="docs/img/estiba.webp" width="800" alt="A ship sails with its side open and is cut through a bay to show its containers, on deck and in the hold">

**Stowage plan**

<table>
<tr>
<td width="50%"><img src="docs/img/tren.webp" alt="A train enters the terminal among others that wait on their tracks"><br><b>Rail operations</b></td>
<td width="50%"><img src="docs/img/noche.webp" alt="Night falls on the terminal and the lights of the yard and the tower come on"><br><b>Day and night</b></td>
</tr>
<tr>
<td><img src="web/img/historico-en.jpg" alt="Panel of the history with the list of moves"><br><b>History of moves</b></td>
<td><img src="web/img/carga-bahia-en.jpg" alt="A bay of a ship with its containers, by row and tier"><br><b>Load of each bay</b></td>
</tr>
<tr>
<td><img src="web/img/en-curso-en.jpg" alt="List of orders in progress with their type, route and progress"><br><b>Orders in progress</b></td>
<td><img src="web/img/berthing-en.jpg" alt="The berth plan: each ship on its stretch of quay, with its hours and its cranes"><br><b>Berthing</b></td>
</tr>
</table>

The demo runs on made-up data. In the installed application, the orders of your TOS show in the list and on the map, and they do not move the cranes yet.

## Getting started

**To try it**, open the [demo](https://demo.openterminal.eu/).

**To set it up in a terminal**, follow [Installing OpenTerminal](docs/wiki/en/instalar.md) and [Connecting a TOS](docs/wiki/en/tos.md).

**To work on the code** you need [Bun](https://bun.com/docs/installation) 1.5 or later:

```sh
bun install
bun run dev
```

| Command | What it does |
| --- | --- |
| `bun run dev` | Opens the viewer and reloads it on every change |
| `bun run build` | Builds the application in `dist/` |
| `bun run standalone` | Also builds `OpenTerminal.html`, in a single file |
| `bun run site` | Builds the whole website in `site/`, with the demo |
| `bun start` | Serves `dist/` at `http://127.0.0.1:8788` with the TOS connector |
| `bun run check` | Checks style and types |
| `bun run test` | Runs the tests. With `run`, because `bun test` stops the ones that take over 5 seconds |

## Infrastructure

<table>
<tr>
<td width="50%" valign="top"><img src="web/img/wiki/arquitectura-minima-en.svg" alt="Minimum architecture: the TOS, a server with nginx, Bun and PostgreSQL, and the workstations"></td>
<td width="50%" valign="top"><img src="web/img/wiki/arquitectura-recomendada-en.svg" alt="Recommended architecture: a replica of the TOS, production, testing, backups on another machine, an AIS receiver and workstations"></td>
</tr>
<tr>
<td valign="top"><img src="web/img/wiki/arquitectura-redundada-en.svg" alt="Redundant architecture: two identical servers read the replica of the TOS, and the workstations come in through a virtual IP"></td>
<td valign="top"><img src="web/img/wiki/requisitos-en.svg" alt="Memory, disk and orders of a peak day for 0.5, 1, 2, 3 and 5 million TEU a year"></td>
</tr>
</table>

| M TEU a year | Minimum | Recommended |
| --- | --- | --- |
| 0.5 | 2 cores, 2 GB, 25 GB | 4 cores, 8 GB, 40 GB |
| 1 | 2 cores, 2 GB, 30 GB | 4 cores, 8 GB, 60 GB |
| 2 | 2 cores, 4 GB, 35 GB | 4 cores, 8 GB, 80 GB |
| 3 | 2 cores, 4 GB, 45 GB | 4 cores, 16 GB, 120 GB |
| 5 | 2 cores, 4 GB, 60 GB | 4 cores, 16 GB, 160 GB |

Each column gives the cores, memory and disk of the server. In the redundant one, each server has those of the recommended column. [How it is worked out](docs/wiki/en/instalar.md).

## How it is built

The viewer is JavaScript and TypeScript with [three.js](https://threejs.org), and the connector runs on [Bun](https://bun.com) with PostgreSQL. Everything in the port is a function of time, so any second of the past can be drawn again.

| Folder | Contents |
| --- | --- |
| `src/model` | Plan, traffic, cranes, train and history, with no 3D |
| `src/scene` | The three.js scene |
| `src/ui` | Panels, editor and import |
| `server` | Local connector, positions server and packaging |
| `web`, `src/web` | Website |
| `docs` | Wiki in both languages, manual and project status, these two in Spanish |
| `tests` | Tests of the model and of the connector |

## Contributing

Help is welcome with the code, translations, tests with files of a TOS and, above all, knowledge of terminal operations. Start with [CONTRIBUTING.md](CONTRIBUTING.md), open an [issue](https://github.com/nats0x/openterminal/issues) or write to [hello@openterminal.eu](mailto:hello@openterminal.eu). If you attach files from your terminal, replace the real data with made-up data first.

## Licence and credits

OpenTerminal is open source. You can use, change and distribute it, also in a company, as long as you name its author, **[nats0x](https://github.com/nats0x)**. The code is under [Apache 2.0](LICENSE): keep the [NOTICE](NOTICE) file, or its text, in what you distribute. The images, the videos and the documentation are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): name the author next to them. [How to do it](docs/wiki/en/licencia.md).

The logos of shipping lines and rail operators belong to their owners, and no trademark licence is included. The drawings come from Wikimedia Commons: [MSC](https://commons.wikimedia.org/wiki/File:Mediterranean_Shipping_Company_logo.svg), [Hapag-Lloyd](https://commons.wikimedia.org/wiki/File:Hapag-Lloyd.svg), [OOCL](https://commons.wikimedia.org/wiki/File:Logo_OOCL.svg), [Maersk](https://commons.wikimedia.org/wiki/File:Maersk_Group_Logo.svg), [COSCO SHIPPING](https://commons.wikimedia.org/wiki/File:COSCO_Shipping_Logo.svg), [CMA CGM](https://commons.wikimedia.org/wiki/File:CMA_CGM_logo.svg), redrawn on the containers, [ONE](https://commons.wikimedia.org/wiki/File:Ocean_Network_Express_logo.svg), Evergreen with [its name](https://commons.wikimedia.org/wiki/File:Evergreen_Logo.svg) and [its star](https://commons.wikimedia.org/wiki/File:Evergreen_Roundel.svg), [the COSCO name on the hull](https://commons.wikimedia.org/wiki/File:COSCOCS-ver1.svg), [Renfe](https://commons.wikimedia.org/wiki/File:Logotipo_de_Renfe_Operadora_%282005-2026%29.svg), [Alsa](https://commons.wikimedia.org/wiki/File:ALSA_2019_logo.svg), [Captrain](https://commons.wikimedia.org/wiki/File:Captrain_Logo_2025.svg), [Medway](https://commons.wikimedia.org/wiki/File:Logo_MEDWAY.png) and [Logitren](https://commons.wikimedia.org/wiki/File:Logitren_logo.png). The MSC name on the hull is set in Archivo.

The names, lengths and IMO numbers of many ships come from the calls of the [Port of Barcelona](https://opendata.portdebarcelona.cat), under the [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) licence, as detailed in [docs/BUQUES.md](docs/BUQUES.md).

The layouts of the Rotterdam terminal, which the demo opens, and of the Baltic one come from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors. The data in `src/model/rotterdam.js` and `src/model/baltic.js` keep their licence, the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). OpenTerminal is not related to the operators of those terminals.

Three.js and Papa Parse use the MIT licence, and the Archivo typeface the OFL. All three are in `public/`.
