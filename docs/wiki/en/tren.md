# Rail

Click the train or its gantry crane to open the rail terminal. The layout needs at least one track.

![A train leaves the terminal with its engine in front, and others wait on their tracks](../../../web/video/tren.jpg)

![A rail gantry crane, with the wagons under it and the containers beside them](../../../web/img/wiki/rmg.jpg)

## Automatic

The crane loads and discharges the trains by itself. The panel says which track it is working and how many wagons it has done.

With 4 tracks or more there are up to four cranes at once, each with its part of the train. The panel says which train comes in or leaves and what each crane is doing.

## Engines

The trains belong to Renfe Mercancías, Alsa, Captrain, Medway, Continental Rail, Logitren and Transfesa, which move freight in Spain with those same engines. Up to 3 tracks they come with a diesel one, and from 4 tracks also with electric ones, which raise the pantograph where there is a wire.

Each train has a single engine. Up to 3 tracks it comes in pulling the wagons, uncouples, runs round them on another track and couples at the other end to leave in front. From 4 tracks it runs round them before arriving and pushes them in, so it is already at the end by which it leaves.

Real terminals with dead-end tracks do the same, as an engine that came in first would be shut in against the buffer stop. It is done slowly, with somebody watching the track from the first wagon.

![Eight engines of several operators, each with its train behind, under the gantry cranes](../../../web/img/wiki/locomotoras.jpg)

## Manual

With the keyboard:

| Key | Movement |
| --- | --- |
| Left and right arrows | Move the gantry along the track |
| Up and down arrows | Move the trolley |
| R and F | Hoist and lower |
| Space | Lock or release the container |

On a phone the same controls are on the screen. You can also bring the camera to the operator's cab.

All of it is a simulation, with no real crane connected.

## Train list

In the demo it is in **Vessels and trains**, on the bar. In the installed application, in **Berthing**, next to the vessel list. Each row has the time at which the train arrives, worked out from its position when it is known, and how early or late it is. Below, its engine is where it is now, with the kilometres left to the terminal.

Click a train that is on its way to see it [on the move](tren.md#train-on-the-move). If it is already in the scene, the camera goes to it.

In the demo they are the same trains that you see arrive in 3D, with an invented route. The list goes by the time on the screen, also in **Replay**.

| Status | What it means |
| --- | --- |
| Under way | It moves. If it gets closer, its time is worked out |
| Stopped | Not moving, outside the terminal |
| Arriving | It gets closer and is 3 km away or less |
| At the terminal | It has arrived |
| Left | It has left the terminal |
| No signal | More than 15 minutes without a position, or none comes in and less than an hour is left |
| No position | No longer expected, and nothing comes in |
| Expected | It does not send its position yet, or there are no positions |

**Attention** has those that are 15 minutes late or more and those without a signal.

## Departures

The **Departures** tab of **Vessels and trains** lists by time the next vessels and trains to leave. In the installed application it is in **Berthing**, under **List of departures**. It says how many containers each one has aboard, when the loading ends at this pace and how many are still to come.

- A vessel gets containers from the trains. A train loads what the one before left in the stack.
- It moves to **At risk** if any of its containers has less than an hour to spare, and says which one, on which train it comes and how much time it has or lacks. The time to spare allows 20 minutes from the train to the quay.
- Click a row and the camera goes to the vessel or the train.

The vessels and trains of this list are the simulated ones, and which container goes to each vessel is invented. The trains are there in terminals with [4 tracks or more](tren.md#automatic). With real vessels by AIS the list is not there.

## Train on the move

The train goes through the country at its own speed, with the same wagons and containers that it brings into the terminal afterwards. If it is stopped on the way, it is seen stopped.

- **Engine**, **Wagons** and **Whole train** change the camera. Drag to turn around it.
- The drawing of the train, below, shows how loaded it is, with its free places. Drag along it, or use the arrow keys, to go from one container to another.
- Click a container to see its number, its wagon, its weight, when it is discharged and by which crane, and whether it goes on by truck for a vessel or stays in the rail stack.
- The panel has the speed, the kilometres left and the arrival time.
- When it comes out of the tunnel, the camera follows it in the terminal.

Only simulated trains are seen like this. For real ones the position is known, but not the load.

## Real trains (GPS)

The installed application can show the trains that you expect and where each one is. It takes three things:

1. The list of expected trains, with their number and their time.
2. The position of each train. Its rail operator gives it, from the GPS of the engine. No open source publishes that of freight trains, so it has to be agreed with the operator.
3. The point where the trains come into the terminal and, better, the route of the line up to it.

### What to ask the rail operator for

- The same train number in the list and in the positions.
- Latitude, longitude and time of each position, and the speed in km/h if there is one.
- A position every one to five minutes, also while the train is stopped.
- An address that returns all of it in JSON or CSV, and its access key.

### Connection

It is set with variables of the connector, which on the server are in `/etc/openterminal/openterminal.env`:

| Variable | Use |
| --- | --- |
| `QUAY_RAIL` | The way of the trains in, such as `"39.4512, -3.2534"`. To measure along the line, its points separated by semicolons, or a file with the list or the GeoJSON. The last point is the way in |
| `QUAY_TRAINS` | Address that is asked every minute. Not needed if the data is sent |
| `QUAY_TRAINS_KEY` | Key of that address, which goes as `Authorization: Bearer`. It is not written in any log and does not reach the browser |

The data can also be sent from the server itself, with the same token as the orders:

```sh
curl -fsS http://127.0.0.1:8788/api/trains \
  -H "Authorization: Bearer $QUAY_TOKEN" --data-binary @trains.json
```

An example of what to send, with invented data:

```json
{
  "trains": [
    { "train": "81234", "operator": "Medway", "origin": "Valdeoca", "track": "2",
      "eta": "2026-12-29T14:30:00Z", "wagons": 26 }
  ],
  "positions": [
    { "train": "81234", "lat": 39.7021, "lon": -3.3127, "speed": 62,
      "time": "2026-12-29T13:41:20Z" }
  ]
}
```

The list and the positions can go together or apart, in JSON, GeoJSON or CSV. Each list replaces the previous one, and an empty one changes nothing. A time without a zone is the local time of the terminal.

### Estimated time by position

- **Distance.** Along the route of the line. Without one, or with the train more than 5 km away from it, it is in a straight line and the row says so.
- **Speed.** The average of the last 4 hours with the stops, because a freight train often waits in sidings. It begins as if it had run for an hour at 50 km/h.
- **No time.** If the train moves away or has had no signal for more than 15 minutes.
- **Positions that do not count.** The repeated ones, those from more than a day ago and those farther than the train could have gone.

The time by position and the delay show when less than two hours are left, or once the expected time has passed. Farther away nobody knows which stops are left.

### Limits

- The stops still to be made are not known. On the simulated routes, the usual error is about 5 minutes in the last hour of the trip, 12 in the one before and more than half an hour earlier than that.
- In 3D the trains are still simulated, even if the list is real.
- The list and the positions are kept in memory. After a restart of the connector they have to be sent again.
- It has only been tried with invented data, not with a rail operator.
