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

## Quay, depth and gate

With nothing selected, the panel on the right has the length of the quay, the depth of the terminal, the side quay, the width of new streets and the type of truck. **Fill the yard** lays out equal streets and blocks from two numbers.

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

- **In red**, what stops you from applying the plan: pieces that overlap or lie outside.
- **In yellow**, what leaves something idle: a block without a street at both ends, or a crane without streets on each side.

Click a warning to go to the piece.

## Limits

| Measurement | From | To |
| --- | --- | --- |
| Quay | 200 m | 1,600 m |
| Depth | 150 m | 1,200 m |
| Street width | 12 m | 20 m |
| Block length | 70 m | 420 m |
| Rows in a block | 5 | 10 |
| Tiers in a block | 1 | 6 |
| Ship length | 120 m | 400 m |
| Ships | 1 | 8 |

- Streets are straight, along the quay or perpendicular to it.
- The gate is on the land side, 85 m or more from the last street.
- The second quay can only go on the right. A U-shaped terminal is not done.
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
