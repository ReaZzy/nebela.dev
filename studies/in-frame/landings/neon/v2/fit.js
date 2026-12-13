// The narrow layouts give the writing as many rows as it needs and the
// remaining space to the photographs. Retain a usable photo target for a
// long title. At wide widths the article has its own fixed grid cell.
function fitNeon(writing, signal) {
  const title = writing.querySelector("#writingTitle");
  const box = title.parentElement;
  const frame = writing.querySelector(".n1-slits,.n2-gate,.n3-stack");
  const siblings = Array.from(box.children);
  function fit() {
    if (signal.aborted || !writing.clientWidth || !writing.clientHeight) return;
    title.style.removeProperty("font-size");
    const start = parseFloat(getComputedStyle(title).fontSize);
    const reserved = Math.min(115, writing.clientHeight * 0.245);
    function fits() {
      const area = box.getBoundingClientRect();
      if (frame && frame.clientHeight < reserved) return false;
      if (title.scrollWidth > title.clientWidth + 1) return false;
      for (const el of siblings) {
        const rect = el.getBoundingClientRect();
        if (rect.height && (rect.top < area.top - 1 || rect.bottom > area.bottom + 1)) return false;
      }
      return true;
    }
    if (fits()) return;
    let lo = Math.min(14, start),
      hi = start;
    while (hi - lo > 0.3) {
      const mid = (lo + hi) / 2;
      title.style.fontSize = mid + "px";
      if (fits()) lo = mid;
      else hi = mid;
    }
    title.style.fontSize = lo + "px";
  }
  const observer = new ResizeObserver(fit);
  observer.observe(writing);
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  writing.addEventListener("titlechange", fit, { signal });
  writing.addEventListener("photochange", fit, { signal });
  document.fonts.ready.then(fit);
  fit();
}
