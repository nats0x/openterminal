# Berthing

**Berthing** shows the berths of the next 3 or 7 days. The quay runs across and time runs down. The orange line is the current time.

![The berth plan, with each quay and its calls](../../../web/img/berthing-en.jpg)

## Details of each call

Each block is a call. Its width is the quay that the ship takes up and its height is the time alongside. Inside are the code and voyage, the name, the times, the moves and the STS.

Above each quay are its length, its occupancy over the days in view and the position of its cranes.

![The bollards on the edge of the quay, next to a ship alongside](../../../web/img/wiki/bolardo.jpg)

The bollards are the pieces where the ropes are made fast. They are numbered every 20 metres and say which stretch a ship takes up.

## Call card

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

## Stowage plan

**See the load**, on the card, shows the ship at sea with its side open. You see all its containers, on deck and in the hold: which come off, which go on and which stay on board.

![A ship at sea with its side open and every container in the colour of its carrier](../../../web/img/carga-en.jpg)

- **Time.** **On arrival** is the load that the ship brings and **On departure**, the one that it takes away. If it is berthed, **Now** shows what the STS have done so far and moves on with the clock. Move the slider or click **Play** to watch the whole call at its quay, with the place of what is still to be loaded drawn with lines.
- **Colour.** By carrier, by move or by crane.
- **One bay.** Click it on the profile of the ship to cut the ship there and see the whole section. Click it again to go back to the whole ship.
- **One container.** Click it to see its bay, its row, its tier, the STS that moves it and the time.
- **Each STS.** Which bay it is working and how many moves it has done.

![The ship at its quay halfway through its call, with what is still to come off, what has gone on and the STS that move it](../../../web/img/carga-muelle-en.jpg)

![The ship cut at a bay, with every container on deck and in the hold in the colour of its carrier](../../../web/img/carga-bahia-en.jpg)

The load is an example. It adds up to the moves of the call and keeps to the order: nothing comes off with another container on top, and the hold is opened once its deck is clear. It takes no account of weights, stability, ports of destination or dangerous goods. It is not available yet for the calls of your TOS.

## Delay and breakdown simulation

Drag down a ship that has not berthed yet, or click a block and use its two controls:

- **What if it is late?** delays its arrival by up to 48 hours.
- **What if an STS stops?** takes one crane away for that long, from now or from when it starts work.

The plan is worked out again at once. The dashed outline is where each ship was, the stripes are the time it waits and the black tag is how late it leaves. Above the plan are the ships affected, the total delay and up to three decisions that reduce it, with what each one saves. Click them to apply them and again to drop them. **Back to the plan** leaves it as it was.

This is how it is worked out:

- Ships berth in order of arrival, as soon as their stretch of quay is free.
- There is one hour between a ship and the next one on the same stretch, or less if the plan already had it so.
- Each crane keeps the pace of the plan: moves divided by hours and cranes.
- One more STS only helps while there is a free one on that quay.

It does not count tides, pilots, shifts or the time to move a crane. It is a trial: it changes neither the 3D view nor your TOS.

## Calls of your terminal

The installed application uses your [list of calls](ficheros.md#list-of-calls), if there is one.

- A ship needs ETA, ETD and both bollards to be drawn at the quay. The others are listed as having no place assigned.
- Two ships on the same stretch at the same time have a red border.
- The plan is for consultation. Calls are changed in your TOS.

## Ship codes

`TAGE 336E` is the code of the ship and the voyage. In the demo the code is four letters of the name, and the last letter of the voyage is the heading: N, S, E or W. Each terminal sets its own codes, so the same ship may have a different one at yours.
