# Terminal design

In **Design** you draw your terminal on a plan to scale. Click **Apply in 3D** and it appears with its cranes, trucks and ships at work.

![The plan leaning back, with the tools on the left and the measurements of the chosen block on the right](../../../web/img/editor-en.jpg)

## Tools

| Tool | How to use it |
| --- | --- |
| **Select** | Click a piece to see its measurements. To change its place, click **Move** in its panel and drag it, or drag its white squares to resize it. Click **Done** when you finish |
| **Several** | Draw a frame around the pieces you want to choose, or click them one by one |
| **Street** | Click where one is missing and the one that fits goes in, from crossing to crossing. You can also drag to draw it, and turn a corner without letting go |
| **Block** | Choose one from the catalogue and click where it goes |
| **Area** | Choose a hall, offices, an apron or whichever you need from the catalogue and click where it goes |
| **Vessel** | Click on the quay where it berths |
| **Tracks** | Click where the first track goes, to one side of the gate |
| **Pre-gate** | Click outside the fence, where the control is |

With a block or an area from the catalogue, the plan shows how it would look under the pointer. If it does not fit between the streets and its neighbours, it adjusts to the gap. To give it another size, drag the area. With **Shift** you place several in a row.

![A hall from the catalogue before it is put in its place](../../../web/img/wiki/catalogo-en.jpg)

As you draw or move you see the metres, the m² and the distance to the pieces nearby. Pieces snap to the streets and to each other, and a line marks the ones they are level with. None of them leaves the terminal: if you take one further, it stays at the edge.

### Multiple selection

With several chosen you can move them together with **Move**, line them up, space them out evenly, duplicate them, remove them or change the measurements they have in common. With the **Select** tool, click with **Shift** to add more.

### View

| What you want to do | With a mouse | On a touch screen |
| --- | --- | --- |
| Pan | Drag | Drag |
| Zoom in or out | Wheel | Pinch |
| Turn and tilt | Drag with the right button | The buttons at the bottom right |

With the plan tilted you see how tall the stacks, the cranes and the buildings are, and you draw just as from above.

## Sample plans

**Plans** opens a gallery with a blank terminal, the sample one, an automated one, the Rotterdam one that the demo opens with, the Baltic one, one with several quays and one more for each shape of quay. Click one and the whole terminal changes: land, streets, blocks, cranes and ships. If you do not like it, **Undo** brings back the one you had.

![The gallery of plans to start with](../../../web/img/wiki/planos-en.jpg)

## Shape of the quay

| Shape | What it is |
| --- | --- |
| **Straight** | A single front |
| **L-shaped** | The front and a quay that goes inland on one side |
| **U-shaped** | A dock with ships at both walls |
| **Two U** | Two docks with a tongue of yard in between |
| **Straight and U** | A long front and a dock at the end |
| **Pier** | A quay that goes out into the water, with ships on both sides |

![Two docks drawn in the editor](../../../web/img/muelle-forma-editor-en.jpg)

**Swap left and right** turns the plan around, for example to have the L on the left.

![The same terminal in 3D](../../../web/img/muelle-forma-dos-u.jpg)

### Stretches

The quay is a row of straight stretches, each one with its own angle. Click one at the water's edge, or in the list on the right, and you can:

- Change its length and its angle. Click **Move** and drag its white squares, which snap to right angles, or type the metres and the degrees: 0 goes along the front, 90 inland and −90 out to sea.
- Set it along the front, inland, out to sea or backwards, in **Direction**.
- Add another stretch before or after it, or remove it.
- Open a dock in the middle, if it is 330 m or longer.
- Name it. If you leave it empty it is Quay 1, Quay 2 and so on, from left to right.
- Decide whether vessels berth there or only the wall is left.

The yard follows the quay when you change a stretch. If a street or a block is in the way, all the streets and blocks are laid again and a notice tells you.

Each quay numbers its bollards from B01. To take a ship from one quay to another, click it and choose **Quay**.

### Entry manoeuvre

The ship arrives further out, stops in front of its quay and two tugs turn it in open water. Then it moves along the dock and comes alongside. At the left wall it enters by the bow and at the right one by the stern, and it leaves the same way.

![A ship enters the dock with two tugs](../../../web/img/muelle-forma-entrada.jpg)

That is why a dock has to be wide. With two ships of 240 m, one at each wall, it takes about 127 m. If it is short of that, the warning says how many metres are missing.

## Vessel models

The **Vessel** tool opens a catalogue with 36 real models of container ship, drawn to the same scale. Choose one and click on the quay.

![The catalogue of vessels beside the plan, with three different models at berth](../../../web/img/wiki/catalogo-buques-en.jpg)

| Capacity | Models |
| --- | --- |
| Up to 3,000 TEU | Feeder, Geared feeder, LNG feeder, Methanol feeder, Geared feedermax, Bangkokmax, Geared Chittagongmax, Geared reefer, Handy, Bridge at the bow |
| From 3,000 to 9,000 TEU | Geared wide beam, Geared WAFmax, Panamax, Post-Panamax, Sammax, S class |
| From 9,000 to 17,000 TEU | Cap San, Neo-Panamax, E class, H class, Bridge at the bow |
| Over 18,000 TEU | Triple E, Evergreen G, COSCO Universe, OOCL Hong Kong, Jacques Saadé, Hamburg Express, MSC Gülsün, HMM Algeciras, Evergreen A, ONE Innovation, OOCL Spain |

Each model has its beam and its tiers of load, with the deckhouse, the funnels, the wind deflector at the bow and its own cranes where they go. The ones that only one carrier has come in its colours.

Some names say where their limit is: the ports of Bangkok and Chittagong, those of West Africa in the WAFmax, those of South America in the Sammax, and the locks of Panama, the old ones in the Panamax and the new ones in the Neo-Panamax.

The vessel takes the usual length of its model or, if there is no room, the shortest of its class. **Model**, in the panel of the vessel, changes it for another one. If the new one does not fit where it is, it moves to the nearest free place, and if it takes fewer STS the extra ones go.

With **By its length** the vessel follows no model, and you can give it any length from 120 to 400 m.

## Depth and yard

With nothing chosen, the panel has the depth of the terminal, the width of new streets and the machines that go between the quay and the yard. **Fill the yard** lays out equal streets and blocks. In terminals with several quays you choose the rows of blocks behind them, and with 0 the quays at the sides go on to the fence.

If one side of the yard goes further back than the fence of the gate, choose it in **Deeper on one side**. Two more figures show: where it begins, from the centre of the terminal, and how far back it goes. The blocks and the streets of that side can take that ground, and the port road goes behind it.

There you also choose the colour of the quay cranes and that of the yard cranes, from the usual ones in ports or any other. With **Manufacturer colours** ticked in Settings, each branded crane has that of its maker.

## Streets

With the **Street** tool, the one that fits in the gap shows under the pointer, joined to the ones that are already there. A click puts it in. If you move it later, the ones that end on it follow.

![A new street from crossing to crossing, before it is laid, on the raised plan](../../../web/img/wiki/calles-en.jpg)

Its panel sets whether it is two-way or one-way. One-way streets have arrows, and the trucks that went against them find another route. If that leaves a block, the cranes of a vessel or the exchange without trucks, there is a warning.

**Angle** sets how many degrees it leans, up to 45 each way. A street at an angle moves on its own and joins the ones that it crosses.

When a block or a vessel lacks a street, its panel has the button **Lay the missing street**.

## Gates, pre-gates and route

You move the gate like any other piece. It has one to six lanes each way.

**Add another gate**, in the panel of the gate, opens one more on the fence, up to four. Each one has its own lanes, type and access road, and road trucks come in through the one nearest to their block, or through another one if that one already has many. The exchange and the offices only go at the first one.

A **pre-gate** is a first control outside the fence. An arch reads the plate and the container, the driver checks in at a kiosk and the truck goes on to the gate. Next to it there is a truck park for those that arrive ahead of their time. You can put up to 12 wherever they are in your terminal, in front of the gate, to one side or several hundred metres away, and the road finds its own way through them.

**Truck route**, in the panel of each gate, says which pre-gates its trucks go through and in which order. Two gates can share the same one. With more than one gate, **Trucks leave** chooses the one they go out by, except at the one with the exchange, where they come in and go out by the same one.

When you choose a gate or a block, the plan draws the route of its trucks there and back.

![A gate chosen on the plan, with the two pre-gates that its trucks go through and their route drawn](../../../web/img/wiki/recorrido-en.jpg)

**Type** sets what it is like, with a drawing of each one: booths, an automatic portal without booths, a great canopy, a great arch, tensile sails, a saw-tooth roof, a tiled roof, a bridge building, one made of containers or an exchange with shuttles. The last one needs 85 × 117 m of ground on one side of the gate for the bays where trucks are loaded and unloaded, and the plan says so when there is no room. The shuttles take the containers to two blocks of the yard, which no longer get road trucks, along a road of their own that also needs free ground up to the last street.

**Offices**, in the panel of the gate, changes the building beside it.

## Building formats

**Format**, in the panel of a building zone, sets what it is like. The catalogue of the **Area** tool shows them in the same groups.

![The control tower and the offices, among gardens and trees](../../../web/img/wiki/edificios.jpg)

| Group | Formats |
|---|---|
| Offices | Glass headquarters, curved glass tower, cantilevered offices, twin blocks with footbridge, latticed, courtyard, terraced and container offices, brick port building, green-roofed pavilion and prefabricated modules |
| Staff buildings | Control tower, round control tower, canteen and changing rooms, infirmary, training centre and multi-storey car park |
| Work buildings | Plain hall, machine workshop, consolidation shed, automatic warehouse, cold store, container washing and repair, inspection with scanner, border inspection post, container scanner, fire station, fuel and hydrogen, and AGV charging |
| Utilities | Electrical substation and pumping station |

Each one adapts to the width, depth and height of its zone, and a long zone holds several in a row.

## Access to the buildings

Buildings for people, such as the offices or the control tower, and car parks do not join the streets where the cranes work. They have a staff street that comes from the port road, with pavements, trees and a barrier, and a fence keeps them apart from the yard. The ones that stand together share a street.

Working buildings, such as the workshop, the consolidation shed or the inspection, have their own way to a street of the yard. An installation, such as the substation, has none.

A building for people with no free way to the road stays inside its fence, with a footpath to the nearest street and a pedestrian crossing when there is room on the other side.

**Access**, in the panel of the zone, changes what a building or a car park does: from outside the fence, from a street of the yard or only on foot.

## Measurements of a block

The panel of a block draws it to scale, seen from one end, with its crane and its containers. When you click a cell, the block takes that number of rows and tiers. The TEU and the m² change with it.

**Angle** turns it, up to 45 degrees each way, to line it up with a quay that is not straight. After you click **Move**, its white squares stretch it along its own sides.

![The panel of a block, with its drawing, its crane and its containers](../../../web/img/wiki/panel-bloque-en.jpg)

## Manual, semi-automatic and automatic yard

Each block has its own operation, so a terminal can mix all three:

- **Manual**: RTG with an operator in the cab.
- **Semi-automatic**: RTG without a cab, driven from the control room.
- **Automatic**: rail-mounted crane, with a fence around the block.

The truck loads beside the stack. An automatic block can also have transfer areas at its ends, for the shuttles or AGVs of the quay or for road trucks, and then the containers come in and out there. With one at each end it has two cranes, and each one works in its half. Three more rows fit where the truck lane was.

## Block contents

**Cargo** sets whether the block is for general cargo, reefers or dangerous goods. Reefers come with their plugs and lights, and you can also put just a few rows of them at one end of a general block. To do that, click a bay in the drawing of its **Ends**. Dangerous goods are sorted by class, one in each bay.

Among the zones there are **Reefer connection** and **IMO area**, which hold the same without a crane of their own.

## Crane manufacturers

**Crane manufacturer** gives the chosen block the model of Konecranes, ZPMC, Kalmar, Liebherr or Künz, depending on its operation. The quay cranes and the shuttles or AGVs are chosen in the panel with nothing selected, which also has the STS without a cab, with ABB remote control.

## Areas

With nothing chosen, the end of the panel has the m² of streets, blocks, areas and tracks, and the TEU that fit. TEU are slots: two per 40 ft container, by rows and tiers.

## Warnings

The first warning is at the bottom, over the plan, and each piece it is about has a sign.

- **In red**, what stops you from applying the plan: pieces that overlap, lie outside or stand over the water, a ship that does not fit at its quay, a narrow dock or two cranes that touch at a corner.
- **In yellow**, what leaves something idle: a block without a street at both ends, or a crane without streets on each side.

Click the warning to go to the piece. If there are more, each click goes on to the next one.

## Limits

| Measurement | From | To |
| --- | --- | --- |
| Width of the terminal | 200 m | 7,000 m |
| Depth | 150 m | 5,000 m |
| Length of a stretch of quay | 40 m | 4,000 m |
| Stretches of quay | 1 | 30 |
| Width of a pier | 80 m | |
| Gates | 1 | 4 |
| Pre-gates | 0 | 12 |
| From a pre-gate to the fence | 75 m | 600 m |
| Streets, blocks and areas | | 150 of each |
| Street width | 12 m | 20 m |
| Block length | 52 m | 420 m |
| Rows in a block | 5 | 10 |
| Rows in a block with a transfer area | 8 | 13 |
| Tiers in a block | 1 | 6 |
| Ship length | 120 m | 400 m |
| Ships | 1 | 8 |
| Rail tracks | 0 | 10 |
| Rail cranes, from 4 tracks up | 1 | 4 |

- The quay, the streets and the blocks can be at an angle. Buildings, tracks and gates are square to the terminal.
- The gates are on the land side, all on the same fence, 85 m or more from the street that they come to.
- A curved quay is drawn with several straight stretches.
- The quay goes from one side of the terminal to the other and cannot cross itself.
- On a quay with many cranes one of them may stand idle, if its trucks find no slot among the others.
- Tracks do not cross streets. They go from the gate to one side of the terminal or, with **Between two points**, from wherever you say to wherever you say.
- Trains and their cranes depend on the length between the buffers and the curve. With enough room trains reach 700 m, and if it is short there are fewer cranes.
- For the trucks to get to the train, draw a street beside the tracks that goes by both ends of their cranes and reaches the gate. The slip roads come by themselves.

## Saving the plan

The plan stays in your browser. In **Plans**, **Save file** creates a file to take it to another computer and **Open** brings it back, even half drawn. Plans from earlier versions open too. In the installed application, **Back to the shared plan** opens the one that every screen shows, and applying it removes yours.

Give each block the name your TOS uses. That is how the [TOS orders](tos.md) find their place.

## Keyboard

| Key | What it does |
| --- | --- |
| 1 to 8 | Change the tool, in the order of the buttons |
| Q, E | Turn the plan |
| R, F | Tilt the plan and straighten it |
| N, Shift N | Choose the next piece or the one before, also the gates, the tracks and the quays |
| Enter | Puts the piece of the tool in the middle of the view |
| G | Turns the block, the area or the pre-gate a quarter, and changes the direction of the street |
| Arrows | After you click **Move**, they take the piece one metre. With Shift, ten |
| Delete | Removes what is chosen |
| Ctrl A | Chooses all the blocks, areas and streets |
| Ctrl D | Duplicates blocks and areas |
| Ctrl Z, Ctrl Y | Undo and redo |
| Escape | Stops moving the piece. After that, it drops the tool or the piece |
