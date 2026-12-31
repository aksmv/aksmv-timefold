const get = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw Error("Cannot load session");
  return response.json();
};
const list = await get("/sessions");
if (!list.length) empty.hidden = false;
else {
  studio.hidden = false;
  for (const s of list)
    sessions.add(
      new Option(
        new Date(s.created).toLocaleString() + " · " + s.id.slice(0, 6),
        s.id,
      ),
    );
  const id =
    list.find((s) => s.id === location.hash.slice(1))?.id || list[0].id;
  sessions.value = id;
  sessions.onchange = () => {
    location.hash = sessions.value;
    location.reload();
  };
  removeBtn.onclick = async () => {
    if (confirm("Delete this recording permanently?")) {
      const r = await fetch("/sessions/" + id, { method: "DELETE" });
      if (r.ok) {
        history.replaceState(null, "", "/");
        location.reload();
      } else alert("Delete failed");
    }
  };
  const { events, duration } = await get("/sessions/" + id);
  count.textContent = events.length + " EVENTS";
  const player = new rrweb.Replayer(events, {
    root: stage,
    showWarning: false,
    mouseTail: false,
  });
  function fit() {
    const { width, height } = events[0].data;
    player.wrapper.style.transform =
      "scale(" +
      Math.min(stage.clientWidth / width, stage.clientHeight / height) +
      ")";
  }
  stage.style.display = "flex";
  stage.style.justifyContent = "center";
  stage.style.alignItems = "center";
  player.wrapper.style.flexShrink = 0;
  new ResizeObserver(fit).observe(stage);
  seek.max = duration;
  let playing = false;
  const seconds = (t) => (t / 1000).toFixed(1) + "s";
  const markers = [];
  function update(t) {
    seek.value = t;
    clock.textContent = seconds(t) + " / " + seconds(duration);
    const current = markers.findLast((m) => m.t <= t);
    for (const m of markers) m.button.classList.toggle("active", m === current);
  }
  function pause(t) {
    playing = false;
    play.textContent = "Play";
    player.pause(t);
    update(t);
  }
  for (const event of events.filter(
    (e) => e.type === 5 && ["step", "network"].includes(e.data.tag),
  )) {
    const t = event.timestamp - events[0].timestamp;
    const button = document.createElement("button");
    const data = event.data.payload;
    if (event.data.tag === "network") {
      button.className = "network";
      button.textContent = seconds(t) + " · " + data.method + " " + data.label;
      const detail = document.createElement("span");
      detail.textContent =
        (data.status || "No status") + "  ·  " + data.ms + " ms";
      detail.className = data.status >= 400 || !data.status ? "error" : "ok";
      button.append(detail);
    } else button.textContent = seconds(t) + " · " + data;
    button.onclick = () => pause(Math.min(duration, t + 1));
    steps.append(button);
    if (event.data.tag === "network" && data.trace) {
      const panel = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = "Gateway · " + data.trace.gatewayMs + " ms · Stack";
      const stack = document.createElement("pre");
      stack.textContent =
        "Trace " +
        data.trace.id +
        "\n" +
        (data.trace.frames || [])
          .map((frame) => frame.replace("@", " · trace.js:"))
          .join("\n");
      panel.append(summary, stack);
      steps.append(panel);
    }
    markers.push({ t, button });
  }
  seek.oninput = () => pause(+seek.value);
  play.onclick = () => {
    if (playing) return pause(+seek.value);
    playing = true;
    play.textContent = "Pause";
    player.play(+seek.value >= duration ? 0 : +seek.value);
  };
  player.on("finish", () => {
    playing = false;
    play.textContent = "Play";
    update(duration);
  });
  setInterval(() => {
    if (playing) update(Math.min(duration, player.getCurrentTime()));
  }, 40);
  let rate = 1;
  speed.onclick = () => {
    rate = rate === 2 ? 0.5 : rate * 2;
    player.setConfig({ speed: rate });
    speed.textContent = rate + "×";
  };
  pause(0);
}
