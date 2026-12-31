import { randomUUID } from "node:crypto";

async function gateway(retry) {
  await new Promise((resolve) => setTimeout(resolve, 800));
  if (retry) throw new Error("Duplicate order");
  throw new Error("Gateway timeout");
}

export async function checkout(res, retry) {
  const start = performance.now();
  try {
    await gateway(retry);
  } catch (error) {
    // Only the synthetic checkout sends frames. Discard paths and messages.
    const frames = error.stack
      .split("\n")
      .slice(1)
      .map((line) =>
        line.match(/at (?:async )?(gateway|checkout) .*trace\.js:(\d+):/),
      )
      .filter(Boolean)
      .map((match) => match[1] + "@" + match[2]);
    res.setHeader("X-Timefold-Trace", randomUUID());
    res.setHeader(
      "Server-Timing",
      "gateway;dur=" + Math.round(performance.now() - start),
    );
    res.setHeader("X-Timefold-Frames", frames.join(","));
    return retry
      ? [409, "Duplicate order detected · 2 orders"]
      : [504, "Gateway timeout. Please retry."];
  }
}
