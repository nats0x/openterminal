// The hours without a zone depend on the one of the computer.
process.env.TZ = "Europe/Madrid";

import assert from "node:assert/strict";
import test from "node:test";
import { parseInput } from "../src/model/adapter.js";
import { callMap, readCalls, readTime, validImo } from "../src/model/schedule.js";

const iso = (t) => new Date(t * 1000).toISOString().slice(0, 16),
  read = (text, templates) => {
    const input = parseInput(text);
    return readCalls(input, callMap(input.headers, templates));
  };

test("Una hora con zona se respeta y una sin zona es la local de la terminal", () => {
  for (const [text, column, utc] of [
    ["2026-12-22T10:20:00Z", "ETA", "2026-12-22T10:20"],
    ["2026-12-22T10:20:00.000+02:00", "ETA", "2026-12-22T08:20"],
    ["2026-12-22 10:20 -0330", "ETA", "2026-12-22T13:50"],
    ["2026-12-22 10:20:00", "ETA", "2026-12-22T09:20"],
    ["2026-07-22 10:20:00", "ETA", "2026-07-22T08:20"],
    ["2026-12-22 10:20:00", "ETAUTC", "2026-12-22T10:20"],
    ["202612221020", "ETA", "2026-12-22T09:20"],
    ["22/12/2026 10:20", "ETA", "2026-12-22T09:20"],
    ["3.4.26 9:05", "ETA", "2026-04-03T07:05"],
    // PostgreSQL writes the zone with the hours alone.
    ["2026-12-22 10:20:00+01", "ETA", "2026-12-22T09:20"],
    ["2026-12-22 10:20:00.123456-03", "ETA", "2026-12-22T13:20"],
    ["22/12/2026 10:20", "ETA (UTC+1)", "2026-12-22T09:20"],
    ["22/12/2026 10:20", "ETA GMT-03:30", "2026-12-22T13:50"],
    ["2026-12-22 10:20:00Z", "ETA UTC+1", "2026-12-22T10:20"],
    ["2026-12-22 10:20:00", "ETA UTC+530", "2026-12-22T04:50"],
    ["2026-12-22 10:20:00", "ETA (UTC-330)", "2026-12-22T13:50"],
  ])
    assert.equal(iso(readTime(text, column)), utc, text);
  for (const text of [
    "",
    "mañana",
    "2026-12-22",
    "2026-02-30 10:00",
    "12/22/2026 10:20",
    "2026-12-22 25:00",
  ])
    assert.ok(Number.isNaN(readTime(text)), text);
});

test("Lee el listado del puerto de Barcelona sin plantilla", () => {
  const [call] = read(
    `"ETD","VAIXELLNOM","ETAUTC","ETDUTC","MOLLCODI","MMSI","IMO","ESLORA_METRES","ETA","CALLSIGN"
"2026-12-22 07:58:00","MSC UBERTY VIII","2026-12-21 12:02:00","2026-12-22 06:58:00","36A","210653000","9337444","333,2","2026-12-21 13:02:00","5BXB6"`,
  );
  assert.deepEqual(
    [call.name, call.imo, call.mmsi, call.callsign, call.quay, call.length],
    ["MSC UBERTY VIII", "9337444", "210653000", "5BXB6", "36A", 333.2],
  );
  assert.deepEqual([call.eta, call.etd].map(iso), ["2026-12-21T12:02", "2026-12-22T06:58"]);
});

test("Un listado con otras columnas entra con su plantilla y uno de órdenes no es de escalas", () => {
  const text = "Nave;Entra;Sale\nEco Pampero;22/12/2026 04:00;22/12/2026 21:00",
    map = { vessel: "Nave", eta: "Entra", etd: "Sale" };
  assert.equal(callMap(["Nave", "Entra", "Sale"]), undefined);
  assert.equal(iso(read(text, [{ name: "a", map }])[0].eta), "2026-12-22T03:00");
  assert.equal(callMap(["id", "container", "origin", "destination", "vessel", "eta"]), undefined);
  // Orders with the arrival of their ship and a name of their own for the container
  const orders = {
    name: "b",
    map: { id: "WI", container: "Unit Nbr", origin: "From", destination: "To", vessel: "Vessel" },
  };
  assert.equal(callMap(["WI", "Unit Nbr", "From", "To", "Vessel", "ETA"], [orders]), undefined);
});

test("La eslora, las grúas y los movimientos salen como números y nombres, o no salen", () => {
  const head = "buque;eta;eslora;gruas;descarga;carga\nUno;2026-12-22 10:00;",
    row = (text) => {
      const [{ length, cranes, discharge, load }] = read(head + text);
      return [length, cranes, discharge, load];
    };
  assert.deepEqual(row("228,5;QC1, QC2/QC3;420;0"), [228.5, ["QC1", "QC2", "QC3"], 420, 0]);
  assert.deepEqual(row("3000;;muchos;1,5"), [null, null, null, null]);
});

test("Dos escalas del mismo barco son dos, y la misma dos veces es una", () => {
  const line = (day) => `\nUno;2026-12-${day} 10:00`;
  assert.equal(read(`buque;eta${line(22)}${line(29)}${line(29)}`).length, 2);
});

test("Un IMO que no puede ser se deja fuera y se dice", () => {
  assert.ok(validImo("9387592") && !validImo("9387593"));
  const [bad, zero] = read(
    JSON.stringify({
      calls: [
        { vessel: "Uno", imo: 9387593, eta: "2026-12-22T04:00Z" },
        { vessel: "Dos", imo: 0, mmsi: 0, eta: null },
      ],
    }),
  );
  assert.equal(bad.imo, "");
  assert.match(bad.note, /9387593/);
  assert.deepEqual([zero.imo, zero.mmsi, zero.eta, zero.note], ["", "", null, undefined]);
});

test("Una fila mala rechaza el listado con su motivo", () => {
  assert.throws(() => read("buque;eta\nUno;2026-12-22 10:00\nDos;pronto"), /registro 2.*«pronto»/);
  assert.throws(() => read("buque;imo;eta\n;;2026-12-22 10:00"), /registro 1: falta el buque/);
});

test("De un COPRAR salen el buque y sus horas, y de un BAPLIE solo el buque", () => {
  const coprar = (tdt, times) =>
      `UNH+1+COPRAR:D:00B:UN:SMDG20'BGM+45+1+9'TDT+20+12E+1++MSK:172+++${tdt}'LOC+9+ESBCN'${times}EQD+CN+MSCU1234566+42G1'UNT+${times ? 8 : 6}+1'`,
    hours = "DTM+132:202612221020:203'DTM+133:202612222100:203'";
  const [call] = parseInput(coprar("9387592:146:11:MARBURG", hours)).calls;
  assert.deepEqual(call, {
    vessel: "MARBURG",
    imo: "9387592",
    callsign: "",
    eta: "202612221020",
    etd: "202612222100",
  });
  assert.equal(parseInput(coprar("V2GK8:103::MARBURG", "")).calls[0].callsign, "V2GK8");
  const plan = `UNH+1+BAPLIE:D:95B:UN:SMDG22'BGM++1+9'TDT+20+12E+++MSK:172+++V2GK8:103::MARBURG'LOC+5+ESBCN'DTM+133:202612222100:203'LOC+147+0010203::5'EQD+CN+MSCU1234566+42G1'UNT+8+1'`;
  assert.deepEqual(
    parseInput(plan).calls.map((c) => [c.vessel, c.eta, c.etd]),
    [["MARBURG", "", ""]],
  );
});
