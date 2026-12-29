# Updates

What has changed in OpenTerminal, with the latest first.

## 29 December 2026

### The STS of each ship in Berthing

![The berth plan, with each STS as a strip in its colour inside the ship and the card of a call](../../../web/img/berthing-en.jpg)

[Berthing](atraques.md) goes up to the next 30 days, is larger and has less text. Inside each ship, every STS is a strip in its colour, from the hour it starts to the hour it ends. The STS change from one call to the next, and when you click a call you see the moves that each crane has done and the bay that it works.

### Keys and terminal time in the demo

The keys 1 to 8 open the [buttons of the bar](moverse.md), and only one stays open at a time. The time is at the top left with the time zone of the terminal, which changes by itself between summer and winter. In **Replay**, the day is chosen in a calendar, on the left of the line. Every window closes with the same button, always in its top right corner.

The panels open from the bar, in the middle, and the help to move around takes up much less room. When you let go of a machine, a ship or a container with Escape, the camera stays where it is.

### A month of moves

The [history](movimientos.md#history) goes back 30 days, and you can see, search and download all of them at once.

### Roads with bends and a roundabout

The road of the tugs and the pilots ends in a roundabout and joins the one of the port with wide bends. Their quay is plainer, and the street of the quay turns at the corner of the terminal instead of being cut off. The gate of the demo is the great canopy, which is also the one of a new plan.

### A button to move the pieces

In [Design](disenar.md#tools), clicking a piece chooses it and does not move it. To change its place or its size there is the **Move** button in its panel, and **Done** when you finish. If you drag without it, the plan pans, also over the pieces.

### Pre-gate with a roundabout in the demo

![The circuit of the trucks outside the fence: the pre-gate, the waiting area and the roundabout before the gate](../../../web/img/wiki/circuito.jpg)

Road trucks go through a [pre-gate](disenar.md#gates-pre-gates-and-route) before they get to the gate. They leave the bridge, turn towards the control and come to a roundabout, where a truck can turn round and leave without getting to the gate. Beside the control there is a waiting area for the ones that arrive early.

In the bends, the lanes of these roads go further apart so that two trucks fit side by side.

### Curved bridge to the city

![The curved bridge to the city, with its two walkways and a deck that is thinner between the piers](../../../web/img/wiki/puente-curvo-nuevo.jpg)

The curved bridge now begins and ends its bend little by little, has a walkway on each side and is thinner between the piers. Where it gets to the city it widens to the avenue.

## 28 December 2026

### A real terminal in the demo

![The terminal from the air, with its two quays in an L and the blocks in a row behind](../../../web/img/wiki/roterdam.jpg)

The [demo](https://demo.openterminal.eu/?lang=en) opens with the layout of a real terminal of Rotterdam, taken from [OpenStreetMap](https://www.openstreetmap.org/copyright). The two quays, the 27 automatic blocks and the gate are where that map says, less than 25 m apart, except that the blocks begin 50 m nearer to the quay: its cranes are twice as wide as these ones, and that ground would look empty here. The tracks go behind the blocks, further to the left than the real ones, and the buildings behind them are nearer. The ships, the orders and the incidents are made up.

### A single bar in the demo

![The demo with the whole screen for the terminal and one bar at the bottom, with the hour and a button for each thing](../../../web/img/wiki/barra-en.jpg)

The demo leaves the whole screen to the terminal, with one bar at the bottom and a drawing and a name on each button. **Replay** opens the [timeline](moverse.md#timeline), with a button for each of the last seven days, and the card only shows once you choose a container. **Moves** and **Settings** have fewer buttons: the kind of order and the hours are chosen from a list.

### Quay cranes with two girders

![The boom of a quay crane seen from the ship, with its two girders and the trolley between them](../../../web/img/wiki/pluma.jpg)

The Kalmar crane, which is the one in the demo, now has two girders with a gap between them, and the trolley runs in it. The wheels of every machine have a light rim and a coloured hub, so that they stand out from the ground.

### The port around the terminal

![The port police beside a roundabout, and behind them the curved bridge that goes to the city](../../../web/img/wiki/puente-curvo.jpg)

A curved bridge goes from the right side of the port to the city, and there is a checkpoint of the port police at each entrance. Across the tracks there is a port area with its warehouses, its silos and its slipway. The base of the tugs and the pilots now has a workshop, a pontoon and moored boats. At the gate, the logo goes beside the name.

### Trucks up to the train

![A truck with its container under the rail crane, in the lanes that go beside the street](../../../web/img/wiki/camion-tren.jpg)

The trucks go by a slip road into the [lanes of the rail cranes](disenar.md#limits), leave or pick up their container and go out at the other end.

### Automatic cranes go over the whole block

![Automatic cranes in the middle of the yard, far from where they hand over the containers](../../../web/img/wiki/asc-fondo.jpg)

In the blocks with two automatic cranes, the stacks go on from one end to the other. The crane that serves the ships or the trucks stays near them, and the other one works in the rest of the block. If neither has vehicles, they take turns to go to the far end. Before, they did not go past the first containers. [Simulation](simulacion.md#incidents) has a new incident, **A yard crane breaks down**: the broken one is taken to its end, and the other one goes up to the far end of the block to do its work.

### Six new gates

![The six gates: great arch, tensile sails, saw-tooth roof, tiled roof, bridge building and made of containers](../../../web/img/wiki/puertas.jpg)

The gate can have a great arch, tensile sails, a saw-tooth roof with solar panels, a tiled one with its clock, a building over the lanes, or be made of containers. You choose it [in its panel](disenar.md#gates-pre-gates-and-route), with a drawing of each one.

### Timeline

![The terminal as it was hours before, with the timeline below](../../../web/img/wiki/linea-temporal-en.jpg)

The bar at the bottom shows the last 24 hours. Drag it back and the terminal [is seen in 3D as it was then](moverse.md#timeline), and you can pause or go faster. Live there are no speeds any more: it goes at the real hour.

### Simulation on the day and at the hour you choose

![The simulation menu, with the questions in order and the test in words below](../../../web/img/wiki/simulacion-menu-en.jpg)

The [simulation menu](simulacion.md#set-up-a-simulation) asks what happens, when, where and for how long, and writes the test as a sentence. You can stop one quay crane, several or all of them, and see in 3D how long a late vessel takes to arrive.

### Blocks and streets at an angle

![A quay at an angle with its streets and its blocks in line with it](../../../web/img/wiki/bloques-angulo.jpg)

In [Design](disenar.md#measurements-of-a-block), blocks and streets lean up to 45 degrees each way to follow a quay that is not straight. One side of the yard can also go [further back than the gate](disenar.md#depth-and-yard), and the tracks go from wherever you say to wherever you say. **Plans** has an example, the Baltic terminal.

### AGVs up to the end of the block

AGVs now drive forwards into the [transfer area](disenar.md#measurements-of-a-block) of the automatic blocks, wait under the crane and come out in reverse. Only shuttles could do it before.

### Container card

![The card of a container, with its origin, its destination and the machine that carries it](../../../web/img/wiki/ficha-en.jpg)

The [card](moverse.md#container-card) says where the container comes from, where it goes and which machine has it now. The rest is under **More values**.

## 27 December 2026

### Incident simulation

![A train has gone through the buffers and the fire brigade has closed off the area, with the timeline of the incident below](../../../web/img/wiki/simulacion-en.jpg)

The [demo](https://demo.openterminal.eu/) simulates [seven made-up incidents](simulacion.md): an STS crane that breaks down, a container that falls under an STS crane, a stack knocked over by a yard crane, a train that does not stop, empties blown over by the wind, containers that fall overboard and a shuttle carrier that hits a truck. The timeline runs forwards and backwards, from what caused it until the terminal is back at work, and shows how many moves per hour are lost.

### Demo terminal

![The demo terminal from the air, with the offices by the sea and the yard behind them](../../../web/img/wiki/terminal-demo.jpg)

The [demo](https://demo.openterminal.eu/) opens with a new terminal: the offices stand among gardens by the sea, the services are spread around the yard and the yard cranes are white, to tell them from those of the quay.

### Terminal buildings

![The control tower and the offices, among gardens and trees](../../../web/img/wiki/edificios.jpg)

[Design](disenar.md#building-formats) has 31 building formats, among them offices, a canteen, a clinic, a training centre, a fire station, a cold store and an inspection post. Those of offices and staff have their own street from the port road and keep away from where the cranes work.

### TOS warnings

![The TOS list with its warnings and the camera on the block of one of them](../../../web/img/wiki/avisos-tos-en.jpg)

If an order brings a block that is not on the plan, a position that does not fit in it or no destination, the TOS list [says so](tos.md#warnings) and the camera goes to its block. It also warns of containers in two places at once, of reefers without a plug and of cranes, quays and vessels that are not on the plan.

### Truck route

![A gate chosen on the plan, with the two pre-gates that its trucks go through and their route drawn](../../../web/img/wiki/recorrido-en.jpg)

[Pre-gates](disenar.md#gates-pre-gates-and-route) go where they are in your port, up to 12. For each gate you choose which ones the trucks go through, in what order and by which gate they leave, and the plan draws their route to the block.

### Streets

![A new street from crossing to crossing, before it is laid, on the raised plan](../../../web/img/wiki/calles-en.jpg)

In [Design](disenar.md#streets) a street is laid with one click and goes from crossing to crossing. If you drag it, it can turn a corner, and it can also be one-way. When a block or a vessel is left without access, a button lays the street that it lacks. When you move a street, the ones that end on it follow.

### Block panel

![The panel of a block, with its drawing, its crane and its containers](../../../web/img/wiki/panel-bloque-en.jpg)

The [panel of a block](disenar.md#measurements-of-a-block) draws it with its crane and its containers, and you choose its rows and tiers by clicking on the drawing. The handling, the contents, the transfer areas and the maker of the crane have buttons that show each option.

### Camera smoothness

While the camera moves, the picture runs at 60 frames per second on computers that can, twice as many as before.

## 26 December 2026

### Container ship models

![Vessels of several models at the quay, with a tall wind deflector on the bow of the first one](../../../web/img/wiki/modelos-barco.jpg)

In [Design](disenar.md#vessel-models) you choose the model of each vessel from 36 real ones, from a feeder of 860 TEU to those of 24,000. Each one has its length, its beam and its tiers of load, with the deckhouse, the funnels, the bow and the cranes on board of the real ship.

### Carrier logos

![Three vessels in a row, with the name of their carrier on the hull and its logo on the funnel](../../../web/img/wiki/logos-navieras.jpg)

The hulls and funnels of Maersk, MSC, Hapag-Lloyd, ONE, Evergreen, CMA CGM, COSCO and OOCL carry the name, the emblem and the colours of their line.

### Quays at any angle

![A terminal with its quays in a V and ships berthed on both sides](../../../web/img/wiki/muelles-angulo.jpg)

In [Design](disenar.md#stretches) each stretch of quay has its own angle in degrees and can turn back, with ships on both sides. The terminal can be 7,000 m wide and 5,000 m deep, and the quays at the sides can go on to the fence.

### Several gates

![A terminal with two gates, each one with its avenue and its bridge](../../../web/img/wiki/dos-puertas.jpg)

The terminal can have up to four gates, each one with its lanes, its type and its access road. Road trucks come in through the one nearest to their block.

### Pre-gate

![A pre-gate with its arch, its kiosks and the truck park](../../../web/img/wiki/pregate.jpg)

Each gate can have a [first control](disenar.md#gates-pre-gates-and-route) outside the fence, with an arch that reads the plate and the container, kiosks for the drivers and a truck park for those that arrive ahead of their time.

### Real terminals that you can draw

![A large terminal in Design, with several quays at an angle](../../../web/img/wiki/plano-grande-en.jpg)

In [Design](disenar.md) you can draw these 89 terminals in 39 countries with the real shape and measures of their quays. The gallery of plans only has invented terminals.

| Country | Terminals |
| --- | --- |
| Australia | DP World, Hutchison and Patrick (Sydney), East Swanson and West Swanson (Melbourne) |
| Belgium | ACT, Antwerp Gateway, Europa, MPET and Noordzee (Antwerp), CSP (Zeebrugge) |
| Brazil | BTP (Santos), Navegantes, Suape |
| Canada | Cast (Montreal), Deltaport (Vancouver), Fairview (Prince Rupert) |
| China | Beilun (Ningbo), Nansha (Guangzhou), Shekou and Yantian (Shenzhen), Xiamen, Yangshan (Shanghai), Zhoukou |
| Colombia | Contecar (Cartagena) |
| Cuba | Mariel |
| Djibouti | Doraleh |
| Egypt | SCCT (Port Said) |
| Estonia | Muuga (Tallinn) |
| France | Le Verdon (Bordeaux), Terminal de l'Europe (Le Havre) |
| Germany | Altenwerder, Burchardkai and Eurogate (Hamburg), Bremerhaven, Eurogate (Wilhelmshaven) |
| Greece | Piraeus |
| India | Visakhapatnam |
| Indonesia | JICT (Jakarta) |
| Italy | Cagliari, Darsena Toscana (Livorno), PSA Pra' (Genoa) |
| Japan | Oi (Tokyo), Port Island (Kobe) |
| Kenya | Mombasa |
| Malta | Malta Freeport |
| Morocco | Tanger Med TC1, TC2, TC3 and TC4 |
| Netherlands | APM Maasvlakte II, Delta II, ECT Delta, ECT Delta North, Euromax and RWG (Rotterdam), Holland Cargo (Amsterdam) |
| New Zealand | Tauranga |
| Pakistan | SAPT (Karachi) |
| Panama | CCT (Colón) |
| Peru | Muelle Sur (Callao) |
| Philippines | MICT (Manila) |
| Poland | Baltic Hub (Gdansk) |
| Portugal | Terminal XXI (Sines) |
| Romania | Constanța |
| Singapore | Brani, Keppel, Pasir Panjang |
| South Africa | Ngqura |
| South Korea | Busan |
| Spain | APM Terminals and BEST (Barcelona), APM Terminals and TTI (Algeciras) |
| Sri Lanka | Jaya (Colombo) |
| Taiwan | CCT (Taichung), Terminal 5 and Terminal 7 (Kaohsiung) |
| Togo | LCT (Lomé) |
| United Arab Emirates | Jebel Ali T1 (Dubai) |
| United Kingdom | Felixstowe, Southampton |
| United States | APM Terminals (Mobile), Leatherman and Wando Welch (Charleston), Sand Island (Honolulu), Tampa, Terminal 5 and Terminal 18 (Seattle) |

Checked with the outlines of © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

## 25 December 2026

### Stowage plan at sea

![A ship at sea with its side open and every container in the colour of its carrier](../../../web/img/carga-en.jpg)

[See the load](atraques.md#stowage-plan) shows the ship under way, with the load that it brings or the one that it takes away. When you play the call it goes to its quay, where the STS work.

### Containers of 20, 40 and 45 ft

![The spreader takes two containers of 20 ft at once from the hold of a ship](../../../web/img/wiki/tallas.jpg)

Blocks and ships [carry them mixed](terminal.md#containers-of-20-40-and-45-ft), and the spreader opens to the size of each one. Those of 20 ft go two at a time or one by one, also on road trucks, which sometimes bring a short trailer.

### Rail operators

![Engines of several operators, each at the end of its track](../../../web/img/wiki/locomotoras.jpg)

Eleven engines in the colours of Renfe Mercancías, Alsa, Captrain, Medway, Continental Rail, Logitren and Transfesa.

### 3D editor

![The catalogue of Design, with the thumbnail of each block over the plan in relief](../../../web/img/wiki/catalogo-en.jpg)

In [Design](disenar.md) the plan turns and tilts, and blocks and buildings come from a catalogue with thumbnails. You see the distances as you move them, you can change several at once and there are ten plans to start from.

### Truck exchange area

![A shuttle leaves a container on a road truck in the exchange](../../../web/img/wiki/intercambio.jpg)

Trucks back into their bay and the shuttle puts the container on them.

### Keyboard camera

**Q** and **E** turn it to the sides and **R** and **F** raise and lower it without leaving the spot. With the mouse it turns more slowly, and the first time a guide shows [all the controls](moverse.md).

### Performance on phones

Sharpness goes down by itself when the phone is struggling, and the page always fits the width.

### Shore and tunnels

There are rocks all along the water's edge, a road to the tugs and rail tunnels with their hill and their portal.

## 24 December 2026

### Terminals with several quays

![The terminal with several quays from the air](../../../web/img/wiki/terminal.jpg)

There are two new plans: one with four quays, which is the one that the demo opens, and an automated one with 2,350 m of quay.

### Shuttles and AGV

![A shuttle with a container between its legs, on the quay road](../../../web/img/wiki/shuttle.jpg)

Shuttles or AGV can go between the quay and the yard instead of trucks, and automatic blocks have transfer areas at their ends.

### Reefers and dangerous goods

![A reefer block, with its rows of plugs and a light for each container](../../../web/img/wiki/reefers.jpg)

Reefers have their plugs, with a light that tells whether there is power, and dangerous goods carry the diamond of their IMO class. Settings can mark [the boundaries of each block](moverse.md#camera-light-and-labels) on the ground.

### Crane manufacturers

![Quay cranes over a container ship](../../../web/img/wiki/sts.jpg)

You can choose models of Konecranes, ZPMC, Kalmar, Liebherr and Künz, and the colour of the quay and yard cranes.

### GPS signal of the machines

![The machines with their signal ring, their heading and their trail](../../../web/img/wiki/gps.jpg)

You see the position, the heading and the signal quality of each machine, and a list with its speed and its load. The installed application can also receive the positions of real machines.

### Kinds of gate

![The terminal gate with its lanes](../../../web/img/wiki/puerta.jpg)

The gate can have booths, an automatic portal, a great canopy or an exchange with shuttles, with up to six lanes each way, and buildings come in ten formats.

### Rail terminal of ten tracks

![A rail gantry crane, with the wagons under it](../../../web/img/wiki/rmg.jpg)

The [rail terminal](tren.md) reaches ten tracks with trains of 700 m, points, signals and overhead line.

### City, mountains and harbour

The surroundings are new, with a city, a cable-stayed bridge, mountains and a harbour for the tugs and the pilots.

### Start-up time

The terminal takes a third less time to get ready.

## 23 December 2026

### 3D stowage plan

![A ship with its side open halfway through its call](../../../web/img/carga-muelle-en.jpg)

[See the load](atraques.md#stowage-plan) shows the ship at its quay with its side open, with what it discharges, what it loads and the bay of each STS.

### Delay and breakdown simulation

![The berth plan with each quay and its calls](../../../web/img/berthing-en.jpg)

In [Berthing](atraques.md#delays-and-breakdowns-in-the-plan) you can delay a ship or stop an STS and see which ships it affects and which decisions reduce it.

### L and U shaped quays and piers

![Two docks drawn in the editor](../../../web/img/muelle-forma-editor-en.jpg)

The quay is drawn [in stretches](disenar.md#shape-of-the-quay) and ships enter the docks with their tugs.

### Moves with icons

![The orders in progress, with the icon of their type and their route](../../../web/img/en-curso-en.jpg)

Each type of move has its icon and its colour.

### Redundant servers

With the [redundant architecture](instalar.md#redundant-architecture), the second server carries on by itself when the first one fails.

## 22 December 2026

### TOS database connection

An assistant [connects it](tos.md) from the browser in six steps, with a user that can only read.

### Terminal editor

The first plan editor, with streets, blocks, buildings, ships and tracks in metres.

### Berthing

[Berthing](atraques.md) shows the ships of the coming days, with their times, their bollards and their cranes.

### Real ships by AIS

The installed application shows the ships in [their real position](barcos.md).

### Spanish and English

The application, the website and this guide are in both languages.

### EDIFACT messages

COPRAR, COARRI, CODECO and BAPLIE [messages](ficheros.md) can be opened.
