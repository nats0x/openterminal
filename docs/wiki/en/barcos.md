# Real ships (AIS)

The installed application can show where each ship you expect is and when it would arrive from its position. In the demo the ships are simulated.

Times worked out from the position are estimates, so they are not for navigation or for giving orders to a ship.

![A container ship enters the port with two tugs](../../../web/img/barcos.jpg)

## Requirements

1. A [list of calls](ficheros.md#list-of-calls), preferably with the IMO number of each ship.
2. A source of AIS positions.
3. The latitude and longitude of both ends of the quay.

## Position sources

Merchant ships broadcast their position by radio, in the open, with a system called AIS.

| Source | What it costs | What you need |
| --- | --- | --- |
| Your own receiver with [AIS-catcher](https://github.com/jvde-github/AIS-catcher) | About €200, once | Permission to put up a VHF antenna |
| [Open Waters AIS](https://openwaters.io/ais/) | Free to try. Paid for daily use by a company | Nothing to try it |
| [AISHub](https://www.aishub.net/join-us) | Free if you share your receiver | Registration and a key |
| [Digitraffic](https://www.digitraffic.fi/en/marine-traffic/) | Free | Nothing. It only covers Finland and the area around it |

Prices are approximate, from December 2026. Your own receiver reaches 10 to 30 miles and depends on nobody else.

## Ship list

Open it from **Berthing**. Each row says what the ship is doing, how far away it is, its expected time and the time from its position. Click it and the camera goes to the ship. If it is outside the scene, the camera points to where it is coming from.

| State | What it means |
| --- | --- |
| Under way | Sailing. If it is getting closer, its time is worked out |
| Entering | Getting closer and 3 miles away or less |
| At anchor | Stopped, and its AIS says it is at anchor |
| Stopped | Not moving, neither at anchor nor at the quay |
| Berthed | At the quay, or moored nearby according to its AIS |
| Sailed | It has left the quay |
| No signal | More than 15 minutes without a position, or not received when it should be |
| Out of range | Not received yet and more than an hour to go |
| Later | Another, later call of the same ship |
| No position | The call is over and the ship is not received |
| Expected | There is no source of positions, or the call has no hours |

Ships 15 minutes late or more, without signal or with doubts are shown first.

## Estimated time from the position

It is worked out in a straight line to the quay at the current speed. It does not count channels, pilots or waiting, so far from the port it is usually too early. If the ship is stopped, moving away or without signal, no time is given.

## Ship identification

In this order: IMO, MMSI, call sign and name. If two ships fit or the data disagrees, none is chosen and the list says so.

## Real and simulated data

The place, heading, length, beam and name of the ship are real. The hull is generic and the deck is empty, because AIS does not say what cargo it carries.

Yard, gate and rail are still simulated, and the screen says so. The quay cranes stand still.

## Limits

- Only ships within 50 miles are requested.
- Only one straight main quay is placed correctly. A ship at another quay is shown as berthed, without an arrival time.
- If the ship does not broadcast where its antenna is, the hull may be off by up to half its length.
- Tested with real positions from Digitraffic and Open Waters. AIS-catcher and AISHub, only with sample responses.
