import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { collector } from "./server.js";
test("local recording lifecycle and rejection cases", async (t) => {
  const dir = await mkdtemp(tmpdir() + "/timefold-");
  const server = collector(dir);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    server.close();
    await rm(dir, { recursive: true });
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  const url = origin + "/sessions";
  const post = (events, source = origin) =>
    fetch(url, {
      method: "POST",
      headers: { origin: source },
      body: JSON.stringify(events),
    });
  const events = [
    { type: 4, timestamp: 1, data: {} },
    { type: 2, timestamp: 42, data: { node: {} } },
  ];
  assert.equal((await post(events, "https://example.org")).status, 403);
  assert.equal((await post([])).status, 400);
  const { id } = await (await post(events)).json();
  assert.equal((await (await fetch(url)).json())[0].duration, 41);
  const item = url + "/" + id;
  assert.deepEqual((await (await fetch(item)).json()).events, events);
  assert.equal(
    (await fetch(item, { method: "DELETE", headers: { origin } })).status,
    200,
  );
  assert.equal((await fetch(item)).status, 404);
});
