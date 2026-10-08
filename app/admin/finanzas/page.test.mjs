import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("finanzas no usa valores monetarios ficticios como configuración inicial", async () => {
  const source = await readFile("app/admin/finanzas/page.tsx", "utf8");
  assert.match(
    source,
    /useState<Config>\(\{club_name:"",court_cost_60:0,court_cost_90:0,court_price_60:0,court_price_90:0,tournament_entry_price:0,open_match_player_price:0,open_match_court_cost_60:0,open_match_court_cost_90:0\}\)/
  );
  for (const value of ["7000", "10000", "18000", "25000", "20000", "8000"]) {
    assert.doesNotMatch(source, new RegExp(`(?:court_cost_60|court_cost_90|court_price_60|court_price_90|tournament_entry_price|open_match_player_price|open_match_court_cost_60|open_match_court_cost_90):${value}`));
  }
});