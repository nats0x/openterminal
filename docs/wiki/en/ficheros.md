# EDIFACT, CSV and JSON files

OpenTerminal reads four EDIFACT messages, and lists in CSV or JSON. In the installed application they arrive through a folder or are opened by hand in **Moves > Import**.

## EDIFACT messages

| Message | Versions | What is loaded |
| --- | --- | --- |
| COPRAR | D.95B and D.00B | Load and discharge orders |
| COARRI | D.95B and D.00B | Containers loaded and discharged |
| CODECO | D.95B and D.00B | Containers in and out through the gate |
| BAPLIE | D.95B (2.2) and D.13B (3.1) | Containers on board and their cell |

They follow the public manuals of [SMDG](https://smdg.org/). Other versions are refused with a message.

- The COARRI of a container that was already in a COPRAR for the same voyage completes that order, and a COPRAR that comes again or corrected does not reopen it.
- Break-bulk cargo and containers without a number are not loaded, and you are told how many there are.
- Arrival and departure times are only used when the message has them.

## List of orders

| Field | Required | Example |
| --- | --- | --- |
| `id` | Yes | `WI-884213`. It cannot be repeated or change |
| `container` | Yes | `MSCU1234566`. Four letters and seven digits |
| `origin` | Yes | `A03-008-03-04` |
| `destination` | Yes | `Barcelona Express` |
| `type` | No | `Descarga` (discharge), `Carga` (load), `Entrada` (gate in), `Salida` (gate out), `Patio` (yard) |
| `status` | No | `Pendiente` (pending), `Completada` (completed), `Anulada` (cancelled) |
| `stage` | No | Stage of the order |
| `equipment` | No | `STS-03` |
| `operator` | No | `MSC` |
| `iso` | No | `22G1`, `45R1`, `L5G1`. It tells whether it is a 20, 40 or 45 ft container |
| `temperature` | No | `-18`. That of a reefer that is plugged in |
| `hazard` | No | `3`, `5.1`. IMDG class of the dangerous goods |
| `vessel` | No | `Barcelona Express` |
| `vesselLengthM` | No | `228` |
| `quay` | No | `Muelle 1` |
| `quayLengthM` | No | `620` |
| `bollardFrom`, `bollardTo` | No | `B02` and `B16`. Both or neither |

An example with the minimum:

```
id;container;origin;destination
WI-884213;MSCU1234566;Barcelona Express;A03-008-03-04
```

If the origin or the destination of an order is empty, it shows as **Not given**. It needs one of the two.

Origins and destinations are written as in your TOS. How to read a position is in [How a terminal works](terminal.md#position-of-a-container).

![A block seen from its end: bays along it, rows across it and tiers](../../../web/img/wiki/bloque.jpg)

## List of calls

| Field | Columns it recognises, among others |
| --- | --- |
| `vessel` | Vessel name, Ship, Buque |
| `imo` | IMO, IMO number |
| `mmsi` | MMSI |
| `callsign` | Call sign, Indicativo |
| `eta` | ETA, Estimated arrival, Llegada |
| `etd` | ETD, Estimated departure, Salida |
| `quay` | Quay, Berth, Pier, Muelle |
| `bollardFrom`, `bollardTo` | Bolardo inicio, Bolardo fin |
| `length` | LOA, Length, Eslora |
| `etb` | Estimated berthing, Atraque |
| `ata`, `atd` | Actual arrival, Actual departure, Llegada real, Salida real |
| `voyageIn`, `voyageOut` | Inbound voyage, Outbound voyage, Viaje entrada |
| `service` | Service code, Servicio |
| `status` | Visit status, Estado |
| `cranes` | Assigned cranes, Grúas |
| `discharge`, `load` | Discharge moves, Load moves, Descarga, Carga |

You need the ETA and a column that identifies the ship. The IMO number is best, because it never changes.

Each list of calls replaces the previous one, so it must be complete.

## Times

- A time with its zone, such as `2026-12-22T04:00Z` or `+02:00`, is respected.
- If the column name includes UTC or GMT, it is UTC.
- Otherwise it is the local time of the terminal.
- The day goes before the month: `03/12/2026 14:30` is 3 December.

## CSV and JSON format

- CSV columns can be separated by comma, semicolon, tab or vertical bar. The first line has the column names, with none repeated or empty.
- JSON is a list of objects, or an object with the list in `jobs`, `orders`, `calls` or `data`.
- Text can be in UTF-8 or in the Windows encoding. Excel workbooks are not read: save them as CSV.

## Your own column names

The usual names in Spanish and English are recognised. For the rest:

1. Open one of your files in **Moves > Import**.
2. Choose which column holds each item.
3. Export the mapping and keep the template.

You can have one template for each kind of file. The one that fits its columns is used.

## Limits

- 20,000 orders at a time and 10 MB per file.
- Up to 100 columns and 120 characters per value.
- An order that arrives again replaces the earlier one.
- An order that stops arriving stays on the list. When there is no more room, those with status `Completada` or `Anulada` are removed.
- If a file has an error, nothing in it is loaded.

## Error messages

| Problem | What to do |
| --- | --- |
| Order, container, origin or destination not assigned | The column template is missing |
| Several templates fit | Keep only one of those named |
| Not a text file | It is an Excel workbook. Save it as CSV |
| Four letters and seven digits expected | A container number in that record is wrong |
| Message version not read | Ask for the message in one of the accepted versions |
| Empty or repeated headers | Check the first line of the CSV |
