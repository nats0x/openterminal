# Glossary

Container terminal terms, as used in OpenTerminal.

## Cranes and equipment

### STS

Ship to shore crane. The quay crane that loads and discharges the ship. It moves along the quay on rails.

![STS cranes on a container ship alongside](../../../web/img/wiki/sts.jpg)

### RTG

Rubber tyred gantry. A yard crane on tyres. It straddles a block and can move to another one.

![An RTG astride its block](../../../web/img/wiki/rtg.jpg)

### RMG

Rail mounted gantry. A gantry crane on rails, for the yard or for trains.

![An RMG over the railway tracks](../../../web/img/wiki/rmg.jpg)

### ASC

Automatic stacking crane. A yard RMG that works without an operator on board.

### Spreader

The frame that the crane lowers to pick up a container by its four corners.

### Twistlock

Rotating piece that holds the container by its corner, on the spreader, on the truck or on board.

### Trolley

The part of the crane that runs along the beam and carries the spreader.

### Boom

Part of the beam of an STS that is over the water. It is raised for the ship to come in and leave.

### Bogie

Set of steel wheels under each leg of an STS or an RMG. It runs on rails, like a train.

![The leg of an STS, with its bogies on the rail of the quay](../../../web/img/wiki/boje.jpg)

### Terminal truck

A tractor unit that carries containers between quay and yard without leaving the terminal.

### Road truck

An outside truck that comes through the gate to deliver or collect a container.

![Road trucks in the exit lanes of the gate](../../../web/img/wiki/camion.jpg)

### Shuttle

Shuttle carrier. A machine on tyres that carries the container between its legs and works between the quay and the yard. It takes it from the ground and leaves it on the ground.

![A shuttle with a container](../../../web/img/wiki/shuttle.jpg)

### AGV

Automated guided vehicle. It has no driver and carries the container on top between the quay and the yard.

### Duo trailer

A tractor unit with two semi-trailers joined by a dolly. It carries two 40-foot containers.

## Yard

### Block

A group of stacked containers served by a yard crane. Its name must match the one in the TOS.

![A block with its rows and tiers](../../../web/img/wiki/bloque.jpg)

### Bay

A cross-section of a block or a ship. On a ship, odd bays are for 20-foot containers and even bays for 40-foot ones.

### Row

The position across a bay.

### Tier

The level in the stack, counted from the ground. On a ship, deck tiers start at 80 or 82.

### Transfer area

The end of an automatic block where shuttles, AGVs or trucks leave and collect the containers.

### Apron

In OpenTerminal, an area of the yard without a block crane.

### Rehandle

Moving a container that is in the way to reach another one below it.

### Dwell time

Days that a container spends in the yard.

### Reefer

A refrigerated container. It needs a power point in the yard and on board.

![A reefer block with its plugs](../../../web/img/wiki/reefers.jpg)

### Dangerous goods

Cargo that can burn, explode, corrode or poison. The IMDG Code sorts it into nine classes, and the container carries the diamond of its class on all four sides.

### Gate

The control point where road trucks enter and leave.

![The gate with its entry and exit lanes](../../../web/img/wiki/puerta.jpg)

### Pre-gate

The first control for road trucks, before they reach the gate. The driver checks in there and, when ahead of time, waits in a truck park.

![A pre-gate with its arch, its kiosks and the truck park](../../../web/img/wiki/pregate.jpg)

### Exchange

An area beside the gate where the shuttles load and unload the road trucks, which then do not enter the yard.

![The exchange, with the trucks in their numbered bays](../../../web/img/wiki/intercambio.jpg)

## Quay and ships

### Bollard

The post on the quay where mooring lines are made fast. Bollards are numbered and say which stretch a ship takes up, for example B02 – B16.

![Bollards on the edge of the quay](../../../web/img/wiki/bolardo.jpg)

### Basin

Stretch of water between quays where ships berth and manoeuvre.

### Pilot

A mariner who knows the port and goes on board to guide the ship in and out.

### Tug

A small and very powerful boat that pushes or pulls a ship to berth and unberth it.

### Length overall

Length of the ship in metres. Also LOA.

### Beam

Width of the ship in metres.

### Draught

Depth of the part of the ship under water, in metres.

### Call

A visit of a ship to the terminal, from arrival to departure.

### Berth window

Hours reserved at the quay for the call of a ship.

### Voyage

The number that the shipping line gives to each trip. It ends with the heading: N, S, E or W.

### ETA

Estimated time of arrival at the port.

### ETB

Estimated time of berthing.

### ETD

Estimated time of departure.

### Berthing

Bringing a ship alongside. In OpenTerminal it is the name of the [berth plan](atraques.md).

### Stowage

How the containers are arranged on board.

### Cell

The place of a container on the ship: bay, row and tier.

### Lashing

Securing the containers on deck with rods and turnbuckles. OpenTerminal does not calculate it.

### IMO number

A seven-digit number that identifies the ship for its whole life.

### MMSI

The nine-digit number of the ship's radio. It changes if the ship changes flag.

### AIS

Automatic identification system. The radio signal with which a ship broadcasts its position, course and speed.

## Containers

### TEU

Twenty-foot equivalent unit. A measure of capacity: a 20-foot container is 1 TEU and a 40-foot one is 2.

### High cube

Container 9 feet 6 inches high, one foot more than the standard one.

### Container number

Four letters and seven digits, such as MSCU1234566. The last digit is a check digit.

### VGM

Verified gross mass of the container. The SOLAS convention requires it before loading. OpenTerminal does not read it.

### Move

Each time a crane picks up and sets down a container. The rate of an STS is measured in moves per hour.

### Transhipment

Container that arrives on one ship and leaves on another without going out of the terminal.

## Systems and messages

### TOS

Terminal operating system. The program that the terminal uses to plan and give orders. Navis N4, OPUS Terminal and CATOS are three of them.

### Work order

Request to move a container from one place to another with a machine. Navis N4 calls it a *work instruction*, and other systems a *job order*.

### EDIFACT

United Nations standard for messages between shipping lines, terminals and ports.

### SMDG

The user group that maintains the guides for container messages.

### COPRAR

A load or discharge order received by the terminal.

### COARRI

A report that a container has been loaded or discharged.

### CODECO

A report that a container has come in or gone out through the gate.

### BAPLIE

The bay plan of the ship, with the cell of each container.
