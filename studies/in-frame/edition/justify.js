import { prepare, breakLines, getLineText } from "fast-justify";

// Keep the original links, including their focus and native fragment targets.
export function typeset(prose) {
  const marker = "\uE000";
  const paragraphs = [...prose.querySelectorAll(":scope > p")]
    .filter((p) => !p.querySelector(":scope > :not(sup)") && p.textContent.length > 100)
    .map((p) => ({
      p,
      nodes: [...p.childNodes],
      text: [...p.childNodes].map((n) => (n.nodeType === 3 ? n.data : marker)).join(""),
      refs: [...p.children],
    }));
  const probe = document.createElement("span");
  probe.className = "measure";
  probe.setAttribute("aria-hidden", "true");
  let previous;
  function fit() {
    const width = parseFloat(getComputedStyle(prose).width);
    if (!width || !paragraphs.length) return;
    const style = getComputedStyle(prose);
    const em = parseFloat(style.fontSize);
    const key = [width, style.font, style.letterSpacing, style.wordSpacing].join("/");
    if (previous === key) return;
    previous = key;
    const focus = document.activeElement;
    for (const { p, nodes } of paragraphs) p.replaceChildren(...nodes);
    if (prose.contains(focus)) focus.focus({ preventScroll: true });
    if (
      width / em < 24 ||
      parseFloat(style.wordSpacing) ||
      Math.abs(parseFloat(style.letterSpacing)) > 0.02 * em
    )
      return;

    // Batch the font measurements so variable font axes match the actual page.
    const samples = new Map();
    function collect(text) {
      if (!samples.has(text)) {
        const sample = document.createElement("span");
        sample.textContent = text;
        probe.append(sample);
        samples.set(text, sample);
      }
      return 1;
    }
    collect(marker);
    for (const { text } of paragraphs) prepare(text, collect);
    prose.append(probe);
    const widths = new Map(
      [...samples].map(([word, span]) => [word, span.getBoundingClientRect().width])
    );
    probe.remove();
    probe.replaceChildren();
    const layouts = paragraphs.map(({ text, refs }) => {
      const extra = refs[0]?.getBoundingClientRect().width || 0;
      const prepared = prepare(
        text,
        (word) => widths.get(word) + (word.includes(marker) ? extra - widths.get(marker) : 0)
      );
      const { lines } = breakLines(prepared, width, {
        letterSpacing: 0.012 * em,
        hangPunctuation: 0.55,
        lastLineFill: 0.3,
      });
      if (
        lines.length < 3 ||
        lines.some(
          (l) => Math.abs(l.wordSpacing) > 0.21 * em || (Math.abs(l.residual) > 1 && !l.isLast)
        )
      )
        return;
      const layout = lines.map((line) => ({ ...line, text: getLineText(prepared, line) }));
      // Reject a generated break before closing punctuation or a separator.
      if (layout.some(({ text }) => /^[.,!?;:…—–·&/\p{Pe}\p{Pf}]/u.test(text))) return;
      // Leave unusual whitespace and generated breaks to the browser.
      if (
        layout.map((l) => l.text + (!l.isLast && l.endOffset == null ? " " : "")).join("") === text
      )
        return layout;
    });
    const fitted = [];
    paragraphs.forEach(({ p, refs }, i) => {
      const lines = layouts[i];
      if (!lines) return;
      let ref = 0;
      const fragment = document.createDocumentFragment();
      for (const line of lines) {
        const span = document.createElement("span");
        span.className = "set-line";
        span.style.setProperty("--word", line.wordSpacing + "px");
        span.style.setProperty("--letter", line.letterSpacing + "px");
        span.style.setProperty("--hang", -line.startHang + "px");
        line.text.split(marker).forEach((part, j) => {
          if (j) span.append(refs[ref++]);
          span.append(part);
        });
        fragment.append(span);
        if (!line.isLast) fitted.push({ span, line });
        if (!line.isLast && line.endOffset == null) fragment.append(" ");
      }
      p.replaceChildren(fragment);
    });
    // Kerning across spaces and fractional glyph advances vary by engine.
    // Read every finished line before applying the small optical corrections.
    const range = document.createRange();
    const corrections = fitted.map(({ span, line }) => {
      range.selectNodeContents(span);
      const delta = width + line.startHang + line.endHang - range.getBoundingClientRect().width;
      return delta / Math.max(1, line.text.split(" ").length - 1);
    });
    fitted.forEach(({ span, line }, i) => {
      if (Math.abs(corrections[i]) < 1)
        span.style.setProperty("--word", line.wordSpacing + corrections[i] + "px");
    });
    if (prose.contains(focus)) focus.focus({ preventScroll: true });
  }
  document.fonts.ready.then(() => {
    // Reflow outside the observer callback because fitting can change paragraph height.
    new ResizeObserver(() => requestAnimationFrame(fit)).observe(prose);
    fit();
  });
}
