# Container spreader: how twistlocks lock onto a container

A spreader picks up a container by its four top corners: a twistlock enters each one and turns 90 degrees, and then the crane hoists. If one corner has not gone in, the sensors should prevent the lift. A twin-lift spreader takes two 20 ft containers at once with eight twistlocks.

## The four corners

A container has a hollow steel piece at each corner, called a corner casting or corner fitting. The four at the top are for lifting it. The four at the bottom are for securing it to a truck, to the ship or to the container underneath. The roof is a thin sheet and cannot take the weight of the cargo.

The hole in the casting is oval and measures [124.5 mm long by 63.5 mm wide, and the head of a twistlock is about 104 by 56](https://en.wikipedia.org/wiki/Twistlock). That leaves about 10 mm free on each side lengthways and about 4 mm across. When the head is straight, it goes in. When it has turned 90 degrees, it sits crosswise under the edge of the hole and cannot come out.

The [twistlock](../../wiki/en/glosario.md#twistlock), or *twist lock*, is also found on trailers and on board ships.

## How it locks on, step by step

1. **Set the length.** The spreader extends or retracts to the size of the container. On those that Konecranes makes for its yard machines, going from 20 to 40 ft takes [20 seconds at most](https://www.konecranes.com/sites/default/files/2018-08/kc-sc-spreader-en-01.pdf).
2. **Line up.** The operator stops the swing and lowers slowly. Many spreaders have flippers at the corners, which fold down and guide them. In the hold, the cell guides do that job.
3. **Land.** The spreader rests on the castings and the four heads enter their holes. A sensor at each corner detects the contact.
4. **Lock.** The twistlocks turn and other sensors check that they have turned all the way.
5. **Hoist.** The first few centimetres are slow, to see that the container rises level and free of whatever is underneath.

To release it, the container is set down, the twistlocks open and the spreader goes up empty. The rest of the trip is in [how a ship to shore crane works](grua-sts.md), and the [demo](https://demo.openterminal.eu/) shows it with simulated moves.

## What the lights say

The operator may be tens of metres from the container and cannot see the heads inside the holes. The ILO code on safety in ports recommends [indicators that the spreader has landed correctly and that the twistlocks are fully locked or released](https://www.ilo.org/sites/default/files/wcmsp5/groups/public/@ed_dialogue/@sector/documents/normativeinstrument/wcms_546257.pdf). They are usually lights on the spreader, in the cab or in both. Their colours depend on the manufacturer.

| Signal | What it confirms | What can be done |
| --- | --- | --- |
| Landed | All four corners are touching | Turn the twistlocks |
| Locked | All four have turned fully | Hoist with a load |
| Unlocked | All four are straight | Raise the empty spreader |
| Neither locked nor unlocked | One has stopped halfway | Do not hoist, and repeat the operation |

## Why it does not hoist if a corner is missing

The same code recommends [interlocks that prevent the twistlocks from turning unless all four are in their corners, hoisting unless all are locked or all are unlocked, and unlocking while the load is hanging](https://www.ilo.org/sites/default/files/wcmsp5/groups/public/@ed_dialogue/@sector/documents/normativeinstrument/wcms_546257.pdf). An interlock is an automatic block.

The reason is how the weight is shared. In this made-up example, a container of 28 tonnes has its cargo evenly spread:

| Corners locked | How the weight is shared |
| --- | --- |
| Four | About 7 tonnes on each |
| Three | About 14 on each of the two that are diagonally opposite, and almost nothing on the third |

With three corners, the container hangs from one diagonal. Two twistlocks carry double, the box tilts and twists, and the cargo can shift towards the side that drops. If another corner gives way, the container falls.

A head may not go in because the ship has a list, the casting is bent or a securing fitting has been left on top. The operator raises the spreader, lines it up and tries again. If the casting is broken, the container has to be lifted by other means.

## Twin lift: two 20 ft containers

Two 20 ft containers in line [take the place of one of 40](../../wiki/en/terminal.md#containers-of-20-40-and-45-ft). The twin-lift spreader lowers four more twistlocks at its centre, and each container is held by its own four corners. These are two [Konecranes models for yard machines](https://www.konecranes.com/sites/default/files/2018-08/kc-sc-spreader-en-01.pdf):

| Figure | Single | Twin |
| --- | --- | --- |
| Twistlocks | 4 | 8 |
| Maximum load | 40 t | 50 t |
| Weight of the spreader | 7.3 t | 8.2 t |

On quay cranes the limit is higher, and for one of its ranges Liebherr gives [65 tonnes with two containers](https://www.liebherr.com/shared/media/maritime-cranes/downloads-and-brochures/brochures/lcc/liebherr-sts-cranes-technical-description.pdf). Before they are taken together, their weights must be known and they must be at the same height.

The dangerous mistake is to take two of 20 for one of 40. The spreader would hold them only by their outer ends, and they would part in the middle when hoisted. This is why the ILO code recommends [detectors for two 20 ft containers](https://www.ilo.org/sites/default/files/wcmsp5/groups/public/@ed_dialogue/@sector/documents/normativeinstrument/wcms_546257.pdf) when the spreader is open to 40.

![A yellow spreader, retracted to 20 ft, over a blue container in the hold of a ship, with another like it next in line](../../../web/img/wiki/tallas.jpg)

## In the yard and on a truck

Yard cranes and shuttle carriers use the same system. The shuttle carrier stops over the container, lowers its spreader between its legs, locks on and drives away with it.

On a truck there is another risk. If the twistlocks of the trailer are still locked, the crane lifts the container and the truck with it. For yard cranes, PEMA, TT Club and ICHCA recommend [sensors that stop the hoist if the wheels rise](https://www.pema.org/wp-content/uploads/2022/09/PEMA-TT-Club-ICHCA-Recommended-Minimum-Safety-Features-for-Container-Yard-Equipment_12.12.20.pdf).

## What breaks down

The spreader takes a knock every time it lands. The sensors, the electric cables and the flippers fail, and the twistlocks wear and are inspected for cracks. A faulty sensor stops the crane even if the corner has gone in properly. The spreader is then repaired or changed, without overriding the interlock.
