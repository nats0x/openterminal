// What server/live.py takes of a position. It runs in Python, with an empty websockets in its place.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = `
import json, sys, types
server = types.ModuleType("websockets.asyncio.server")
server.broadcast = server.serve = None
sys.modules.update({"websockets": types.ModuleType("websockets"),
                    "websockets.asyncio": types.ModuleType("websockets.asyncio"),
                    "websockets.asyncio.server": server})
sys.path.insert(0, sys.argv[1])
import live
print(json.dumps([live.accept(line.encode(), 1000.0) for line in json.load(sys.stdin)]))
`;
const accept = (...units) => {
  const { stdout, stderr } = spawnSync(
    "python3",
    ["-B", "-c", script, fileURLToPath(new URL("../server", import.meta.url))],
    { input: JSON.stringify(units.map((u) => (typeof u === "string" ? u : JSON.stringify(u)))) },
  );
  assert.equal(String(stderr), "");
  return JSON.parse(stdout);
};
const skip = spawnSync("python3", ["--version"]).error && "no hay python3";
const base = { id: "RTG-01", x: 40, z: -60.5, ts: 1000 },
  all = { ...base, type: "SHC", angle: 90, speed: 4.2, quality: 4, load: "MSKU6053126" };

test("Lo que hoy se manda sigue valiendo, y sale tal cual", { skip }, () => {
  assert.deepEqual(accept(base, { ...base, color: "rojo" }), [base, base]);
  for (const bad of [
    "{",
    "[]",
    "3",
    { ...base, id: "a b" },
    { ...base, x: "4" },
    { ...base, z: 6000 },
    { ...base, ts: 900 },
    { id: "RTG-01", x: 1, z: 2 },
  ])
    assert.deepEqual(accept(bad), [null], JSON.stringify(bad));
});
test("El tipo, el rumbo, la velocidad, la calidad y la carga llegan a la página", { skip }, () => {
  const types = ["STS", "RTG", "RMG", "ASC", "SC", "RS", "TH", "ECH", "TT", "SHC", "AGV"];
  assert.deepEqual(accept(all, ...types.map((type) => ({ ...base, type }))), [
    all,
    ...types.map((type) => ({ ...base, type })),
  ]);
  // The angle is kept within a turn, and 0 is a value like any other.
  const [a, b] = accept({ ...all, angle: -90 }, { ...base, angle: 0, speed: 0, quality: 0 });
  assert.equal(a.angle, 270);
  assert.deepEqual(b, { ...base, angle: 0, speed: 0, quality: 0 });
});
test("Un dato que no se entiende se descarta y la posición sigue valiendo", { skip }, () => {
  const wrong = [
    { type: "UFO" },
    { type: ["SHC"] },
    { type: null },
    { angle: "norte" },
    { angle: true },
    { angle: 1e300 },
    { speed: -1 },
    { speed: 400 },
    { speed: {} },
    { quality: 7 },
    { quality: 2.5 },
    { quality: true },
    { load: 12 },
    { load: "<b>" },
    { load: "" },
    { load: "A".repeat(16) },
  ];
  for (const [i, got] of accept(...wrong.map((w) => ({ ...base, ...w }))).entries())
    assert.deepEqual(got, base, JSON.stringify(wrong[i]));
  const line = JSON.stringify(base).slice(0, -1);
  assert.deepEqual(
    accept(
      `${line},"angle":NaN}`,
      `${line},"speed":Infinity}`,
      `${line},"angle":1${"0".repeat(400)}}`,
    ),
    [base, base, base],
  );
});
