# Moves and history

**Moves** has three tabs: the work in progress, the history and what each quay crane does.

## In progress

This is the list of orders being carried out. The icon and its colour tell the kind: discharge in orange, load in blue, receival at the gate in ochre and delivery to a road truck in purple. The carrier is under the container, and the bar shows how much of the move is done.

![The orders in progress, with the icon of their kind, their route and the bar of what is done](../../../web/img/en-curso-en.jpg)

The list at the top says how many there are of each kind and can leave only one. Click a row and the camera goes to that container or crane.

In the installed application, the **TOS** tab shows the orders that come from your system. Click one to mark its destination or its origin on the layout. If any of them does not fit the plan, there is a [warning](tos.md#warnings) over the list.

In the demo, **Sample TOS**, under the table, brings some invented orders, with a few wrong on purpose to see the warnings.

## History

The list at the top has **Last hour**, **8 hours**, **24 hours**, **7 days** and **30 days**, and with **Choose hours** you set the start and the end, within the last 30 days. With the TOS connected it goes back a week, in periods of up to 24 hours.

![The log, with its search box and the table of moves](../../../web/img/historico-en.jpg)

- Search by container, crane, block or ship.
- Filter by discharge, load, yard, gate, rail or ship.
- The CSV file has all the results. The screen shows the latest 300.

## Cranes

It shows the last 8 or 24 hours of each STS, with the share of the time that it has worked while it had a vessel. The chart marks when it has waited and why:

| Colour | What happens |
| --- | --- |
| Grey | It works |
| Orange | It waits for an AGV that has not come under the crane |
| Dark | It is stopped with the next AGV already under it |

Click a mark of the chart, or one of the **Longest waits**, and the terminal goes back to that minute with the camera on the crane.

These are the cranes of the simulation, also with a TOS connected. With real vessels by AIS the tab is not there.

## 3D replay

Click a row and the terminal goes back to that moment in 3D. Use the bar at the bottom to move through the period. **Back to live**, or the cross in the demo, returns to the current time.

## Source of the data

In the demo the moves are worked out from the simulation. The same period with the same layout always gives the same result.

The installed application also stores every change to an order from your TOS and shows it in the same table. Replaying a period in 3D still shows the simulated movement.
