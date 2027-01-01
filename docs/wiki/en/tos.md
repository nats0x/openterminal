# Connecting a TOS

OpenTerminal reads the work orders and the calls from your TOS and shows them with the names of your plan. It can read its database, with a user that has no write permission, or the files it leaves in a folder.

You prepare it from the browser, in **Set up**. It is only in the [installed application](instalar.md): the demo does not have it. It has been tested with invented data and not yet with a real TOS.

## Information on screen

- Orders appear in **Moves**, on the **TOS** tab, with their status.
- Click an order to mark its place on the plan.
- If something does not fit the plan, there is a [warning](tos.md#warnings).
- Calls fill in the [berth plan](atraques.md): times, bollards, voyage, service, cranes and expected moves.
- Changes to each order are kept in the [log](movimientos.md).

The cranes and trucks in 3D do not follow those orders, because their movement is simulated.

## Before you start

| What | Who has it |
| --- | --- |
| The installation key | Whoever installed OpenTerminal. The connector writes it the first time it starts and keeps it in `/var/lib/openterminal/clave-instalacion` |
| The plan of the terminal, or its measurements | Operations |
| Server, port and name of the TOS database | Whoever manages the TOS |
| A read-only user in that database | Created by whoever manages the TOS, with the SQL that the assistant gives |

If you are going to use files, instead of the last two you need a folder on the server that the TOS can reach.

## Connection wizard

**Set up** opens by itself the first time, and then it is in the menu. Each step is saved when you press **Next**, so you can leave it halfway and go on another day. Nothing changes for the other computers until you press **Start**.

1. **Your terminal.** The name, the time zone and the plan. You can draw it there or open the JSON you exported from [Design](disenar.md).
2. **Connection.** The database or the folder. **Test connection** tells whether it can be reached, whether the password is right and whether the user can write.
3. **Work orders.** Which query or file they come from and which column is each value. You see a few real rows next to it.
4. **Berths.** The same with the calls. If you do not have them, you can skip this step.
5. **Names.** What each name of the TOS is on the plan.
6. **Check.** How many orders and calls have been read, how many can be placed and what is missing. If it adds up, **Start**.

You can come back later, with the installation key, and change any step. Until you press **Save the changes**, the previous settings keep working. If you change the plan, the one before stays in `/var/lib/openterminal/plano-anterior.json`.

## Read-only user

Ask whoever manages the TOS for a user that can only read, if possible on a replica instead of the production database. The name is up to you: the assistant suggests `openterminal_lectura`. Each terminal sets its own password, and there is a button to generate a strong one.

The assistant writes the SQL with your data. This is what it gives for reading two views, `ot_ordenes` and `ot_escalas`.

### PostgreSQL

```
CREATE ROLE "openterminal_lectura" LOGIN PASSWORD 'PASSWORD' CONNECTION LIMIT 5;
ALTER ROLE "openterminal_lectura" SET default_transaction_read_only = on;
GRANT CONNECT ON DATABASE "tos" TO "openterminal_lectura";
GRANT USAGE ON SCHEMA public TO "openterminal_lectura";
GRANT SELECT ON
  public.ot_ordenes,
  public.ot_escalas
  TO "openterminal_lectura";
```

### Oracle

`TOS` is the owner of the tables.

```
CREATE USER openterminal_lectura IDENTIFIED BY "PASSWORD";
GRANT CREATE SESSION TO openterminal_lectura;
GRANT SELECT ON TOS.ot_ordenes TO openterminal_lectura;
GRANT SELECT ON TOS.ot_escalas TO openterminal_lectura;
```

### SQL Server

```
CREATE LOGIN [openterminal_lectura] WITH PASSWORD = 'PASSWORD';
USE [tos];
CREATE USER [openterminal_lectura] FOR LOGIN [openterminal_lectura] WITH DEFAULT_SCHEMA = [dbo];
GRANT SELECT ON dbo.ot_ordenes TO [openterminal_lectura];
GRANT SELECT ON dbo.ot_escalas TO [openterminal_lectura];
```

### MySQL and MariaDB

Better if you change the `%` to the address of the OpenTerminal server.

```
CREATE USER 'openterminal_lectura'@'%' IDENTIFIED BY 'PASSWORD';
GRANT SELECT ON `tos`.ot_ordenes TO 'openterminal_lectura'@'%';
GRANT SELECT ON `tos`.ot_escalas TO 'openterminal_lectura'@'%';
```

### Password

It is kept on the server, in a file that only the connector can read. It does not go back to the browser or appear in the log. If you change the server, the database or the user, it has to be entered again.

Besides the permission of the database, OpenTerminal only takes queries that start with `SELECT` or `WITH`, and runs them with a limit of time and of rows.

## Data that are read

### Work orders

| Value | Needed | Example |
| --- | --- | --- |
| Order | Yes | `WI-884213`. It cannot change or be repeated |
| Container | Yes | `MSCU1234566` |
| Origin and destination | Yes | `A030804`, `GATE 1` or the name of the vessel |
| Type | No | `DSCH`, `LOAD`, `RECV`, `DLVR`, `YARD` |
| Status | No | `PLANNED`, `WORKING`, `COMPLETE` |
| Equipment | No | `QC-3` |
| Shipping line and vessel | No | `MSC`, `ROSA DEL VENTO` |
| ISO code | No | `45R1`. The size comes from it |
| Temperature and IMDG class | No | `-18` and `3`. They serve to warn of a reefer or dangerous goods out of place |

Ask for the pending orders and also those finished in the last half hour. An order that disappears without being completed is not kept as done in the log.

### Calls

| Value | Needed | What it is for |
| --- | --- | --- |
| Vessel and ETA | Yes | So the vessel is in the list |
| ETD, quay and both bollards | To draw it | Its place in the berth plan |
| ETB, ATA and ATD | No | The expected berthing and the actual times, which take precedence over the expected ones |
| IMO, MMSI and call sign | No | Finding the vessel by [AIS](barcos.md) |
| Length | No | Drawing the vessel to its size |
| Inbound and outbound voyages, service and status | No | The details of the call |
| Assigned cranes | No | The details of the call. Several go in the same column, separated by commas |
| Discharge and load moves | No | The details of the call |

Times without a zone are taken as local time of the terminal. The accepted formats are in [Files](ficheros.md).

### Source tables

- **Two views.** This is the cleanest and works for any TOS. Whoever manages it creates them, with the column names that the assistant shows in **What the view must be like**.
- **Navis N4.** There is a query to start from. The table names come from projects published by third parties, not from Kaleris, and have not been tested on a real N4, so review it with whoever manages yours.
- **Another query.** The one you write, as long as it starts with `SELECT` or `WITH`.

## Names

The same crane can come as `STS03`, `QC-3`, `CRANE 03`, `GT3` or `PORTAINER 3`. The assistant lists every name that comes from the TOS and suggests which one it is on the plan. To do so it ignores capitals, hyphens, spaces, leading zeros and the usual prefixes.

| In the TOS | On the plan |
| --- | --- |
| `QC-3`, `CRANE 03`, `GT3` | `STS-03` |
| `YC A03` | `RTG-A03`, or `ASC-A03` if the block is automatic |
| `A3`, `a-03` | `A03` |
| `GATE 1`, `GARITA` | `Puerta`, the gate |
| `GATE 2` | `Puerta 2`, if there are several |
| `BERTH 1` | `Muelle 1`, quay 1 |
| `12` | `B12` |
| `DSCH` | Discharge |
| `DISPATCHED` | Assigned |

Review above all what is **not matched**. You can choose by hand what it is or leave it as it comes. Terminal tractors are not on the plan, so they keep their name.

The names apply to everything that comes in: the database, the folder and what is sent by HTTP. In the list, hover over a changed name to see how the TOS writes it.

### Naming rules

When there are many similar names, write how they are in the TOS and how they should end up:

| In the TOS | On the plan | Result |
| --- | --- | --- |
| `QC{n}` | `STS-{n:2}` | `QC3` becomes `STS-03` |
| `ITV {n}` | `TT-{n:3}` | `ITV 7` becomes `TT-007` |
| `Z{n}{x}` | `{x}{n:2}` | `Z3A` becomes `A03` |

`{n}` is a number and `{x}` any text. If you need two of each, there are `{m}` and `{y}`. `{n:2}` writes the number with two digits. Below the rule you see which names it changes.

If a name is in the table and also fits a rule, the table wins.

### Yard positions

Many TOS write the position all together. In **How positions are split** you say how many letters and digits belong to each part. `A030804`, with 3, 2, 1 and 1, is block `A03`, bay `08`, row `0` and tier `4`.

If they come with separators, such as `Y-A03-08-0-4`, the parts are counted: one is skipped and the next is the block.

## Warnings

When an order does not fit the plan, a line in **Moves > TOS** says how many there are. Press it to see the warnings, grouped by cause.

![The TOS list with its warnings and the camera on the block of one of them](../../../web/img/wiki/avisos-tos-en.jpg)

- Press a warning and the list keeps only its orders. If the block is on the plan, the camera goes to it and a line surrounds it.
- The orders affected have an exclamation mark on their icon. Press one and its card says what is wrong.
- **Match the name** leads to the **Names** step of the assistant, which asks for the installation key. **Change the plan** opens [Design](disenar.md) with the block selected.

OpenTerminal only warns. What is wrong in the TOS is corrected in the TOS, and the warning goes away when the order comes corrected, finished or cancelled.

| Warning | What to do |
| --- | --- |
| Some orders under way do not say where they go, or where they leave from | Give them their position in the TOS |
| “Z99” is not on the plan | Match it if it has another name on the plan, or draw it if it is missing. If it is a place outside, leave it as it comes in **Names** and it does not warn again |
| “03A” is not on the plan and may be A03 | If they are the same block, match them |
| Hardly any place of the TOS is on the plan | Check in **Names** how the positions are split, or the plan if it is of another terminal |
| A03 has 5 rows and the TOS uses up to row 9, or several blocks are like that | If there are many orders, the plan does not measure the same as the terminal: correct the rows, the tiers or the length of the block. If there are two or three, check them in the TOS |
| A03-08-09-01 does not exist | Check that order in the TOS |
| A container leaves from two blocks at the same time, or goes to two | Cancel in the TOS the order that is not needed |
| Several containers go to the same position, or are in it | Correct in the TOS the one that is wrong |
| Some orders go the wrong way round | Check in **Names** which type each one of the TOS is |
| A block has no plugs and the TOS puts containers with a temperature there | If it has them, mark it for reefers in **Design**. If not, check those orders |
| A block is not for dangerous goods and the TOS puts them there | The same, with the kind of cargo of the block |
| A crane, a quay or a bollard is not on the plan | Match it, or add it in **Design** |
| A vessel has orders in progress and its call does not say the quay, or is not in the list | Complete its call in the TOS |

### When it does not warn

Every TOS numbers bays, rows and tiers in its own way. OpenTerminal works out yours from all the orders that come in, and if it cannot tell it does not warn. That is why a file with few orders may give no warnings of positions.

It does not warn of these either:

- Finished or cancelled orders.
- Pending orders that have no position yet, or orders under way if that TOS decides it at the last moment.
- Vessels that have not arrived.
- EDIFACT messages, which do not bring the position in the yard.
- Trucks and yard machines.
- Reefers without a temperature and dangerous goods without an IMDG class.
- Names that have been left as they come in the assistant.

The names of the assistant do not apply to a file opened with **Import**, which is compared with the plan as it comes.

## Connection by files

In the second step choose **Folder with files** and enter the path of the folder on the server. Ask the TOS administrator for automatic copies of these files, every time they change:

1. COARRI and CODECO, in EDIFACT D.95B or D.00B.
2. The COPRAR messages sent by the shipping lines, in D.95B or D.00B.
3. The BAPLIE of each call, in D.95B (2.2) or D.13B (3.1).
4. A list of orders in CSV or JSON.
5. A complete list of calls in CSV or JSON.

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

Leave a sample list in the folder before the third step, so you can choose the columns.

## Depending on your TOS

### Navis N4 (Kaleris)

- With the database, start from the N4 query in the assistant.
- With files, ask for outbound COARRI, CODECO and BAPLIE, a copy of the COPRAR messages received and a list of orders.
- N4 exports its lists to CSV or Excel. Choose CSV: Excel workbooks are not read. Columns change from list to list, so do not change them once you have chosen them.
- Message 322 belongs to another standard, ANSI X12, and is not read.
- If Kaleris runs your N4 in the cloud, there may be no access to the database and you will need files.

### OPUS Terminal (CyberLogitec)

- There is no public documentation of its tables or of the columns in its lists. Ask your administrator or CyberLogitec for the two views.
- With files, ask for the four EDIFACT messages and the list of orders in CSV.
- OPUS Terminal M, the version for multipurpose terminals, has scheduled FTP transfers. Ask whether they can leave the files in the folder.

### CATOS (Total Soft Bank)

- There is no public documentation of its tables either. Ask your administrator or Total Soft Bank for the two views.
- With files, ask for the four EDIFACT messages and the list of orders in CSV.

## Common problems

| What happens | What to look at |
| --- | --- |
| Nothing answers at that port, or it does not reply | The port, and the firewall between the OpenTerminal server and the TOS |
| The user or the password is not correct | On MySQL, also the address it is allowed to connect from |
| The database does not accept encryption | Have it enabled, or clear **Encrypt the connection** if the network is trusted |
| The certificate cannot be checked | If it is your own, tick **Accept its certificate without checking it** |
| The driver is missing | Oracle, SQL Server and MySQL need one more package. The assistant gives the command to install it |
| A table is missing, or there is no permission | That the SQL of the user was run in full and on the right database. In Oracle, that the table goes after its owner |
| The query takes too long | Ask for a lighter view or a replica, or raise **Read every** |
| Calls appear at another time | The time zone of the first step, or that the database keeps the times in UTC |
| An order cannot be placed | Its block is not matched in **Names**, or positions are split wrongly |
| A call is not drawn in the plan | It lacks the ETD, the quay or a bollard |
| The installation key is lost | It is in `/var/lib/openterminal/clave-instalacion`. If you delete that file and restart, the connector makes another |

It has been tested against PostgreSQL and MariaDB, with invented data. The connections to Oracle and SQL Server are written, but untested, and if you get stuck you can write to [hello@openterminal.eu](mailto:hello@openterminal.eu).
