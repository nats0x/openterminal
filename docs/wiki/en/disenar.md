# Designing the terminal

In **Design** you draw your terminal on a plan to scale. Click **Apply in 3D** and it appears with its cranes, trucks and ships at work.

![The plan with the tools on the left and the areas on the right](../../../web/img/editor-en.jpg)

## The tools

| Tool | How to use it |
| --- | --- |
| **Move** | Click a piece to see its measurements. Drag it to move it, or drag its white squares to resize it |
| **Street** | Drag from one end to the other |
| **Block** | Drag the area. If it is taller than it is wide, it stands perpendicular to the quay |
| **Area** | Choose apron, empties, building or parking and drag the area |
| **Vessel** | Click on the quay where it berths |
| **Tracks** | Click where the first track goes, to one side of the gate |

You see the metres and the m² as you draw. Pieces snap to the streets and to their neighbours.

The wheel zooms in. To pan, drag an empty spot. On a touch screen, use two fingers.

## The shape of the quay

With nothing selected, the panel on the right has six quays to start with. Click one and the whole terminal changes: land, streets, blocks, cranes and ships. If you do not like it, **Undo** brings back the one you had.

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

### Changing a stretch

The quay is a row of straight stretches that turn at right angles. Click one at the water's edge, or in the list on the right, and you can:

- Make it longer or shorter, with its white squares or by typing the metres.
- Turn it: along the front, inland or out to sea.
- Add another stretch before or after it, or remove it.
- Open a dock in the middle, if it is 330 m or longer.
- Name it. If you leave it empty it is Quay 1, Quay 2 and so on, from left to right.
- Decide whether vessels berth there. Without a berth only the wall is left.

The yard follows the quay when you change a stretch. If a street or a block is in the way, all the streets and blocks are laid again and a notice tells you.

Each quay numbers its bollards from B01. To take a ship from one quay to another, click it and choose **Quay**.

### How ships come in

The ship arrives further out, stops in front of its quay and two tugs turn it in open water. Then it moves along the dock and comes alongside. At the left wall it enters by the bow and at the right one by the stern. It leaves the same way.

![A ship enters the dock with two tugs](../../../web/img/muelle-forma-entrada.jpg)

That is why a dock has to be wide. With two ships of 240 m, one at each wall, it takes about 127 m. If it is short of that, the warning says how many metres are missing.

## Depth, streets and gate

The same panel has the depth of the terminal, the width of new streets and the type of truck. **Fill the yard** lays out equal streets and blocks.

You drag the gate like any other piece. It has one to four lanes each way.

## Manual, semi-automatic and automatic yard

Each block has its own operation, so a terminal can mix all three:

- **Manual**: RTG with an operator in the cab.
- **Semi-automatic**: RTG without a cab, driven from the control room.
- **Automatic**: rail-mounted crane, with a fence around the block.

In all three the truck loads beside the stack. Handover at the end of the block, common in some automated terminals, is not done.

## Areas

The table on the right adds up the m² of streets, blocks, areas and tracks, and the TEU that fit. TEU are slots: two per 40 ft container, by rows and tiers.

## Warnings

- **In red**, what stops you from applying the plan: pieces that overlap, lie outside or stand over the water, a ship that does not fit at its quay, a narrow dock or two cranes that touch at a corner.
- **In yellow**, what leaves something idle: a block without a street at both ends, or a crane without streets on each side.

Click a warning to go to the piece.

## Limits

| Measurement | From | To |
| --- | --- | --- |
| Width of the terminal | 200 m | 1,600 m |
| Length of a stretch of quay | 40 m | 1,600 m |
| Stretches of quay | 1 | 15 |
| Width of a pier | 80 m | |
| Depth | 150 m | 1,200 m |
| Street width | 12 m | 20 m |
| Block length | 70 m | 420 m |
| Rows in a block | 5 | 10 |
| Tiers in a block | 1 | 6 |
| Ship length | 120 m | 400 m |
| Ships | 1 | 8 |

- Streets are straight, along the quay or perpendicular to it.
- The gate is on the land side, 85 m or more from the last street.
- Quays always turn at right angles. There are no diagonal or curved stretches.
- The quay goes from one side of the terminal to the other without turning back, so there cannot be a dock inside another one.
- On a quay with many cranes one of them may stand idle, if its trucks find no slot among the others.
- Tracks do not cross streets.

## Saving the plan

The plan stays in your browser. **Save file** creates a file to take it to another computer and **Open** brings it back. Plans from earlier versions open too.

Give each block the name your TOS uses. That is how the [TOS orders](tos.md) find their place.

## Keyboard

| Key | What it does |
| --- | --- |
| Arrows | Move one metre. With Shift, ten |
| Delete | Removes the piece |
| Ctrl Z, Ctrl Y | Undo and redo |
| Ctrl D | Duplicates a block or an area |
| Escape | Drops the tool or the piece |
