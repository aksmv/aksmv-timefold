# Timefold

**Replay a browser session locally and see what changed between two HTTP requests.**

[Latest release](https://github.com/aksmv/aksmv-timefold/releases/latest) · [Starter issue](https://github.com/aksmv/aksmv-timefold/issues/1) · [Contributing](CONTRIBUTING.md) · [Apache 2.0](LICENSE)

Experimental. Use synthetic data only. The local collector stores page content on disk.

See a simulated checkout return HTTP 504, then 409 on retry. Click a request to inspect
the page when the response arrived. Jump to the next marker to see what the user saw.

![Stepping through the checkout recording](docs/demo.gif)

## Reproduce a duplicate order

With Git and Node 22+ installed, run

```sh
git clone https://github.com/aksmv/aksmv-timefold.git
cd aksmv-timefold
npm ci
npm start
```

Open http://127.0.0.1:4137 in your browser.
Choose **Record demo**, place an order, wait for the simulated timeout and retry.
After the duplicate appears, choose **Finish & replay**. Jump to an event,
drag the slider or play at 0.5×, 1× or 2×. Reload to revisit saved recordings.
Delete a session from the viewer to remove its file. Run `npm test` for API tests.

## Install the SDK locally

Run `npm pack` in this repository. In a browser project with an ESM bundler, run
`npm install /path/to/timefold-local-0.3.0.tgz`. The package contains the SDK only.
For a separate local app, proxy /sessions to the collector on 127.0.0.1:4137,
setting the upstream Host and Origin to that collector **only after validating
the incoming origin**. The included demo already runs on the collector origin.

```js
import { start } from "timefold-local"
const session = start()
const response = await session.fetch("Catalog", "/api/items")
session.mark(response.ok ? "Catalog loaded" : "Catalog failed")
const id = await session.save()
```

Only calls through session.fetch are instrumented. Use a constant public label.
The network event includes label, method, HTTP status and milliseconds to response
headers. Status 0 means no visible status. Rejected requests still reject.
Requests pending at save are omitted. URLs, headers and bodies are excluded
from these events but may still appear in the recorded page.

## Instrument a local test page

Serve your HTML at /demo by replacing demo.html. Keep the viewer at /.
Load the recorder once after your page is ready.

```html
<script src="/rr.js"></script>
<script type="module">
  import { start } from '/sdk.js'
  const recording = start()
  recording.mark('Cart opened')
  document.querySelector('#finish').onclick = async () => {
    const id = await recording.save()
    location.assign('/#' + id)
  }
</script>
```

The SDK buffers rrweb snapshots, mutations and interaction events in memory
until save. Navigation loses unsaved events. POST /sessions accepts up to 5 MB
of JSON. The Node collector stores one file per session in .sessions.
The viewer reconstructs the DOM in an iframe. External assets may change or
load from the network. Playback never re-executes checkout logic.

## Privacy and limits

Use synthetic data on a trusted local machine only. No authentication,
encryption or automatic expiry. Keep the server on loopback. Inputs are
masked and the initial metadata URL is reduced to its origin. Page text,
attributes, asset URLs and marker labels can still expose sensitive data.
Use data-private to block subtrees and data-mask to mask text. Inspect
recordings before sharing. Do not import untrusted recordings.

## Contributing

[Starter issues and release process](CONTRIBUTING.md) · [Local guide](docs/index.html)

Start with a reproducible example and a regression test. Keep raw session
files out of commits. The first release uses plain JavaScript and a single
Node process to keep setup small.

Next milestones

1. Add OpenTelemetry trace correlation without recording payloads.
2. Link database spans and build a redacted event inspector.
3. Run a sample checkout in isolation with mocked responses. Compare a retry
   with and without an idempotency key. This will require execution fixtures
   beyond the DOM recording.
4. Harden storage, retention and consent controls before multi-user deployment.

Optional browser test with the server running, Python Playwright installed and Chromium at /usr/bin/chromium — run `python smoke.py`.

## Run with Docker

```sh
docker build -t timefold:0.3 .
docker run --rm -p 127.0.0.1:4137:4137 timefold:0.3
```

Use http://127.0.0.1:4137. Keep the host port bound to loopback.
Removing the container discards its recordings.

## Inspect the demo backend

Expand **Gateway** below either checkout request. The server returns a unique
trace ID, measured gateway time and selected function names and line numbers
from the simulated error. Compare the 504 with the 409. Each represents a
separate request. Only the demo /checkout integration emits this trace.
General distributed tracing is still planned.
