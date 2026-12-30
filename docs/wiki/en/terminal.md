# How a terminal works

What happens to a container from the arrival of the ship until it leaves by the gate or by rail, and the machines that move it.

![The terminal from the air, with the quays along its edges, the yard in the middle and the city behind](../../../web/img/wiki/terminal.jpg)

## The four areas

| Area | What is done | Who works there |
| --- | --- | --- |
| Quay | Loading and discharging ships | STS cranes |
| Yard | Keeping the containers until they leave | RTG or RMG cranes |
| Gate | Receiving and dispatching road trucks | Number plate reading and control |
| Rail | Loading and discharging wagons | Gantry crane on rails |

Between areas, the containers travel on machines that do not go out on the road:

| Machine | How it carries the container |
| --- | --- |
| Terminal truck | On a trailer, with a driver |
| AGV | On top, without a driver |
| Shuttle | Between its legs. It takes it from the ground and leaves it on the ground, so no crane has to wait |

## 1. The ship berths

Two tugs take the ship to its place at the quay, which is given by the numbers of its bollards. That place and its times are decided beforehand, in the [berth plan](atraques.md). Before that, a boat has put the pilot on board to guide the ship in.

![A container ship enters the port with two tugs and the quay waits with the booms up](../../../web/img/barcos.jpg)

## 2. The quay crane discharges

The STS lowers its boom over the ship. The spreader takes the container by its four corners and leaves it on a truck or an AGV that waits underneath, or on the ground if a shuttle picks it up. On a large ship several cranes work at once, each on its own bay.

![STS cranes working on a container ship](../../../web/img/wiki/sts.jpg)

## 3. It goes to the yard

A truck follows the direction of the streets to the lane of its block and stops next to the yard crane. A shuttle leaves it in the transfer area, at the end of an automatic block, and an AGV waits there until the crane takes it off.

Cranes do not always keep the same pace. In the demo, an STS falls behind or stops for some minutes and its AGVs queue on the quay road. When it catches up, the queue moves to the block.

![A shuttle with a container between its legs, on the quay road](../../../web/img/wiki/shuttle.jpg)

## 4. The yard crane stacks it

The RTG takes it from the truck and leaves it in its slot. It works astride the rows and the truck lane. In an automatic block the crane runs on rails and nobody is inside.

![An RTG crane on its block, with the rows of containers under it](../../../web/img/wiki/rtg.jpg)

## 5. It leaves by the gate or by rail

A road truck comes in through the gate, picks up the container at the block and leaves. At a gate with an exchange it stays out of the yard: it backs into a numbered bay and a shuttle puts the container on it. Those that go on by rail are taken to the rail crane.

![A road truck leaves through the terminal gate](../../../web/img/wiki/puerta.jpg)

![A shuttle leaves a container on a road truck in the exchange](../../../web/img/wiki/intercambio.jpg)

Exports go the same way in reverse: they come in by the gate or by rail, wait in the yard and go on board. In a transhipment, the container arrives on one ship and leaves on another.

## Containers of 20, 40 and 45 ft

A ship or a block carries them mixed, and two of 20 ft take the place of one of 40.

| Size | Where it goes | How the quay crane takes it |
| --- | --- | --- |
| 20 ft | On the ground, in the hold or on top of another one of 20 | Two at a time or one by one |
| 40 ft | On the ground, in the hold, on top of another one of 40 or of two of 20 at the same height | One by one |
| 45 ft | At the top, where its ends do not touch the ones beside it | One by one, with the spreader fully open |

One of 20 ft does not go on top of one of 40, because halfway along it there are no corners to rest on.

A road truck brings one of 40 ft, two of 20 or a single one of 20, sometimes on a trailer of its size.

## Reefers and dangerous goods

A reefer is a refrigerated container and needs power. In the yard they stand in rows with plugs, and the workers go up to plug them in.

Dangerous goods carry a diamond with their IMO class and are kept apart. Some classes cannot be together, so each bay holds a single one and next to it there is only another that can be its neighbour.

![A block of dangerous goods, with the diamond of its class on each container](../../../web/img/wiki/peligrosas.jpg)

## Position of a container

Every slot of the yard has an address. `A05-08-03-2` reads like this:

| Part | What it is | In the example |
| --- | --- | --- |
| Block | The group of stacks | A05 |
| Bay | The position along the block | 08 |
| Row | The position across it | 03 |
| Tier | The level, counted from the ground | 2 |

![A block seen from its end, with the rows, the tiers and the truck lane](../../../web/img/wiki/bloque.jpg)

Each TOS writes it in its own way, with hyphens, with dots or all together. On the ship the idea is the same: bay, row and tier.

## Who gives the orders

The TOS decides which container moves, with which machine and to which slot. Each of those decisions is a work order. OpenTerminal [reads those orders](tos.md) and shows where they are.
