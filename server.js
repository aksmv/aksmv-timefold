import { checkout } from "./trace.js";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile, readdir, unlink } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const assets = new Map(
  Object.entries({
    "/": "index.html",
    "/demo": "demo.html",
    "/sdk.js": "sdk.js",
    "/player.js": "player.js",
    "/rr.js": "node_modules/rrweb/dist/rrweb.umd.min.cjs",
    "/rr.css": "node_modules/rrweb/dist/style.min.css",
  }),
);
export function collector(dir = ".sessions") {
  return createServer(async (req, res) => {
    const path = req.url;
    function send(status, data, type = "application/json") {
      res.writeHead(status, {
        "Content-Type": type,
        "Cache-Control": "no-store",
        "X-Frame-Options": "SAMEORIGIN",
      });
      res.end(Buffer.isBuffer(data) ? data : JSON.stringify(data));
    }
    try {
      if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host))
        return send(403, "Local only");
      if (req.method === "GET" && assets.has(path)) {
        return send(
          200,
          await readFile(new URL(assets.get(path), import.meta.url)),
          path.endsWith(".js")
            ? "text/javascript"
            : path.endsWith(".css")
              ? "text/css"
              : "text/html; charset=utf-8",
        );
      }
      await mkdir(dir, { recursive: true, mode: 0o700 });
      const valid = (id) => /^[0-9a-f-]{36}$/.test(id);
      if (req.method === "GET" && path === "/sessions") {
        const list = await Promise.all(
          (await readdir(dir)).filter(valid).map(async (id) => {
            const { created, duration, count } = JSON.parse(
              await readFile(dir + "/" + id),
            );
            return { id, created, duration, count };
          }),
        );
        return send(
          200,
          list.sort((a, b) => b.created - a.created),
        );
      }
      const id = path.slice(10);
      const item = path.startsWith("/sessions/") && valid(id);
      if (item && req.method === "GET")
        return send(200, await readFile(dir + "/" + id));
      if (req.headers.origin !== "http://" + req.headers.host)
        return send(403, "Same origin required");
      if (req.method === "POST" && path === "/checkout") {
        return send(
          ...(await checkout(res, req.headers["x-demo-retry"] === "yes")),
        );
      }
      if (item && req.method === "DELETE") {
        await unlink(dir + "/" + id);
        return send(200, true);
      }
      if (path !== "/sessions" || req.method !== "POST")
        return send(404, "Unknown route");
      let size = 0,
        chunks = [];
      for await (const chunk of req) {
        if ((size += chunk.length) > 5000000)
          return send(413, "Session exceeds 5 MB");
        chunks.push(chunk);
      }
      const events = JSON.parse(Buffer.concat(chunks));
      if (
        !Array.isArray(events) ||
        events[0]?.type !== 4 ||
        events[1]?.type !== 2 ||
        !events[1].data?.node ||
        !events.every(
          (e) =>
            Number.isSafeInteger(e?.timestamp) &&
            Number.isInteger(e.type) &&
            e.data,
        )
      )
        return send(400, "Invalid recording");
      const key = randomUUID();
      const record = {
        events,
        created: Date.now(),
        count: events.length,
        duration: events.at(-1).timestamp - events[0].timestamp,
      };
      await writeFile(dir + "/" + key, JSON.stringify(record), { mode: 0o600 });
      send(201, { id: key });
    } catch (error) {
      send(
        error.code === "ENOENT"
          ? 404
          : error instanceof SyntaxError
            ? 400
            : 500,
        "Request failed",
      );
    }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  collector().listen(
    4137,
    process.env.TIMEFOLD_CONTAINER === "1" ? "0.0.0.0" : "127.0.0.1",
    () => console.log("http://127.0.0.1:4137"),
  );
