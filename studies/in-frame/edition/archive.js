// The desk is a second impression of the selected negative. It uses the same
// mask, single-scale projection and letterpress as the landing page.
function installDesk({ place, coverView, text, paused, pause }) {
  const page = document.getElementById("all-writing");
  const find = (selector) => page.querySelector(selector);
  const desk = find(".desk");
  const ink = find(".impression");
  const writer = find(".typist");
  const key = find(".stop-typing");
  // A line of type and a chimney are the only moving parts of the
  // photograph. Give each a small local canvas, independent of screen size.
  const textInk = find(".weather").getContext("2d");
  const smoke = find(".chimney").getContext("2d");
  function position(ctx, x, y, width, height) {
    const dpi = Math.min(devicePixelRatio || 1, 2);
    const el = ctx.canvas;
    el.width = Math.ceil(width * dpi);
    el.height = Math.ceil(height * dpi);
    el.style.cssText =
      "left:" +
      Math.floor(x) +
      "px;top:" +
      Math.floor(y) +
      "px;width:" +
      width +
      "px;height:" +
      height +
      "px";
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    ctx.font = "540 11px GMono, monospace";
    ctx.textAlign = "center";
  }
  const script = text.trim().replace(/\s+/g, " ");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const moving = () => !paused() && !motion.matches;
  let clock = 0,
    last = 0,
    frame = 0,
    stage,
    visible = true;
  let pending;
  const lines = script.match(/\S.{0,23}(?=\s|$)|\S+/g);
  let passage;
  function readLine(index) {
    const text = lines[index % lines.length];
    const strikes = [];
    let next = 0.54;
    for (let i = 0; i < text.length; i++) {
      strikes.push(next);
      next += keyDelay(text[i], i + index);
    }
    return { index, text, strikes, end: next };
  }
  // Keep the title transition responsive while the print is being prepared.
  const yieldToPage = () => new Promise((resolve) => requestAnimationFrame(resolve));
  desk.hidden = false;

  // In the single-file edition, reuse the reader's embedded downloads.
  const reader = document.getElementById("edition");
  if (reader) {
    for (const link of page.querySelectorAll(".formats a")) {
      const ext = link.download.slice(link.download.lastIndexOf("."));
      link.href = reader.querySelector('a[download$="' + ext + '"]').getAttribute("href");
    }
  }

  // Find a seat wide enough for the folded legs and the laptop.
  function seat(feet, w, h, size, clear) {
    let x = Math.round(w * 0.23);
    const r = Math.round(size * 0.26);
    let best = Infinity;
    for (let i = (size * 0.6) | 0; i < w * 0.54; i += 2) {
      const tilt = Math.abs(feet[i - r] - feet[i]) + Math.abs(feet[i + r] - feet[i]);
      const space = Math.max(0, clear + size - feet[i]) + Math.max(0, feet[i] - h + 25);
      const cost = tilt + space * 6 + Math.abs(i - w * 0.23) * 0.085;
      if (cost < best) {
        x = i;
        best = cost;
      }
    }
    return x;
  }

  // Keep the selected print on screen while the wider desk is typeset. The
  // hidden cover can lend us its canvas, so no bitmap copy or decode is needed.
  let borrowed;
  function returnPrint(loan = borrowed) {
    if (!loan || borrowed !== loan) return;
    borrowed = null;
    const { print, home, layer } = loan;
    for (const motion of layer.getAnimations()) motion.cancel();
    if (!home.firstChild) home.append(print);
    layer.remove();
  }
  function carry(view) {
    if (borrowed || stage || !page.hasAttribute("data-from-cover") || !moving()) return;
    const cover = coverView?.();
    if (!cover || cover.pic !== view.pic || !cover.print.isConnected || cover.W !== view.W) return;
    const { print } = cover;
    const layer = document.createElement("div");
    layer.className = "carried";
    layer.setAttribute("aria-hidden", "true");
    // Start the new print in registration with the old one. Only the new
    // layer moves and it must always reach both edges and the page foot.
    const sx = cover.toX(view.fromX(0));
    const zoom = Math.max(1, (cover.toX(view.fromX(view.W)) - sx) / cover.W);
    const dx = clamp(sx, view.W * (1 - zoom), 0);
    const dy = Math.max(0, cover.toY(view.fromY(view.H)) - cover.H);
    const start = `translate(${dx}px, ${dy}px) scale(${zoom})`;
    borrowed = { print, home: print.parentNode, layer, start };
    layer.append(print);
    ink.before(layer);
  }
  async function develop() {
    if (page.hidden) return;
    const cfg = place();
    const photo = document.getElementById("p" + cfg.id);
    const mask = document.getElementById("cut-" + cfg.id);
    const w = desk.clientWidth,
      h = desk.clientHeight,
      size = writer.offsetWidth;
    if (!w || !h || !photo || !mask) return;
    if (pending && pending.photo !== photo) pending = null;
    if (stage && stage.view.pic !== photo) {
      ink.replaceChildren();
      textInk.clearRect(0, 0, 184, 212);
      smoke.clearRect(0, 0, 108, 116);
      writer.style.opacity = 0;
      stage = null;
    }
    if (requestPlate(photo, sync)) return;
    for (const img of [photo, mask]) {
      if (!img.complete) {
        img.addEventListener("load", sync, { once: true });
        return;
      }
      if (!img.naturalWidth) return;
    }
    const clear = -parseFloat(getComputedStyle(desk).marginTop);
    const strip = h - clear;
    const column = find("main").offsetWidth;
    const token = [w, h, clear, column, cfg.id, size, nightInk()].join("-");
    if (stage?.token === token) {
      pending = null;
      return;
    }
    if (pending?.token === token) return;
    const job = (pending = { token, photo });
    const [minimum, pivot, focus, near, far] = cfg.frame;
    let span = clamp(w * 1.94, minimum, 2000);
    // Keep the entire gull or leave it beyond the edge of the negative.
    if (cfg.id === "water" && span < 2000) span = Math.min(span, 1515);
    const x0 = (2000 - span) * pivot;
    const floor = clamp(focus + (strip * 0.59 * span) / w, Math.min(near, cfg.margin[2]), far);
    const view = project(cfg, photo, w, h, x0, span, floor);
    carry(view);
    // Follow the paper column at the centre, letting the margins rise.
    // The top of the original ice wall can be inside the viewport on phones.
    const top = Math.max(0, view.toY(0));
    const feather = clamp(strip * 0.32, 68, 142);
    const reach = Math.min(290, w * 0.21);
    // Use layout coordinates so the moving headline cannot affect the crop.
    const main = find("main");
    const words = [...main.querySelectorAll(".summary p, .formats, .when, h2")].map((node) => {
      const left = main.offsetLeft + node.offsetLeft;
      const bottom = main.offsetTop + node.offsetTop + node.offsetHeight;
      return {
        left,
        right: left + node.offsetWidth,
        limit: clamp(bottom - desk.offsetTop + 14, 0, clear),
      };
    });
    const bank = Float32Array.from({ length: w + 1 }, (_, i) => {
      let start = top;
      for (const { left, right, limit } of words) {
        const distance = Math.max(left - i, i - right, 0);
        start = Math.max(start, limit * (1 - phase(distance, 0, reach)));
      }
      return start;
    });
    view.strength = (px, py) => {
      const start = bank[px | 0];
      return phase(py, start, start + feather);
    };
    const rows = inkRows(view, cfg, script);
    let result;
    do {
      await yieldToPage();
      if (pending !== job) return;
      const end = performance.now() + 6;
      do result = rows.next();
      while (!result.done && performance.now() < end);
    } while (!result.done);
    pending = null;
    const { print, feet } = result.value;
    const x =
      bankPosition(cfg, view) ??
      seat(feet, w, h, size, Math.max(clear, top + feather * 0.6 - size));
    const y = feet[x];
    const facingLeft = cfg.id === "cliff";
    writer.classList.toggle("on-rocks", facingLeft);
    const house = cfg.id === "cottage";
    const spacing = 6.7;
    const edge = x + (facingLeft ? -1 : 1) * size * 0.46;
    const length = clamp(Math.floor(((facingLeft ? edge : w - edge) - 10) / spacing), 0, 25);
    const start = facingLeft ? edge - length * spacing : edge;
    const inset = Math.ceil(size * 0.66) + 16;
    position(textInk, start - 7, y - inset, 184, inset * 2);
    smoke.canvas.hidden = !house;
    if (house) position(smoke, view.toX(1631) - 79, view.toY(457) - 106, 108, 116);
    // Anticipate sharp changes in the skyline (notably a chimney) by
    // lifting the line a few letters early. Keep each glyph above the ink.
    const baseline = Float32Array.from({ length }, (_, i) => feet[Math.floor(start + i * spacing)]);
    for (let i = 1; i < length; i++) baseline[i] = Math.min(baseline[i], baseline[i - 1] + 2.5);
    for (let i = length - 2; i >= 0; i--)
      baseline[i] = Math.min(baseline[i], baseline[i + 1] + 2.5);
    stage = { token, y, view, house, size, inset, baseline, spacing };
    writer.style.left = x + "px";
    writer.style.top = y + "px";
    writer.style.opacity = 1;
    ink.replaceChildren(print);
    compose();
    play();
  }

  function play() {
    if (pending || !stage || frame || !moving() || page.hidden || !visible || document.hidden)
      return;
    if (!clock) {
      const timing = { duration: 164, easing: "cubic-bezier(.16,.76,.32,1)" };
      ink.animate(
        [
          { opacity: borrowed ? 0 : 0.46, transform: borrowed?.start || "none" },
          { opacity: 1, transform: "none" },
        ],
        timing
      );
      if (borrowed) {
        const loan = borrowed;
        const fade = loan.layer.animate(
          [{ opacity: 1 }, { opacity: 1, offset: 0.36 }, { opacity: 0 }],
          timing
        );
        const finish = () => returnPrint(loan);
        fade.finished.then(finish, finish);
      }
      writer.animate(
        [
          { opacity: 0, translate: "0 4px" },
          { opacity: 1, translate: "0 0" },
        ],
        {
          duration: 175,
          easing: "cubic-bezier(.16,.76,.32,1)",
          delay: 70,
          fill: "backwards",
        }
      );
    }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  const shoulders = find(".typist .body"),
    head = find(".nod"),
    eyes = find(".blink"),
    lid = find(".lid");
  const left = find(".typeleft"),
    right = find(".typeright"),
    hair = find(".hairTail");
  function pose(node, value) {
    if (node.getAttribute("transform") !== value) node.setAttribute("transform", value);
  }
  const turn = (node, a, x, y) => pose(node, "rotate(" + a.toFixed(2) + " " + x + " " + y + ")");
  function compose() {
    if (!stage) return;
    const { y, view, house, size, inset, baseline, spacing } = stage;
    const index = Math.floor(clock / 5.8),
      t = clock % 5.8;
    if (passage?.index !== index) passage = readLine(index);
    const { strikes, text, end } = passage;
    let count = 0;
    while (count < strikes.length && strikes[count] <= t) count++;
    // The fingers anticipate each key. Let the shoulders arrive a little
    // later, then look back across the line before starting another one.
    const strike = (hand) => {
      const i = count - 1 - ((count - 1 + hand) & 1);
      const pulse = i < 0 ? 0 : beat(t - strikes[i], -0.035, 0.008, 0.036, 0.129);
      const next = strikes[i + 2];
      return pulse - (next ? 0.24 * beat(t - next, -0.108, -0.052, -0.044, 0.018) : 0);
    };
    const l = strike(0),
      r = strike(1);
    const read = beat(t, end + 0.09, end + 0.56, Math.min(end + 1.66, 5.1), 5.72);
    const breathe = Math.sin(clock * 2.35);
    const blink = Math.max(
      beat(t, end + 0.08, end + 0.14, end + 0.17, end + 0.255),
      beat(clock % 7.8, 1.9, 1.95, 1.99, 2.07)
    );
    const follow = (count / text.length - 0.5) * 2;
    turn(shoulders, 0.84 * breathe - 3.2 * read + 0.6 * (l + r), 38, 86);
    turn(head, 2 + 1.55 * breathe + 1.5 * follow - 13 * read, 60, 41);
    turn(hair, 3 * Math.sin(clock * 2.35 - 0.4) - 5 * read, -10, 0);
    turn(left, 9 * l - 7 * read, 42, 65);
    turn(right, 10 * r - 3 * read, 55, 60);
    pose(
      eyes,
      "translate(" +
        (0.45 * follow).toFixed(2) +
        " 1) scale(1 " +
        (1 - 0.94 * blink).toFixed(2) +
        ") translate(0 -1)"
    );
    const open = phase(clock, 0.06, 0.41);
    pose(
      lid,
      "translate(83 74) matrix(1 0 " +
        ((1 - open) * 1.3).toFixed(3) +
        " " +
        (0.16 + open * 0.84).toFixed(3) +
        " 0 0) translate(-83 -74)"
    );
    const inkColor = nightInk() ? "#adefc1" : "#145b36";
    if (house) {
      smoke.clearRect(0, 0, 108, 116);
      smoke.fillStyle = inkColor;
      const cy = view.toY(457);
      for (let i = 0; i < 11; i++) {
        const letter = clock * 1.77 - i;
        const age = (i + letter - Math.floor(letter)) / 11;
        smoke.globalAlpha = 0.72 * beat(age, 0, 0.08, 0.23, 0.96);
        smoke.fillText(
          script[(Math.floor(letter) + script.length) % script.length],
          79 - age * age * 48 + Math.sin(age * 10 - clock * 1.3) * age * 13,
          101 - age * Math.min(93, cy - 10)
        );
      }
    }
    textInk.clearRect(0, 0, 184, inset * 2);
    textInk.fillStyle = inkColor;
    const sink = phase(t, end + 0.68, end + 1.28);
    for (let i = 0; i < count && i < baseline.length; i++) {
      const base = baseline[i];
      if (base < 14 || Math.abs(base - y) > size * 0.63) break;
      const contact = phase(t - strikes[i], 0, 0.092);
      textInk.globalAlpha = contact * (1 - sink) * 0.81;
      textInk.fillText(
        text[i],
        7 + i * spacing,
        inset + base - y - 5 + sink * 7 - (1 - contact) * 2
      );
    }
  }

  function tick(now) {
    frame = 0;
    if (!stage || page.hidden || !moving() || !visible || document.hidden) return;
    if (now - last >= (modest ? 30 : 15)) {
      clock += Math.min(0.06, (now - last) / 1000);
      last = now;
      compose();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    const still = !moving();
    page.toggleAttribute("data-still", still);
    key.title = still ? "Play motion" : "Pause motion";
    key.setAttribute("aria-label", key.title);
    key
      .querySelector("path")
      .setAttribute("d", still ? "M6 3L17 10L6 17Z" : "M5 4h3.5v12H5zM11.5 4H15v12h-3.5Z");
    if (still || page.hidden || document.hidden || !visible) {
      returnPrint();
      for (const node of [ink, writer])
        for (const animation of node.getAnimations()) animation.cancel();
      if (page.hidden) {
        clock = 0;
      }
      if (still) {
        clock = Math.max(0.46, clock);
        compose();
      }
      if (page.hidden || document.hidden || !visible) {
        pending = null;
        return;
      }
    }
    develop();
    play();
  }
  key.onclick = () => {
    pause(!paused());
    sync();
  };
  document.addEventListener("visibilitychange", sync);
  document.addEventListener("themechange", develop);
  motion.addEventListener("change", sync);
  new ResizeObserver(develop).observe(desk);
  // Clear a previous coastline before the first paint after a route change.
  // IntersectionObserver reports the new visibility after that paint.
  new MutationObserver(() => {
    visible = !page.hidden;
    sync();
  }).observe(page, { attributes: true, attributeFilter: ["hidden"] });
  new IntersectionObserver(([entry]) => {
    if (visible !== entry.isIntersecting) {
      visible = entry.isIntersecting;
      sync();
    }
  }).observe(desk);
  sync();
}
