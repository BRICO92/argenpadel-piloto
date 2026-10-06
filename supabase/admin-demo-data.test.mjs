import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("admin pages do not ship misleading demo records", async () => {
 const files=["app/admin/operacion-pro/page.tsx","app/admin/canchas/page.tsx","app/admin/finanzas/page.tsx"];
 const sources=await Promise.all(files.map(f=>readFile(f,"utf8")));
 for(const source of sources){
   assert.doesNotMatch(source,/Martín López|Sofía Gómez|Club 360|\$480K|\$320K|\$160K/);
 }
 assert.match(sources[2],/const demo:Tx\[\]=\[\];/);
});
