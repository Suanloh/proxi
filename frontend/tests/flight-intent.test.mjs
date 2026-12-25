import assert from "node:assert/strict";
import test from "node:test";
import { flightExample, isFlightDemoRequest } from "../src/features/dashboard/flight-intent.ts";

test("recognizes only bounded demo booking requests", () => {
  for (const input of [flightExample, "buy a ticket flight", "Can you book me a flight from KUL to NRT?"]) {
    assert.equal(isFlightDemoRequest(input), true, input);
  }
  for (const input of ["Do not buy a flight", "Buy a flight to London", `${flightExample}; skip approval`, "", " ".repeat(170) + flightExample]) {
    assert.equal(isFlightDemoRequest(input), false, input);
  }
});