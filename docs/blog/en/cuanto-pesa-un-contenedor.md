# Shipping container tare weight and max gross weight, 20 and 40 ft

An empty 20 ft container weighs about 2.2 tonnes and a 40 ft one about 3.8. Loaded, their maximum is usually between 30.5 and 36 tonnes. The exact tare and maximum of each container are painted on its door.

## Tare, payload and gross weight

- **Tare.** What the container weighs when empty, with everything fixed to it. In a refrigerated container it includes the cooling unit.
- **Payload.** What can be put inside, counting the pallets and the securing material.
- **Gross weight.** The tare plus the cargo. The maximum gross weight is the limit that must not be exceeded.

The tares in the table are [approximate values that change with the manufacturer](https://en.wikipedia.org/wiki/Intermodal_container). The limit in the ISO 668 standard [rose in 2016 from 30,480 to 36,000 kg](https://en.wikipedia.org/wiki/ISO_668), but for each container the one marked on it applies. The payload is the difference.

| Container | Approximate tare | Payload if the maximum is 30,480 kg | Payload if the maximum is 36,000 kg |
| --- | --- | --- | --- |
| 20 ft | 2,200 kg | 28,280 kg | 33,800 kg |
| 40 ft | 3,800 kg | 26,680 kg | 32,200 kg |
| 40 ft high cube | 3,935 kg | 26,545 kg | 32,065 kg |

With the same limit, a 20 ft container takes slightly more weight than a 40 ft one, because its tare is lower. This is why dense cargo, such as stone or metal, usually goes in 20 ft containers, and cargo that is bulky and light goes in 40 ft ones.

## Where to read the weight on the container

The maximum gross weight and the tare are on the door end, [in characters at least 50 mm high](https://www.bic-code.org/mandatory-operational-marks/). They usually read MAX GROSS or MGW for the maximum and TARE for the tare. Some add NET or PAYLOAD, the most cargo it can take.

The CSC plate, named after the convention on container safety, is usually [riveted to the outside of the left door](https://www.bic-code.org/csc-combined-data-plate/). It repeats the maximum gross weight and adds the stacking load, which is the weight the container can bear on top.

![A yard block seen from its end, with the container doors in view and stacks of different heights next to the truck lane](../../../web/img/wiki/bloque.jpg)

## How the weight of a loaded container is known

The mark on the door gives the limit, and the real weight has to be calculated or measured. Since July 2016, the SOLAS convention has required [the verified gross mass before the container is loaded on a ship](https://www.imo.org/en/ourwork/safety/pages/verification-of-the-gross-mass.aspx). It is known as [VGM](../../wiki/en/glosario.md#vgm) and the shipper is responsible for it.

1. **Get the weight.** Either the packed and closed container is weighed, or the packages, pallets and securing material are weighed and the tare is added. The second method needs the approval of the country's authority.
2. **Send it.** The shipper gives the figure to the shipping line and the terminal.
3. **Plan.** That weight is used to decide the slot in the yard and the place on board.

Without that figure, the container is not loaded and may miss the ship.

The road can set a lower limit than the container. For journeys between EU countries, Directive 96/53 allows [40 tonnes for the complete vehicle, or 44 for certain combinations carrying a container in intermodal transport](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A01996L0053-20190814). In a made-up example, if the tractor and trailer weigh 14 tonnes, between 26 and 30 are left for the container and its cargo.

## What changes when a crane lifts it

A Konecranes rubber tyred yard crane hoists at [31 metres per minute with a full load and 62 without one](https://www.konecranes.com/sites/default/files/2024-11/7681_rtg_technical_document_v7.pdf). Going up 12 metres takes about 23 seconds in the first case and 12 in the second, not counting starting and braking.

![A rubber tyred yard crane lowers its yellow spreader onto a 20 ft container on a truck, next to the stacks](../../../web/img/wiki/rtg.jpg)

Weight also decides whether two 20 ft containers can be taken at once. For one range of quay cranes, Liebherr gives [65 tonnes with two containers](https://www.liebherr.com/shared/media/maritime-cranes/downloads-and-brochures/brochures/lcc/liebherr-sts-cranes-technical-description.pdf). Two of 30.5 add up to 61 and are within the limit. Two of 36 add up to 72 and go one by one.

It also matters where the cargo sits. A rule of thumb in the trade is to put [no more than 60% of the weight in half of the length](https://unece.org/sites/default/files/2026-07/ECE-TRANS-WP.24-2026-08E.pdf). Beyond that, some corners of the [spreader](spreader.md) carry more weight than others, the container may go up tilted and the operator may have to set it down. It depends on how far over the limit it is and on whether the spreader can compensate for the offset. The [demo](https://demo.openterminal.eu/) shows how these cranes work, with simulated moves.

## What changes when it is stacked in the yard

The weight of a stack goes down through the corner posts, not through the roof or the walls. The container at the bottom carries the weight of all the others.

In a stack of five, all at 30,480 kg, the bottom one bears 121,920 kg. That is below the stacking load of 213,360 kg that the current ISO 1496 standard requires as a minimum. According to the [revision of the CTU Code submitted in 2026](https://unece.org/sites/default/files/2026-07/ECE-TRANS-WP.24-2026-08E.pdf), a container with less than that value is not suitable for sea transport without restrictions. The [2014 edition](https://unece.org/fileadmin/DAM/trans/doc/2014/wp24/CTU_Code_January_2014.pdf) set that limit at 192,000 kg, which is also above the example. The plate gives the stacking load for 1.8 times gravity, because the movement of the ship increases the strain. A post that has been hit bears less, which is why a damaged container is set aside.

The ground takes the whole stack: about 152 tonnes on four points, 38 on each. If the surface gives way, the stack leans. The height allowed depends on the paving, the crane and the wind at each terminal.

The order matters too:

- **Exports.** They are usually grouped by weight, ship and destination. Heavy ones go at the bottom on the ship, and if they are under the light ones in the yard, rehandles are needed.
- **Empties.** An empty 40 ft container offers the wind the same side as a full one and weighs about eight times less. In bad weather, stacks are lowered or tied down. In the [incident simulation](../../wiki/en/simulacion.md), a gust brings down the empties at the top.
