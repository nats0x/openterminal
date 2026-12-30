# How a ship to shore crane works: cycle and moves per hour

A ship to shore (STS) crane, or quay crane, takes the containers off a ship by their corners and lowers them to the quay. It does so with a trolley that runs along a beam and a spreader that hangs from it. In a large port it makes [between 25 and 40 moves per hour, according to a 2017 UNCTAD report](https://unctad.org/system/files/official-document/rmt2017ch4_en.pdf), which is one every minute and a half to two and a half minutes.

## The parts that move

The crane runs on rails along the quay and stops in front of one bay of the ship. The boom is the part of the beam that reaches over the water. The trolley runs along the beam, usually with the cab of the operator, who works looking down. The [spreader](../../wiki/en/glosario.md) hangs from the trolley. It is a frame that adjusts to the length of the container.

![The blue boom of a quay crane over a container ship, with the yellow spreader hanging from its ropes next to the deck cargo](../../../web/img/wiki/pluma.jpg)

These are the figures that [Konecranes gives for its STS cranes](https://www.konecranes.com/system/files/2024-04/7593_sts_monobox_technical_doc_v1.pdf). They change with the model and with the size of the ships it serves.

| Figure | Range |
| --- | --- |
| Outreach from the waterside rail | 65 to 75 m |
| Maximum height above the rail | 52.5 to 57.5 m |
| Hoisting with load | 75 to 90 m/min |
| Hoisting when empty | 150 to 180 m/min |
| Trolley speed | 180 to 300 m/min |

## The discharge cycle, step by step

1. **Lower into the hold.** The empty spreader enters the cell guides, vertical rails that lead it to the container. Most decks have no guides and the operator has to line it up.
2. **Pick up.** The spreader lands on the roof, and its four twistlocks enter the corners and turn. The crane must not hoist until the sensors confirm that they are locked.
3. **Hoist.** The first few metres are slow, to check that the container comes away freely. Then it goes up until it clears the stacks in its path.
4. **Cross.** The trolley travels towards land. If the height allows it, it starts moving before the hoist has finished, and it brakes so that the load does not arrive swinging.
5. **Set down.** The container is lowered onto a truck or an AGV, or to the ground if a shuttle collects it. Those from the deck usually have securing fittings underneath, which workers remove on the quay.
6. **Return.** The twistlocks open, the spreader goes up empty and the trolley goes back to the ship.

In the [demo](https://demo.openterminal.eu/) you can click a quay crane and watch it discharge, with simulated moves. What happens to the container afterwards is in [how a terminal works](../../wiki/en/terminal.md).

## How long a cycle takes

This made-up example uses the speeds in the table. The crane goes up and down 30 metres on each side, at the same speed, and the trolley travels 50 metres out and 50 back.

| Part | Distance | Time |
| --- | --- | --- |
| Up and down with load | 60 m | 40 to 48 s |
| Up and down when empty | 60 m | 20 to 24 s |
| Trolley, out and back | 100 m | 20 to 33 s |
| Total | 220 m | 80 to 105 s |

That total would give between 34 and 45 cycles per hour. Starting, braking, lining up and locking the twistlocks make it longer. Hoisting and moving the trolley at the same time makes it shorter. A cell at the bottom of the hold takes longer than one on deck close to the quay.

## Two 20 ft containers at once

With a twin-lift spreader, the crane moves two 20 ft containers in one cycle, one behind the other, if they are at the same height and within the weight limit.

For one of its ranges, Liebherr gives [40 or 50 tonnes with one container and 65 with two](https://www.liebherr.com/shared/media/maritime-cranes/downloads-and-brochures/brochures/lcc/liebherr-sts-cranes-technical-description.pdf). A container can reach [36 tonnes gross under the ISO 668 standard](https://en.wikipedia.org/wiki/ISO_668), so two at the maximum would add up to 72 and that crane would take them one by one. When comparing rates, check whether that lift counts as one move or as two.

## What lowers the moves per hour

The average depends on the region: the UNCTAD report gives [about 20 moves per crane per hour in Western Africa, 25 to 30 in South Africa and 35 to 40 in Asia](https://unctad.org/system/files/official-document/rmt2017ch4_en.pdf). These are the main things that slow a crane down:

- **Waiting for the vehicle.** With no truck or AGV underneath, the container is left hanging. With shuttles, the crane sets it down on the ground and carries on.
- **Opening the hold.** Many hatch covers are lifted off by the crane itself, and that trip moves no container.
- **Changing bay.** The whole crane travels along the quay.
- **Lashing.** The bars on the deck containers have to be released before they are lifted.
- **Rehandles.** A container that is staying on board may be on top of the one to be discharged.

## What breaks and when work stops

A container can jam in the guides on its way up. The jolt goes into the ropes and the structure, which is why some cranes have snag protection. The twistlocks and sensors of the spreader also fail, because it takes a knock every time it lands.

Wind stops the whole crane. Konecranes sets the working limit at [20 m/s, about 72 km/h](https://www.konecranes.com/system/files/2024-04/7593_sts_monobox_technical_doc_v2.pdf), and each terminal may stop earlier. The wind can push a crane along the rail, and the guidance published by PEMA recommends [brakes, an anemometer, storm pins and tie-downs at the corners](https://www.pema.org/quay-cranes-minimum-safety-features-updated/).

When a crane stops, its vehicles queue and the ship may leave late. The [incident simulation](../../wiki/en/simulacion.md) page explains how to try a breakdown and see the moves that are lost.
