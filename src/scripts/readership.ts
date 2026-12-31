import { sourceFor, type Metric } from "../lib/readership";

// One counter per document, including when the back/forward cache restores it.
// No cookies, persistent IDs or raw referrers.
export function trackReading(slug: string) {
  if (
    navigator.doNotTrack === "1" ||
    ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)
  )
    return;
  let last = performance.now();
  let idleAt = last + 60_000;
  let active = 0;
  let visible = !document.hidden;
  let atEnd = false;
  const sent = new Set<Metric>();

  function send(event: Metric) {
    if (sent.has(event)) return;
    sent.add(event);
    // A lost acknowledgement is ambiguous. Never replay aggregate increments.
    void fetch("/api/read", {
      method: "POST",
      credentials: "omit",
      mode: "same-origin",
      // Send only the site origin. An empty referrer also strips Origin in WebKit.
      referrerPolicy: "origin",
      redirect: "error",
      cache: "no-store",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        event === "opens"
          ? { slug, event, source: sourceFor(new URL(location.href), document.referrer) }
          : { slug, event }
      ),
    }).catch(() => {});
  }

  function tick() {
    const now = performance.now();
    if (visible) {
      active += Math.max(0, Math.min(now, idleAt) - last);
      send("opens");
      if (active >= 30_000) send("started");
      if (active >= 180_000 && atEnd && sent.has("halfway")) send("finished");
    }
    last = now;
  }

  function interact() {
    tick();
    idleAt = last + 60_000;
  }
  function pause() {
    tick();
    visible = false;
  }
  function resume() {
    if (document.hidden || visible) return;
    visible = true;
    last = performance.now();
    interact();
  }
  for (const name of ["scroll", "pointerdown", "keydown", "wheel", "touchmove"])
    window.addEventListener(name, interact, { passive: true });
  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : resume()));
  window.addEventListener("pagehide", pause);
  window.addEventListener("pageshow", resume);
  document.addEventListener("click", (e) => {
    const link =
      e.target instanceof Element && e.target.closest<HTMLAnchorElement>(".formats a[download]");
    if (!link || e.defaultPrevented || !visible) return;
    tick();
    if (link.type === "application/pdf") send("pdf");
    if (link.type === "application/epub+zip") send("epub");
  });
  document.addEventListener("markdown-copied", () => {
    if (sent.has("opens")) {
      tick();
      send("markdown");
    }
  });
  tick();
  window.setInterval(tick, 5000);
  return (fraction: number) => {
    if (!visible) return;
    // Skip direct jumps to Notes and require a visit to the middle of the story.
    atEnd = fraction >= 0.9 && !/^#(?:note-\d+|footnotes)$/.test(location.hash);
    if (fraction >= 0.5 && fraction < 0.9 && !sent.has("halfway")) {
      tick();
      send("halfway");
    }
    if (atEnd && active >= 180_000) tick();
  };
}
