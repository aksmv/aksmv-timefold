export function start(rrweb = window.rrweb) {
  const events = [];
  const stop = rrweb.record({
    maskAllInputs: true,
    blockSelector: "[data-private]",
    maskTextSelector: "[data-mask]",
    emit(event) {
      if (event.type === 4) event.data.href = location.origin + "/";
      events.push(event);
    },
  });
  if (!stop) throw Error("Recorder unavailable");
  let stopped = false;
  function mark(label) {
    if (!stopped) rrweb.record.addCustomEvent("step", String(label));
  }
  mark("Recording started");
  return {
    mark,
    async fetch(label, input, init) {
      const began = performance.now();
      let status = 0,
        trace;
      try {
        const result = await fetch(input, init);
        status = result.status;
        if (input === "/checkout" && !result.redirected) {
          const id = result.headers.get("X-Timefold-Trace");
          const timing = result.headers
            .get("Server-Timing")
            ?.match(/^gateway;dur=(\d+)$/);
          const frames = result.headers
            .get("X-Timefold-Frames")
            ?.split(",")
            .filter((x) => /^(gateway|checkout)@\d+$/.test(x));
          if (/^[a-f0-9-]{36}$/.test(id) && timing)
            trace = { id, gatewayMs: Number(timing[1]), frames };
        }
        return result;
      } finally {
        if (!stopped) {
          const raw = init?.method ?? input?.method ?? "GET";
          const method = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/i.test(raw)
            ? raw.toUpperCase()
            : "OTHER";
          rrweb.record.addCustomEvent("network", {
            label: String(label).slice(0, 60),
            method,
            status,
            trace,
            ms: Math.round(performance.now() - began),
          });
        }
      }
    },
    async save() {
      if (!stopped) {
        mark("Recording ended");
        stop();
        stopped = true;
      }
      const response = await fetch("/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(events),
      });
      if (!response.ok) throw Error(await response.json());
      return (await response.json()).id;
    },
  };
}
