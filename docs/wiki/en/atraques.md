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

## See the load of the ship

**See the load**, on the card, shows the ship on its own with a see-through hull. It tells which containers come off, which go on and which stay on board, on deck and in the hold.

![The load of a ship in 3D halfway through its call, with what is still to come off, what has gone on and the bay of each STS](../../../web/img/carga-en.jpg)

- **Time.** Move the slider or click **Play** to watch the whole call, from arrival to departure. What is still to be loaded is half transparent.
- **Colour.** By move, by carrier or by crane.
- **One container.** Click it, or choose its bay in the list, to see that bay on its own with the row, the tier, the STS that moves it and the time.
- **Each STS.** Which bay it is working and how many moves it has done.

The load is an example. It adds up to the moves of the call and keeps to the order: nothing comes off with another container on top, and the hold is opened once its deck is clear. It takes no account of weights, stability, ports of destination or dangerous goods. It is not available yet for the calls of your TOS.

## Try a delay or a breakdown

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

## With the calls of your terminal

The installed application uses your [list of calls](ficheros.md#list-of-calls), if there is one.

- A ship needs ETA, ETD and both bollards to be drawn at the quay. The others are listed as having no place assigned.
- Two ships on the same stretch at the same time have a red border.
- The plan is for consultation. Calls are changed in your TOS.

## Ship codes

`TAGE 336E` is the code of the ship and the voyage. In the demo the code is four letters of the name, and the last letter of the voyage is the heading: N, S, E or W. Each terminal sets its own codes, so the same ship may have a different one at yours.
