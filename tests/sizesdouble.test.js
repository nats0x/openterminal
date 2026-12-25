// The tests of sizescene.test.js in a terminal with two trailers for each truck of the quay and with
// double trailers at the gate
import { preset, repair, validate } from "../src/model/layout.js";

globalThis.openterminalPlan = validate(repair({ ...preset(), double: true, duo: true }));
await import("./sizescene.test.js");
