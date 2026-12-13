// Soften only edges that have more content beyond them. Fade the last
// partial row, never a keyboard target, then remove the mask at either end.
function softenEdges(list) {
  function measure() {
    const room = list.scrollHeight - list.clientHeight;
    if (
      room <= 1 ||
      !list.clientHeight ||
      !["auto", "scroll"].includes(getComputedStyle(list).overflowY)
    ) {
      list.removeAttribute("data-soft-edges");
      return;
    }
    const depth = Math.min(37, list.clientHeight * 0.19);
    // scrollHeight and clientHeight are rounded. scrollTop can retain fractions.
    let top = list.scrollTop <= 1 ? 0 : Math.min(depth, list.scrollTop);
    const remaining = room - list.scrollTop;
    let bottom = remaining <= 1 ? 0 : Math.min(depth, remaining);
    const focus = list.querySelector(":focus-visible");
    if (focus) {
      const row = focus.getBoundingClientRect();
      const bounds = list.getBoundingClientRect();
      top = Math.min(top, row.top - bounds.top - 3);
      bottom = Math.min(bottom, bounds.bottom - row.bottom - 3);
    }
    list.style.setProperty("--fade-top", Math.max(0, top) + "px");
    list.style.setProperty("--fade-bottom", Math.max(0, bottom) + "px");
    list.toggleAttribute("data-soft-edges", true);
  }
  const size = new ResizeObserver(measure);
  function watchContent() {
    size.disconnect();
    size.observe(list);
    for (const child of list.children) size.observe(child);
    // ResizeObserver measures after layout. Reading the list here would
    // synchronously lay out even the hidden reader during startup.
  }
  new MutationObserver(watchContent).observe(list, { childList: true });
  for (const event of ["scroll", "focusin", "focusout"]) list.addEventListener(event, measure);
  watchContent();
}
for (const list of document.querySelectorAll(
  "#photoIndex, #edition .left, #edition .left > .outline, #edition .downloads"
))
  softenEdges(list);
