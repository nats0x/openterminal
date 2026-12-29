# Incident simulation

**Simulation** tries what would happen in the terminal if something goes wrong, on the day and at the hour that you choose. You watch it in 3D, forwards and backwards, from what causes it until work resumes. It is a test: it changes nothing in your terminal and sends nothing to your TOS.

![A wagon has come off the track next to the buffers and the area is taped off, with the timeline of the incident below](../../../web/img/wiki/simulacion-en.jpg)

## Set up a simulation

Everything already has an answer, so you can press **Simulate** from the start.

1. **What happens.** Press a card. Only the incidents that can happen in your terminal are there.
2. **When.** It opens with the current date and time. Press the day to choose another one in the calendar, up to a year back or ahead, and drag the orange dot along the line to the hour. The bars are the moves of the quay cranes along that day. **Now** goes back to the current time. When a vessel arrives late you only choose the day, because the hour is that of its call.
3. **Where.** Depending on what happens, you choose the cranes, the vessel, the block, the track or the bay. The cranes are listed by the vessel that they are working at that hour, and you can stop one, several or all of them.
4. **With which container.** When a single crane stops, a container falls on the quay or a shuttle and a truck collide, the list has those that go through there from half an hour before to an hour and a half later, with their time, number, carrier and size. Once you choose one, the hour is its own.
5. **How long they take.** How long help takes to arrive and how long the repair lasts, or how late the vessel is. With **Custom** you write any other time.

At the bottom is what it would cost before you watch it: a line with the time when it happens, its phases and the time when work resumes, the same figures at their worst and the next vessels that would leave late. It changes with everything that you choose.

If it cannot be at that hour, it goes to the next one when it can. The red band on the line of the day goes from when it happens until work resumes. The same goes for accidents: when those who respond do not fit where you ask for it, it happens somewhere else where they do, and it tells you.

| Incident | Which times you choose |
| --- | --- |
| **Cranes stop**, **A yard crane breaks down** | When maintenance arrives and how long the repair lasts |
| **A vessel arrives late** | The delay, from half an hour to a day |
| **A container falls on the quay** | When the fire brigade arrives and how long it takes to check the crane |
| **A container falls in the yard**, **A shuttle and a truck collide** | When maintenance arrives and how long it takes to check the machine |
| **A train does not brake** | When the fire brigade arrives |
| **The wind blows containers down** | How long the strong wind lasts |
| **Containers fall into the sea** | When the floating crane arrives |

If you open **Simulation** while you watch a past moment on the [timeline](moverse.md#timeline), it starts at that hour.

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

In the first two, when the vessel leaves late, the button **See it in the berth plan** opens the [berth plan](atraques.md#delays-and-breakdowns-in-the-plan) with that delay already in it. With the calls or the real vessels of your terminal they go straight to the plan, because in 3D there is nobody to stop.

## Timeline

| What you want to do | With mouse or finger | With the keyboard |
| --- | --- | --- |
| Go to a moment | Drag the line | Arrows, 5 seconds at a time |
| Go to the start or the end | Drag the line to its edge | `Home` and `End` |
| Jump to the previous or next milestone | The buttons beside the pause | `Page Up` and `Page Down` |
| Play forwards or backwards | The round button, only forwards | `L` and `J`. Press again to go faster |
| Go faster | The speed buttons: up to 12× and, if it lasts hours, up to 240× | `L` again |
| Stop and go on | The round button | `Space` |
| Try something else | The arrow, next to the title | `Esc` |

Over the figures are the cameras of each incident and the button that changes from day to night. You can also move the camera by hand, as in the [rest of the terminal](moverse.md).

## Figures

They come from counting what each crane and each vehicle does at that moment, with the incident and without it.

| Figure | What it counts |
| --- | --- |
| **Cranes stopped** | Those that wait because of the incident |
| **Vehicles queuing** | The trucks and shuttles that cannot go on |
| **Moves not made** | Those that would be done by then and are still pending |
| **Minutes of delay** | How much later the vessel or the train will leave. The six minutes that a vessel has to spare are taken off. When its cranes share the work, next to it is how late it would be **without sharing** |

The last figure is the moves per hour at that moment, next to those that there would be without the incident.

## Sharing the work among cranes

When quay cranes stop, the others of the same vessel can take part of what they had left, and the vessel leaves sooner than if each one went on only with its own work. The simulation looks for the way of sharing it that lets the vessel leave soonest and tells you the first change: at what time, which crane takes moves, how many and from which one.

- The cranes run on the same rails and cannot pass each other. Between two that work there are at least three bays, about 38 metres.
- The broken one stays where it is. Until it is repaired nobody goes past it or works in the bays that it covers.
- Each time that a crane goes to the bays of another one, or comes back to its own, it loses three minutes.
- None of them goes faster. The moves not made are the same with sharing or without it, and what changes is who makes them.
- One that ends its shift before the vessel leaves finishes its own work and takes no more. If it is the one that stops, it ends later, and the vessel is only late if it comes to end after the others.
- With a single crane, or when all of them stop at once, there is nothing to share and the vessel is as late as the stop lasts.

The same goes for quay cranes that stop because of another incident: a container that falls, a broken yard crane or the wind.

**You do not see the sharing in 3D.** Each crane stays at its bay, because the route of its trucks goes through it. The changes are worked out for after what you watch, unless waiting that long makes the vessel later.

The calculation compares many ways of sharing the work and keeps the best one that it finds. In small cases it is nearly always the best possible, and for vessels with many cranes there may be a slightly better one. It does not count on idle cranes or those of other vessels, nor does it check whether the yard can keep up.

## What is made up

The incidents, their causes and their times are made up. The steps are the usual ones in a terminal, with the means nearby and everything right first time: in real life, lifting an engine or inspecting a crane can take hours or days. It is not an emergency plan.

What falls, tips over, floats or derails comes from a calculation with published weights, frictions and forces: the wind only throws down the containers that it can move, and only the part of the train that goes past the end of the track leaves the rails. The bounce, the cargo of each container and the speed at which the train arrives are assumptions.

Also made up are the bays where the work of each crane is, which is spread by the containers on deck, the distance between cranes and the three minutes of each change. The sharing is no use for operating a real terminal. With the real vessels of your terminal there is no sharing, because what each crane has left is not known.
