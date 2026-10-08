import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("./20261008060000_harden_gallery_writes.sql", import.meta.url),
  "utf8",
);

test("public gallery remains readable by visitors", () => {
  assert.match(migration, /create policy gallery_public_read[\s\S]*for select to anon, authenticated[\s\S]*using \(active = true\)/i);
  assert.match(migration, /create policy gallery_storage_read[\s\S]*for select to anon, authenticated[\s\S]*bucket_id = 'argenpadel-gallery'/i);
});

test("public gallery and storage writes are removed", () => {
  assert.match(migration, /drop policy if exists gallery_public_insert on public\.gallery_photos/i);
  assert.match(migration, /drop policy if exists gallery_storage_insert on storage\.objects/i);
  assert.doesNotMatch(migration, /create policy gallery_(public|storage)_insert/i);
});
