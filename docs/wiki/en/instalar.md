# What you need to install it

OpenTerminal is installed on a server at the terminal and used from the browser of each workstation. To set it up, write to [hello@openterminal.eu](mailto:hello@openterminal.eu) and say which terminal it is and which TOS it uses.

## Minimum architecture

![Minimum architecture: the TOS, one server with nginx, Node.js and PostgreSQL, and the workstations](../../../web/img/wiki/arquitectura-minima-en.svg)

| M TEU per year | ![](../../../web/img/wiki/icono-nucleos.svg) Cores | ![](../../../web/img/wiki/icono-memoria.svg) Memory | ![](../../../web/img/wiki/icono-disco.svg) Disk |
| --- | --- | --- | --- |
| 0.5 | 2 | 2 GB | 25 GB |
| 1 | 2 | 2 GB | 30 GB |
| 2 | 2 | 4 GB | 35 GB |
| 3 | 2 | 4 GB | 45 GB |
| 5 | 2 | 4 GB | 60 GB |

## Recommended architecture

![Recommended architecture: TOS replica, production, testing, backups on another machine, AIS receiver and workstations](../../../web/img/wiki/arquitectura-recomendada-en.svg)

| M TEU per year | ![](../../../web/img/wiki/icono-nucleos.svg) Cores | ![](../../../web/img/wiki/icono-memoria.svg) Memory | ![](../../../web/img/wiki/icono-disco.svg) Disk |
| --- | --- | --- | --- |
| 0.5 | 4 | 8 GB | 40 GB |
| 1 | 4 | 8 GB | 60 GB |
| 2 | 4 | 8 GB | 80 GB |
| 3 | 4 | 16 GB | 120 GB |
| 5 | 4 | 16 GB | 160 GB |

## Redundant architecture

![Redundant architecture: two identical servers read the TOS replica, and workstations come in through a virtual IP](../../../web/img/wiki/arquitectura-redundada-en.svg)

These are two identical servers, each with the figures of the recommended architecture so that it can carry everything on its own. Both read the TOS and keep their own history, and workstations come in through a virtual IP that moves to the other server when one fails. In a test with two simulated machines, the change took about 3 seconds. The steps are in [Dos servidores](https://github.com/nats0x/openterminal/blob/main/docs/LINUX.md#dos-servidores), in Spanish.

## Server by TEU

![Memory, disk and orders on a peak day for 0.5, 1, 2, 3 and 5 million TEU per year](../../../web/img/wiki/requisitos-en.svg)

The figures are worked out with 1.5 TEU per container, 2.5 orders per container, 5 changes per order and a peak day 50% above the average. The minimum keeps one year of history and the recommended one keeps five. In the tests, with up to 20,000 made-up orders and 200 workstations, the connector used at most 472 MB of memory and less than one second of processor per minute, which is why the cores do not change with the size.

OpenTerminal takes up to 20,000 unfinished orders at once. From 3 M TEU on, ask the TOS only for those of the next few hours.

## What else is needed

| What | How much |
| --- | --- |
| ![](../../../web/img/wiki/icono-sistema.svg) System | Debian 13 or Ubuntu 24.04, on a physical or virtual machine |
| ![](../../../web/img/wiki/icono-red.svg) Network | Access from the server to the TOS, and from the workstations to the server by HTTPS |
| ![](../../../web/img/wiki/icono-puestos.svg) Workstations | A current browser with graphics acceleration |
| ![](../../../web/img/wiki/icono-certificado.svg) Name and certificate | An internal name and a certificate from your organisation |
| ![](../../../web/img/wiki/icono-tos.svg) From the TOS | A folder with exports or a read-only database user |
| ![](../../../web/img/wiki/icono-plano.svg) Layout | The measurements of the terminal and the names of the blocks, as in the TOS |

## Who is needed

- Someone from IT, for the server and the certificate.
- Whoever administers the TOS, for the exports.
- Someone from planning, for the layout and the names of the blocks.

## Data and access

- Access is by HTTPS and with a password, from the terminal's network.
- The TOS data is read with a user that has no write permission, and it stays on the server.
- If you use an AIS source on the internet, the server asks it for the ships in the area without sending your calls.

## Before showing it in the control room

For a week, compare ten random orders per shift with the TOS screen, and look above all at the block names, which fail most often.
