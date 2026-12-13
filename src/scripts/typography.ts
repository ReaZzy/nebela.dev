import { breakLines, prepare, type Line, type Prepared, type Run } from "fast-justify";

const selector = [
  "main h1",
  "main p:not(.dates, .stamp)",
  ".prose li",
  ".cv main li",
  ".series-grid strong",
  ".album strong",
].join(",");

const stretch = 0.55;
const measurements = new WeakMap<HTMLElement, { key: string; prepared: Prepared }>();

function font(style: CSSStyleDeclaration) {
  return `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
}

// Leave hard breaks, nested lists, code and other complex markup to the browser.
function supported(node: ChildNode): node is Text | HTMLElement {
  if (node instanceof Text) return true;
  return (
    node instanceof HTMLElement &&
    ((!node.childElementCount && node.matches("a:not([role]), strong, em")) ||
      node.matches("sup:has(> a[role=doc-noteref])")) &&
    /^\S+(?: \S+)*$/u.test(node.textContent ?? "")
  );
}

function runs(nodes: (Text | HTMLElement)[]): Run<string | number>[] {
  return nodes.map((node, i) => {
    const text = node.textContent ?? "";
    if (node instanceof Text) {
      // Bind articles and the last pair only while measuring. The offsets and
      // original spaces (including on the clipboard) stay intact.
      const copy = text.replace(/\b([Aa]n?|I) (?=\S)/gu, "$1\u00a0");
      return {
        text: i === nodes.length - 1 ? copy.replace(/(\S) (\S+\s*)$/u, "$1\u00a0$2") : copy,
      };
    }
    // The superscript includes the padding of the link inside it.
    const style = node.matches("sup")
      ? node.getBoundingClientRect().width
      : font(getComputedStyle(node));
    return { kind: "unbreakable", text, style };
  });
}

// Changing the column width doesn't change the widths of its words.
function measure(
  element: HTMLElement,
  parts: Run<string | number>[],
  face: string,
  tracking: number,
  context: CanvasRenderingContext2D
) {
  const key = JSON.stringify([face, tracking, parts]);
  const cached = measurements.get(element);
  if (cached?.key === key) return cached.prepared;
  let currentFont = "";
  const prepared = prepare(parts, (word, runFont) => {
    if (typeof runFont === "number") return runFont;
    const next = runFont ?? face;
    if (next !== currentFont) {
      context.font = next;
      currentFont = next;
      context.letterSpacing = tracking + "px";
    }
    return context.measureText(word).width;
  });
  measurements.set(element, { key, prepared });
  return prepared;
}

function lineBounds({ starts, words }: Prepared, line: Line) {
  return {
    start: starts![line.start] + (line.startOffset ?? 0),
    end: starts![line.end - 1] + (line.endOffset ?? words[line.end - 1].length),
  };
}

// A different break in a large headline moves whole words even if the box
// stays the same height. Check each proposed line against the painted text.
function fitsCover(nodes: ChildNode[], prepared: Prepared, lines: Line[]) {
  const [text] = nodes;
  if (nodes.length !== 1 || !(text instanceof Text)) return false;
  const range = new Range();
  return lines.every((line) => {
    const { start, end } = lineBounds(prepared, line);
    range.setStart(text, start);
    range.setEnd(text, end);
    return range.getClientRects().length === 1;
  });
}

// Use the original nodes for links and emphasis, including their IDs and event
// handlers. Preserve spaces between lines and author-supplied hyphens exactly.
function render(
  nodes: ChildNode[],
  prepared: Prepared,
  lines: Line[],
  tracking: number,
  display: boolean
) {
  const { space } = prepared;
  const text = nodes.map((node) => node.textContent).join("");
  const fragment = document.createDocumentFragment();
  let offset = 0;
  for (const line of lines) {
    const { start, end } = lineBounds(prepared, line);
    if (start > offset) fragment.append(text.slice(offset, start));

    const span = document.createElement("span");
    span.className = "type-line";
    // Let loose lines finish slightly short. Never space out a display face.
    if (line.letterSpacing < 0 || (!display && (line.wordSpacing || line.letterSpacing))) {
      span.style.setProperty(
        "--space",
        Math.min(space * stretch, line.wordSpacing).toFixed(3) + "px"
      );
      span.style.setProperty("--tracking", (tracking + line.letterSpacing).toFixed(3) + "px");
    }
    let index = 0;
    for (const node of nodes) {
      const next = index + (node.textContent?.length ?? 0);
      if (next > start && index < end) {
        span.append(
          node instanceof Text ? node.data.slice(Math.max(0, start - index), end - index) : node
        );
      }
      index = next;
    }
    fragment.append(span);
    offset = end;
  }
  if (offset < text.length) fragment.append(text.slice(offset));
  return fragment;
}

function layout(element: HTMLElement, width: number, context: CanvasRenderingContext2D) {
  const style = getComputedStyle(element);
  const size = parseFloat(style.fontSize);
  const height = element.getBoundingClientRect().height;
  const count = Math.round(height / parseFloat(style.lineHeight));
  const tracking = parseFloat(style.letterSpacing) || 0;
  if (
    !Number.isFinite(count) ||
    count < 2 ||
    width < size * 6 ||
    style.direction !== "ltr" ||
    tracking > 0 ||
    parseFloat(style.wordSpacing)
  )
    return;

  const nodes = [...element.childNodes];
  if (!nodes.every(supported)) return;
  const prepared = measure(element, runs(nodes), font(style), tracking, context);
  const display = element.matches("h1, strong, figcaption p, .read p");

  // Preserve the native line count and leave room for subpixel differences
  // between the canvas and browser font shapers.
  const { lines } = breakLines(prepared, width - size * 0.13, {
    lineCount: count,
    hangPunctuation: 0,
    hangQuotes: 0,
    letterSpacing: size * 0.012,
    lastLineFill: 0.48,
    stretch,
    shrink: 0.22,
  });
  const last = lines.at(-1);
  if (!last || lines.length !== count || lines.some((line) => line.residual < -0.01)) return;
  const cover = element.matches(".read h1, .read p");
  if (cover && (lines.some((line) => line.letterSpacing < 0) || !fitsCover(nodes, prepared, lines)))
    return;
  const short = !cover && last.naturalWidth < width * (display ? 0.46 : 0.32);

  return {
    element,
    height,
    apply() {
      if (short && count <= 5) element.dataset.typeset = "balance";
      else {
        element.replaceChildren(render(nodes, prepared, lines, tracking, display));
        element.dataset.typeset = "lines";
      }
    },
  };
}

function reset(element: HTMLElement) {
  delete element.dataset.typeset;
  const lines = element.querySelectorAll(":scope > .type-line");
  if (!lines.length) return;
  for (const line of lines) line.replaceWith(...line.childNodes);
  element.normalize();
}

function startTypography() {
  const context = document.createElement("canvas").getContext("2d");
  if (!context || !("letterSpacing" in context) || !("ResizeObserver" in window)) return;
  const sizes = new WeakMap<HTMLElement, string>();
  const pending = new Map<HTMLElement, number>();
  let frame = 0;
  let resizing = false;
  const schedule = () => {
    if (!pending.size || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const selection = document.getSelection();
      const ready = [...pending].filter(([element]) => {
        // Leave focused links and active selections alone across rotation or zoom.
        if (
          element.contains(document.activeElement) ||
          (selection && !selection.isCollapsed && selection.containsNode(element, true))
        ) {
          delete element.dataset.typeset;
          return false;
        }
        reset(element);
        return true;
      });

      // During a continuous resize, native text can wrap immediately. Let the
      // column settle for one frame before measuring its new line count.
      if (resizing) {
        resizing = false;
        if (ready.length) schedule();
        return;
      }
      for (const [element] of ready) pending.delete(element);

      // Batch reads and writes across the page, including newly visible captions.
      const plans = ready
        .map(([element, width]) => layout(element, width, context))
        .filter((plan) => plan !== undefined);
      for (const plan of plans) plan.apply();
      const missed = plans.filter(
        ({ element, height }) =>
          Math.abs(element.getBoundingClientRect().height - height) > 1 ||
          element.scrollWidth > element.clientWidth + 1
      );
      for (const { element } of missed) reset(element);
    });
  };
  const observer = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      if (!(target instanceof HTMLElement)) continue;
      if (!contentRect.width) {
        // A gallery frame can be hidden again before its layout runs.
        if (pending.delete(target)) sizes.delete(target);
        continue;
      }
      const style = getComputedStyle(target);
      const key = [
        contentRect.width,
        font(style),
        style.lineHeight,
        style.letterSpacing,
        style.wordSpacing,
      ].join("/");
      if (sizes.get(target) === key) continue;
      if (sizes.has(target)) resizing = true;
      sizes.set(target, key);
      pending.set(target, contentRect.width);
    }
    schedule();
  });
  for (const element of document.querySelectorAll<HTMLElement>(selector)) {
    if (!element.textContent?.trim().includes(" ")) continue;
    if (![...element.childNodes].some((node) => node instanceof Text && node.data.trim())) continue;
    observer.observe(element);
  }
  // Let stale lines wrap immediately on rotation. Changing layout inside
  // ResizeObserver itself would trigger a second delivery in WebKit.
  window.addEventListener("resize", () => {
    const lines = document.querySelectorAll<HTMLElement>('[data-typeset="lines"]');
    const overflowing = [...lines].filter((el) => el.scrollWidth > el.clientWidth + 1);
    for (const element of overflowing) delete element.dataset.typeset;
  });
  document.addEventListener("selectionchange", schedule);
  document.addEventListener("focusout", schedule);
}

document.fonts.ready.then(startTypography);
