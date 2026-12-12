function installBookmark() {
  const art = $("#reading"),
    button = $("#remember"),
    back = $("#revisit"),
    example = $(".sample"),
    report = $("#markStatus");
  const key = "nebela.hand/2026-01-16/place-v1";
  const bucket = document.createElement("div");
  bucket.setAttribute("aria-hidden", "true");
  bucket.id = "inkLines";
  const nodes = [],
    walker = document.createTreeWalker(art, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode()) !== null) {
    if (
      node.nodeValue.trim() &&
      node.parentElement.closest("h2,h3,h4,p,li,pre") &&
      !node.parentElement.closest("header,footer,figure")
    )
      nodes.push(node);
  }
  art.append(bucket);
  let saved = null,
    selection = null,
    segments = [],
    offset = 0;
  const normalize = (a) => a.replace(/\s+/g, " ").trim();
  function unpack(pair) {
    if (
      !Array.isArray(pair) ||
      pair.length !== 4 ||
      !pair.every((v) => Number.isSafeInteger(v) && v >= 0)
    )
      return;
    const [a, b, c, d] = pair;
    if (!nodes[a] || !nodes[c] || a > c || b > nodes[a].length || d > nodes[c].length) return;
    const range = new Range();
    range.setStart(nodes[a], b);
    range.setEnd(nodes[c], d);
    if (!range.collapsed && normalize(range.toString())) return range;
  }
  try {
    const item = JSON.parse(localStorage.getItem(key));
    if (unpack(item)) saved = item;
  } catch {}
  function selected() {
    const s = window.getSelection();
    if (!s || !s.rangeCount || s.isCollapsed) return null;
    let r = s.getRangeAt(0);
    if (!art.contains(r.startContainer) || !art.contains(r.endContainer)) return null;
    let a = nodes.findIndex((n) => r.intersectsNode(n));
    if (a < 0) return null;
    let c = a;
    while (nodes[c + 1] && r.intersectsNode(nodes[c + 1])) c++;
    let b = r.startContainer === nodes[a] ? r.startOffset : 0,
      d = r.endContainer === nodes[c] ? r.endOffset : nodes[c].length;
    const val = [a, b, c, d];
    return unpack(val) ? val : null;
  }
  function firstVisible() {
    const top = reader.getBoundingClientRect().top + 3;
    const hit = new Range();
    let ret = null,
      y = 0,
      last = null;
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      hit.selectNodeContents(el);
      const box = hit.getBoundingClientRect();
      if (box.bottom < top) {
        last = [i, 0, i, el.length];
        continue;
      }
      for (const match of el.nodeValue.matchAll(/\S+/g)) {
        const start = match.index,
          end = start + match[0].length;
        hit.setStart(el, start);
        hit.setEnd(el, end);
        const b = hit.getBoundingClientRect();
        if (b.top < top - 1 || b.width < 1) continue;
        if (ret && Math.abs(b.top - y) > 4) return ret;
        if (!ret) {
          ret = [i, start, i, end];
          y = b.top;
        }
        ret[2] = i;
        ret[3] = end;
      }
    }
    return ret || last || [0, 0, 0, nodes[0].length];
  }
  function sample() {
    const range = unpack(saved);
    settings.writing.copy = range ? normalize(range.toString()) + "   " : lettering;
    example.hidden = !!range;
    back.hidden = !range;
    if (range) {
      const full = normalize(range.toString());
      const rest = nodes[saved[2]].nodeValue.slice(saved[3]).trim();
      const short =
        full.length > 90
          ? full.slice(0, 87).replace(/\s+\S*$/, "") + "…"
          : full + (rest && !/[?!.…]$/.test(full) ? "…" : "");
      $("#words").textContent = short;
      back.title = "Return to “" + short + "”";
    }
  }
  function updateLabel() {
    const r = reader.getBoundingClientRect();
    const ref = segments[0],
      inView =
        ref &&
        ref.y + offset > reader.scrollTop + 1 &&
        ref.y + offset < reader.scrollTop + r.height + 2;
    const mode = selection ? "custom" : inView ? "remove" : "first";
    if (button.dataset.action === mode) return;
    button.dataset.action = mode;
    $("span", button).textContent =
      mode === "remove" ? "Clear mark" : mode === "custom" ? "Mark text" : "Mark place";
    button.title =
      mode === "remove"
        ? "Remove this underline"
        : mode === "custom"
          ? "Save the selected words"
          : "Mark the first visible line or select a passage first";
  }
  function lines() {
    const ranges = [],
      rect = art.getBoundingClientRect();
    if (!saved || !rect.width) return ranges;
    const [a, b, c, d] = saved;
    for (let i = a; i <= c; i++) {
      const r = new Range();
      r.setStart(nodes[i], i === a ? b : 0);
      r.setEnd(nodes[i], i === c ? d : nodes[i].length);
      for (const box of r.getClientRects()) {
        if (box.width < 0.9 || box.height < 1) continue;
        const x = box.left - rect.left,
          y = box.bottom - rect.top;
        const prev = ranges.at(-1);
        if (prev && Math.abs(y - prev.y) < 5 && x - prev.end < 10) {
          prev.end = Math.max(prev.end, x + box.width);
          continue;
        }
        ranges.push({ x, y, h: box.height, end: x + box.width });
      }
    }
    offset = rect.top - reader.getBoundingClientRect().top + reader.scrollTop;
    return ranges;
  }
  function render(draw = false) {
    if (sheet.dataset.page !== "essay") return;
    segments = lines();
    const svgNS = "http://www.w3.org/2000/svg";
    bucket.replaceChildren();
    segments.forEach((v, i) => {
      const svg = document.createElementNS(svgNS, "svg"),
        path = document.createElementNS(svgNS, "path");
      svg.setAttribute("viewBox", "0 0 260 10");
      svg.setAttribute("preserveAspectRatio", "none");
      svg.classList.add("wave");
      svg.style.left = v.x + "px";
      svg.style.top = v.y - 4.25 + "px";
      svg.style.width = v.end - v.x + "px";
      path.setAttribute(
        "d",
        i % 2 ? "M1 4Q68 7 125 5Q217 2 259 5" : "M1 5Q16 7 62 6C124 6 226 2 259 5"
      );
      path.setAttribute("pathLength", "1");
      svg.append(path);
      bucket.append(svg);
      if (draw && !reduced.matches && i < 14)
        svg.animate?.(
          [{ clipPath: "inset(-4px 100% -4px -4px)" }, { clipPath: "inset(-4px -4px)" }],
          {
            duration: Math.max(64, 239 / segments.length),
            delay: i * Math.min(92, 247 / segments.length),
            fill: "backwards",
            easing: "ease-out",
          }
        );
    });
    updateLabel();
  }
  function save() {
    saved = selection || selected() || (button.dataset.action === "remove" ? null : firstVisible());
    try {
      if (saved) localStorage.setItem(key, JSON.stringify(saved));
      else localStorage.removeItem(key);
    } catch {}
    selection = null;
    window.getSelection()?.removeAllRanges();
    sample();
    render(true);
    report.textContent = saved
      ? "Underlined. Use Revisit on the writing page to return here."
      : "Underline removed.";
  }
  const change = () => {
    if (sheet.dataset.page !== "essay") return;
    selection = selected();
    updateLabel();
  };
  document.addEventListener("selectionchange", change);
  button.addEventListener("pointerdown", (e) => {
    if (selected() && e.button === 0) e.preventDefault();
  });
  button.addEventListener("click", save);
  reader.addEventListener("scroll", updateLabel, { passive: true });
  const reset = () => render(false);
  new ResizeObserver(reset).observe(art);
  document.fonts.ready.then(reset);
  $$("#reading img").forEach((el) => el.addEventListener("load", reset));
  sample();
  function open(jump) {
    selection = null;
    render(jump);
    if (!jump || !segments.length) return;
    const node = nodes[saved[0]].parentElement.closest("p,li,h2,h3,h4,pre");
    if (node) {
      node.tabIndex = -1;
      node.focus({ preventScroll: true });
      node.addEventListener("blur", () => node.removeAttribute("tabindex"), { once: true });
    }
    reader.scrollTop =
      offset + segments[0].y - segments[0].h - Math.min(reader.clientHeight * 0.2, 124);
    updateLabel();
  }
  return { open };
}
