# Incident simulation

In the [demo](https://demo.openterminal.eu/), **Simulation** opens seven made-up incidents. You watch them in the terminal itself, forwards and backwards, from what causes them until work resumes. The installed application does not have it, so that nobody takes them for what your TOS sends.

![A train has gone through the buffers and the fire brigade has closed off the area, with the timeline of the incident below](../../../web/img/wiki/simulacion-en.jpg)

## Incidents

| Incident | What happens |
| --- | --- |
| **STS crane breakdown** | A quay crane breaks down with a container on its hook, and its trucks wait until maintenance repairs it |
| **Accident under an STS crane** | A container comes loose and falls in the lane of the crane. The area is closed off, the fire brigade and an ambulance come, and a reach stacker takes it away |
| **Accident at a yard crane** | The load hits a stack and knocks a container down. Nobody enters the block until the power is cut off |
| **Runaway train** | A train goes through the buffers and derails. Its track is closed and the others keep working |
| **Containers blown over** | The wind goes over the limit, the cranes stop and raise their booms, and a gust throws down the empties at the top |
| **Containers overboard** | Several containers fall from a vessel. The water is marked with buoys, an oil boom is closed and a floating crane recovers them |
| **Shuttle runs into a truck** | A shuttle hits the trailer of a truck in the exchange at the gate, which stops until both have left and maintenance has checked the shuttle |

The list next to the title changes the crane, the block or the track where it happens. If you have opened a plan of your own and it lacks something for an incident, its picture says what.

## Timeline

| What you want to do | With mouse or finger | With the keyboard |
| --- | --- | --- |
| Go to a moment | Drag the line | Arrows, 5 seconds at a time |
| Go to the start or the end | Drag the line to its edge | `Home` and `End` |
| Jump to the previous or next milestone | Press the milestone or the buttons at both ends | `Page Up` and `Page Down` |
| Play forwards or backwards | The buttons in the middle | `L` and `J`. Press again to go faster |
| Stop and go on | The pause button | `Space` |
| Choose another incident | The arrow next to the title | `Esc` |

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
