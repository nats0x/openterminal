# Incident simulation

**Simulation** tries what would happen in the terminal if something goes wrong, on the day and at the hour that you choose. You watch it in 3D, forwards and backwards, from what causes it until work resumes. It is a test: it changes nothing in your terminal and sends nothing to your TOS.

![A train has gone through the buffers and the fire brigade has closed off the area, with the timeline of the incident below](../../../web/img/wiki/simulacion-en.jpg)

## Set up a simulation

The menu asks its questions in order and already has an answer for each one, so you can press **See what happens** from the start.

1. **What happens?** Press a picture.
2. **When?** Choose the day, from yesterday to six days ahead, and move the bar to the hour. **Now** goes back to the current time.
3. **Where?** Depending on what happens, you choose the cranes, the vessel or the place. The cranes are listed under the vessel that they are working at that hour, and you can stop one, several or all of them.
4. **For how long?** How long the stop lasts, from 15 minutes to 2 hours, or how late the vessel is, from 1 to 12 hours.

At the bottom is the test in one sentence. If it cannot be at that hour, it goes to the next one when it can and tells you. The same goes for accidents: when those who respond do not fit where you ask for it, it happens somewhere else where they do.

If you open **Simulation** while you watch a past moment on the [timeline](moverse.md#timeline), the menu starts at that hour.

## Incidents

| Incident | What happens |
| --- | --- |
| **Cranes stop** | The quay cranes that you choose break down with a container on the hook, and their trucks wait until maintenance repairs them. Each one stops when it gets to that point of its work, five minutes after the first one at most. When the trucks that wait block the way of others, those and their cranes stop too |
| **A vessel arrives late** | Its berth stays empty, with the cranes waiting, until it comes. The vessels that go after it on that place wait too |
| **A yard crane breaks down** | In a block with two automatic cranes, one of them stops halfway. Both run on the same rails and cannot pass each other, so it is taken slowly to its end. Until maintenance repairs it, the other one goes over the whole block and sorts its containers too. The shuttles or AGVs of the broken one wait |
| **A container falls on the quay** | A container comes loose and falls in the lane of the crane. The area is closed off, the fire brigade and an ambulance come, and a reach stacker takes it away |
| **A container falls in the yard** | The load hits a stack and knocks a container down. Nobody enters the block until the power is cut off |
| **A shuttle and a truck collide** | A shuttle hits the trailer of a truck in the exchange at the gate, which stops until both have left and maintenance has checked the shuttle |
| **A train does not brake** | A train goes through the buffers and derails. Its track is closed and the others keep working |
| **The wind blows containers down** | The wind goes over the limit, the cranes stop and raise their booms, and a gust throws down the empties at the top |
| **Containers fall into the sea** | Several containers fall from a vessel. The water is marked with buoys, an oil boom is closed and a floating crane recovers them |

If your terminal lacks something for an incident, its picture says what.

In the first two, **Plan** opens the [berth plan](atraques.md#delays-and-breakdowns-in-the-plan) with that delay already in it. With the calls or the real vessels of your terminal they go straight to the plan, because in 3D there is nobody to stop.

## Timeline

| What you want to do | With mouse or finger | With the keyboard |
| --- | --- | --- |
| Go to a moment | Drag the line | Arrows, 5 seconds at a time |
| Go to the start or the end | Drag the line to its edge | `Home` and `End` |
| Jump to the previous or next milestone | Press the milestone or the buttons at both ends | `Page Up` and `Page Down` |
| Play forwards or backwards | The buttons in the middle | `L` and `J`. Press again to go faster |
| Go faster | The speed buttons: up to 12× and, if it lasts hours, up to 240× | `L` again |
| Stop and go on | The pause button | `Space` |
| Try something else | **Change**, next to the title | `Esc` |

At the top right are the cameras of each incident and the button that changes from day to night. You can also move the camera by hand, as in the [rest of the terminal](moverse.md).

## Figures

They come from counting what each crane and each vehicle does at that moment, with the incident and without it.

| Figure | What it counts |
| --- | --- |
| **Cranes stopped** | Those that wait because of the incident |
| **Vehicles queuing** | The trucks and shuttles that cannot go on |
| **Moves not made** | Those that would be done by then and are still pending |
| **Minutes of delay** | How much later the vessel or the train will leave. The six minutes that a vessel has to spare are taken off |

The chart compares the moves per hour with those that there would be without the incident. What lies between both lines is the work lost.

## What is made up

The incidents, their causes and their times are made up. The steps are the usual ones in a terminal, with the means nearby and everything right first time: in real life, lifting an engine or inspecting a crane can take hours or days. It is not an emergency plan.
