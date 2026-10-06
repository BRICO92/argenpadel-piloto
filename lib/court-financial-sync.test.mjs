import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCourtReservationTransactions,
  courtReservationSourceBase,
} from "./court-financial-sync.mjs";

test("court reservation finance uses stable source keys for both movements", () => {
  const base = courtReservationSourceBase("abc", "HOY", "20:00");
  assert.equal(base, "COURT-abc-HOY-20:00");

  const rows = buildCourtReservationTransactions(
    {
      id: "abc",
      court: "Cancha 2",
      duration: 90,
      name: "Ana",
      surname: "García",
      paymentMethod: "EFECTIVO",
    },
    "HOY",
    "20:00",
    25000,
    10000,
    "2026-10-06",
  );

  assert.equal(rows.length, 2);
  assert.equal(rows[0].source_key, "COURT-abc-HOY-20:00-IN");
  assert.equal(rows[1].source_key, "COURT-abc-HOY-20:00-OUT");
  assert.equal(rows[0].amount, 25000);
  assert.equal(rows[1].amount, 10000);
  assert.equal(rows[0].concept, "Reserva Cancha 2 · 90 min · Ana García");
});
