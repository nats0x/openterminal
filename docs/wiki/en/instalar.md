# What you need to install it

OpenTerminal is installed on a server at the terminal and used from the browser of each workstation. To set it up, write to [hello@openterminal.eu](mailto:hello@openterminal.eu) and say which terminal it is and which TOS it uses.

![How the data of the TOS reaches the server of the terminal and, from there, every workstation](../../../web/img/wiki/esquema-en.svg)

| What | How much |
| --- | --- |
| Server | Debian 13 or Ubuntu 24.04, 2 cores, 2 GB of memory and 20 GB of disk. It can be virtual |
| Network | The server reaches the TOS. Workstations reach the server by HTTPS |
| Database | PostgreSQL on the same server, for the history |
| Workstations | A current browser with graphics acceleration |
| Name and certificate | An internal name and a certificate from your organisation |
| From the TOS | A folder with exports or a read-only database user |
| Layout | The measurements of the terminal and the names of the blocks, as in the TOS |

The server figures are a generous estimate: with 20,000 orders and 100 workstations at once, the connector used 153 MB in a test with made-up data. Each workstation draws the 3D, not the server.

## Who is needed

- Someone from IT, for the server and the certificate.
- Whoever administers the TOS, for the exports.
- Someone from planning, for the layout and the names of the blocks.

## Data and access

- Access is by HTTPS and with a password, from the terminal's network.
- Workstations can only consult. OpenTerminal does not write to the TOS.
- The TOS data stays on the server.
- If you use an AIS source on the internet, the server asks it for the ships in the area. It does not send your calls.

## Before showing it in the control room

For a week, compare ten random orders per shift with the TOS screen. Block names are what fails most often.
