# Berth plan

**Berthing** shows the berths of the next 3 or 7 days. The quay runs across and time runs down. The orange line is the current time.

![The berth plan, with two quays and their calls](../../../web/img/berthing-en.jpg)

## Read a block

Each block is a call. Its width is the quay that the ship takes up and its height is the time alongside. Inside are the code and voyage, the name, the times, the moves and the STS.

Above each quay are its length, its occupancy over the days in view and the position of its cranes.

![The bollards on the edge of the quay, next to a ship alongside](../../../web/img/wiki/bolardo.jpg)

The bollards are the pieces where the ropes are made fast. They are numbered every 20 metres and say which stretch a ship takes up.

## Open a call

Click a block to open its card:

| Item | What it is |
| --- | --- |
| ETB and ETD | Expected time of berthing and of departure |
| Place | Quay and bollards, from first to last |
| Length | Length of the ship in metres |
| Cranes | STS assigned |
| Discharge and load | Planned moves of each kind |
| Done | Moves done so far |

From the card you can see the arrival, the work or the departure of that ship in 3D.

## With the calls of your terminal

The installed application uses your [list of calls](ficheros.md#list-of-calls), if there is one.

- A ship needs ETA, ETD and both bollards to be drawn at the quay. The others are listed as having no place assigned.
- Two ships on the same stretch at the same time have a red border.
- The plan is for consultation. Calls are changed in your TOS.

## Ship codes

`TAGE 336E` is the code of the ship and the voyage. In the demo the code is four letters of the name, and the last letter of the voyage is the heading: N, S, E or W. Each terminal sets its own codes, so the same ship may have a different one at yours.
