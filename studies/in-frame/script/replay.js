let cancelReplay = () => {};
function replayOpening() {
  cancelReplay();
  if (!isUp() || isPaused) return;
  if (reel) stopReel();
  if (editing) cancelTyping(false);
  hideTip();
  if (!closeup && !handoff) {
    window.replayBoot();
    return;
  }
  const controller = new AbortController();
  const start = performance.now();
  let frame;
  cancelReplay = () => {
    controller.abort();
    cancelAnimationFrame(frame);
    cancelReplay = () => {};
  };
  for (const name of ["pointerdown", "keydown", "wheel", "pagehide", "visibilitychange"]) {
    window.addEventListener(name, cancelReplay, {
      capture: true,
      passive: true,
      signal: controller.signal,
    });
  }
  function waitForHome(now) {
    if (!isUp() || isPaused || now - start > 1800) return cancelReplay();
    if (closeup) switchSize(false);
    if (!closeup && !handoff) {
      cancelReplay();
      window.replayBoot();
      return;
    }
    frame = requestAnimationFrame(waitForHome);
  }
  frame = requestAnimationFrame(waitForHome);
}
document.addEventListener("keydown", (e) => {
  if (
    e.defaultPrevented ||
    !isUp() ||
    e.repeat ||
    e.isComposing ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.target.matches("input,textarea,select") ||
    e.target !== vista ||
    e.key.toLowerCase() !== "r"
  )
    return;
  e.preventDefault();
  replayOpening();
});
