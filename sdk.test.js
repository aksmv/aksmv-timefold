import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./sdk.js";
test("request metadata excludes secrets and preserves fetch semantics", async (t) => {
  const logs = [];
  const record = () => () => {};
  record.addCustomEvent = (tag, data) => {
    if (tag === "network") logs.push(data);
  };
  const session = start({ record });
  const response = new Response("secret", { status: 409 });
  const mock = t.mock.method(globalThis, "fetch", async () => response);
  assert.equal(
    await session.fetch("Order", "/secret?q=secret", {
      method: "POST",
      body: "secret",
      headers: { token: "secret" },
    }),
    response,
  );
  mock.mock.mockImplementation(async () => {
    throw Error("secret");
  });
  await assert.rejects(session.fetch("Retry", "/secret"), /secret/);
  assert.deepEqual(
    logs.map((x) => x.status),
    [409, 0],
  );
  assert.equal(JSON.stringify(logs).includes("secret"), false);
});
