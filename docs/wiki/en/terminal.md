# How a terminal works

What happens to a container from the arrival of the ship until it leaves by the gate or by rail, and the machines that move it.

![The whole terminal from the water, with the quay in front, the yard behind it and the gate at the far end](../../../web/img/wiki/terminal.jpg)

## The four areas

| Area | What is done | Who works there |
| --- | --- | --- |
| Quay | Loading and discharging ships | STS cranes |
| Yard | Keeping the containers until they leave | RTG or RMG cranes |
| Gate | Receiving and dispatching road trucks | Number plate reading and control |
| Rail | Loading and discharging wagons | Gantry crane on rails |

Between areas, the containers travel on terminal trucks, which do not go out on the road.

## 1. The ship berths

Two tugs take the ship to its place at the quay, which is given by the numbers of its bollards. That place and its times are decided beforehand, in the [berth plan](atraques.md).

![A container ship enters the port with two tugs and the quay waits with the booms up](../../../web/img/barcos.jpg)

## 2. The quay crane discharges

The STS lowers its boom over the ship. The spreader takes the container by its four corners and leaves it on a truck that waits underneath. On a large ship several cranes work at once, each on its own bay.

![STS cranes working on a container ship](../../../web/img/wiki/sts.jpg)

## 3. The truck takes it to the yard

The truck follows the direction of the streets to the lane of its block and stops next to the yard crane.

## 4. The yard crane stacks it

The RTG takes it from the truck and leaves it in its slot. It works astride the rows and the truck lane.

![An RTG crane on its block, with the rows of containers under it](../../../web/img/wiki/rtg.jpg)

## 5. It leaves by the gate or by rail

A road truck comes in through the gate, picks up the container at the block and leaves. Those that go on by rail are taken to the rail crane.

![A road truck arrives at the terminal gate](../../../web/img/wiki/puerta.jpg)

Exports go the same way in reverse: they come in by the gate or by rail, wait in the yard and go on board. In a transhipment, the container arrives on one ship and leaves on another.

## How to say where a container is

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
