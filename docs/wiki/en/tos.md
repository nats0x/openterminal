# Connecting a TOS

The TOS leaves its exports in a folder and OpenTerminal loads them by itself. OpenTerminal does not write to the TOS.

It has been tested with sample files and not yet with a real TOS. The connection belongs to the installed application: the demo does not have it.

## What you see

- Orders appear in **Movements**, on the **TOS** tab, with their status.
- Click an order to mark its place on the layout.
- The list of calls fills in the [berth plan](atraques.md).
- Changes to each order are kept in the [log](movimientos.md).

The cranes and trucks in 3D do not follow those orders. Their movement is simulated.

## What to ask the TOS administrator for

Automatic copies of these files, every time they change:

1. COARRI and CODECO, in EDIFACT D.95B or D.00B.
2. The COPRAR messages sent by the shipping lines, in D.95B or D.00B.
3. The BAPLIE of each call, in D.95B (2.2) or D.13B (3.1).
4. A list of orders in CSV or JSON, with order number, container, origin and destination. Better if it also has type, equipment, status, shipping line and ship.
5. A complete list of calls in CSV or JSON, with ship, IMO, MMSI, ETA, ETD, quay and bollards.

You do not need all of them. Each file adds something:

| File | What you see |
| --- | --- |
| COPRAR | Containers to load and discharge |
| COARRI | Containers loaded and discharged |
| CODECO | Containers in and out through the gate |
| BAPLIE | Containers on board and their cell |
| List of orders | Position in the yard, equipment and status |
| List of calls | Expected ships, with their time and quay |

EDIFACT messages do not carry the position in the yard. To see moves between blocks you need the list of orders. The fields and limits are in [Files](ficheros.md).

## Block names

Each block on the layout must have the same name as in the TOS. Otherwise the order is listed but cannot be placed.

The position is matched by the start of the text. With a block called `A03`, all of `A03`, `A03-008-03-04` and `A03.08.03` are valid.

## Navis N4 (Kaleris)

- Ask for outbound COARRI, CODECO and BAPLIE, a copy of the COPRAR messages received and a list of orders.
- N4 exports its lists to CSV or Excel. Choose CSV: Excel workbooks are not read.
- Columns change from list to list. Save the [template](ficheros.md#if-your-columns-have-other-names) with one of your own files and do not change them afterwards.
- Message 322 belongs to another standard, ANSI X12, and is not read.

## OPUS Terminal (CyberLogitec)

- Ask for the four EDIFACT messages and the list of orders in CSV.
- OPUS Terminal M, the version for multipurpose terminals, has scheduled FTP transfers. Ask whether they can leave the files in the folder.
- There is no public documentation of the columns in its lists. Ask your administrator or CyberLogitec.

## CATOS (Total Soft Bank)

- Ask for the four EDIFACT messages and the list of orders in CSV.
- There is no public documentation of the message versions or the columns. Ask your administrator or Total Soft Bank.

## Reading the database

If the files arrive late or lack the yard position, OpenTerminal can read a PostgreSQL, Oracle, SQL Server, MySQL or MariaDB database with a read-only user. A replica is better than the production database.

It has been tested with PostgreSQL and MariaDB, using invented data. Oracle and SQL Server are untested. To set it up, write to [hello@openterminal.eu](mailto:hello@openterminal.eu).
