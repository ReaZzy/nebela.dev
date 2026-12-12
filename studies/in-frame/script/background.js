function installScene() {
  const fog = $("#chimney"),
    pause = $("#pauseMotion"),
    peek = $("#peek"),
    hand = $("#typing"),
    head = $("#writerHead");
  const ctx = fog.getContext("2d");
  let home = null,
    awake = true,
    stopped = false,
    seen = false,
    frame = 0,
    last = 0,
    clock = 0,
    printing = null,
    cached = {},
    hoverTimer = 0,
    preview = "",
    mode = "";
  let rise = 0,
    base = 0,
    dpr = 1,
    cadence = 0,
    script = "",
    fPx = 0,
    apexX = 0;
  try {
    stopped = localStorage.getItem("nebela.motion") === "off";
  } catch {}
  const playing = () =>
    !reduced.matches &&
    !stopped &&
    awake &&
    !document.hidden &&
    sheet.dataset.page === "writing" &&
    $("#specimen").hidden &&
    !!home;
  function clearPrint() {
    if (!printing) return;
    printing.canvas.remove();
    printing = null;
    if (home) home.block.style.visibility = "";
  }
  // Move the existing text into view in reading order. Never delay the actual link.
  function startPrint(duration = 725) {
    clearPrint();
    if (!playing()) return;
    const { block, h, size, manuscript } = home;
    const paper = document.createElement("canvas");
    paper.width = block.width;
    paper.height = block.height;
    const step = Math.ceil(((manuscript ? 0.77 : 0.9) * size * block.height) / h);
    const n = Math.ceil(block.height / step);
    const drawing = paper.getContext("2d");
    paper.className = "setting";
    print.insertBefore(paper, home.real);
    block.style.visibility = "hidden";
    printing = {
      canvas: paper,
      drawing,
      begin: performance.now(),
      duration,
      step,
      n,
      prev: Array(n).fill(0),
    };
  }
  function layText(t) {
    if (!printing) return;
    const { drawing, step, n, begin, duration, prev } = printing,
      p = clamp((t - begin) / duration),
      { block } = home;
    if (p >= 1) {
      clearPrint();
      return;
    }
    for (let i = 0; i < n; i++) {
      const delay = (i / n) * 0.48 + 0.034 * Math.sin(i * 1.94);
      const z = clamp((p * 1.015 - delay) / 0.49),
        a = prev[i],
        b = Math.min(block.width, Math.ceil((block.width * (1 - (1 - z) ** 2)) / 6) * 6);
      if (b <= a) continue;
      drawing.drawImage(block, a, i * step, b - a, step, a, i * step, b - a, step);
      prev[i] = b;
    }
  }
  function locate() {
    if (!home || sheet.dataset.page !== "writing" || !coast.clientWidth) return;
    const { w, h, width, height, left, top, copy } = home;
    // In the original 980-unit picture the right chimney cap is at (798,220).
    const x = (w * (798 - left)) / width,
      y = (h * (220 - top)) / height;
    const free =
      coast.getBoundingClientRect().top + y - $("#writing .sub").getBoundingClientRect().bottom;
    rise = clamp(Math.min(h * 0.54, free * 0.89), Math.min(34, h * 0.32), 136);
    const fw = Math.ceil(rise * 1.43 + 32),
      fh = Math.ceil(rise + 18);
    apexX = fw * 0.72;
    base = fh - 5;
    dpr = Math.min(2.5, Math.max(1.7, devicePixelRatio));
    fog.width = Math.ceil(fw * dpr);
    fog.height = Math.ceil(fh * dpr);
    fog.style.cssText =
      "width:" + fw + "px;height:" + fh + "px;left:" + (x - apexX) + "px;top:" + (y - base) + "px;";
    fPx = clamp(rise * 0.103, 6.35, 11.8);
    cadence = clamp(rise / 4.55, 11.5, 26);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    script = copy.replace(/\s+/g, " ").trim() + "  ";
  }
  function writePlume(s) {
    if (!home || !rise || !script) return;
    const { ink, manuscript } = home;
    const lifetime = 5.1,
      age = s / lifetime,
      limit = age * cadence,
      now = Math.floor(limit);
    ctx.clearRect(0, 0, fog.width / dpr, fog.height / dpr);
    ctx.font = manuscript ? "400 " + fPx * 1.55 + "px Hand" : "515 " + fPx + "px GMono,monospace";
    ctx.fillStyle = ink;
    // A continuous column of the real text. Older characters drift farther in the wind.
    for (let i = 0; i <= Math.ceil(cadence); i++) {
      const k = now - i;
      if (k < 0) break;
      const c = script[k % script.length];
      if (!c || c === " ") continue;
      const u = (limit - k) / cadence;
      if (u <= 0 || u >= 1) continue;
      const spread = u ** 1.5;
      const swell = 0.12 * Math.sin(2.2 * s - 6.1 * u) + 0.045 * Math.sin(s * 0.89 + 15.2 * u);
      const wind = 0.48 + 0.18 * Math.sin(0.63 * s);
      const dx =
        rise *
        ((0.084 + u * 0.16) * Math.sin(9.4 * u - s * 1.28) * Math.min(u * 3, 1) -
          spread * wind +
          u * swell);
      const y = rise * u ** 0.86;
      ctx.save();
      ctx.translate(apexX + dx, base - y);
      ctx.rotate(0.12 * Math.sin(k * 1.82) + u * (0.29 * Math.sin(s + u * 5) - 0.28));
      const scale = 0.68 + u * 0.61;
      ctx.scale(scale, scale);
      ctx.globalAlpha = clamp(u * 15) * (0.86 - 0.74 * u) * clamp((1 - u) * 4.5);
      ctx.fillText(c, 0, 0);
      ctx.restore();
    }
    const beat = clamp(0.65 + 0.9 * Math.cos(s * 1.69) + 0.15 * Math.sin(0.7 * s));
    hand.style.transform = "rotate(" + (-1.3 + beat * 6.8 * Math.sin(s * 22)) + "deg)";
    head.style.transform = "rotate(" + (1.5 + 3.1 * Math.sin(2.3 * s) + 1.4 * beat) + "deg)";
  }
  function tick(t) {
    frame = 0;
    if (!playing()) return;
    if (printing) layText(t);
    if (!last || t - last >= 32) {
      clock += last ? Math.min(65, t - last) : 0;
      last = t;
      writePlume(clock / 1000);
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    sheet.toggleAttribute("data-paused", stopped);
    pause.title = stopped ? "Play animation" : "Pause animation";
    pause.setAttribute("aria-label", pause.title);
    fog.hidden = reduced.matches;
    if (!playing()) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      clearPrint();
      hand.style.transform = "";
      head.style.transform = "";
      return;
    }
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function launch() {
    if (!home || !playing()) return;
    clock = 0;
    last = 0;
    ctx.clearRect(0, 0, fog.width / dpr, fog.height / dpr);
    const marker = $('a[href="#photos"]', nav).getBoundingClientRect(),
      r = nav.getBoundingClientRect();
    if (r.width) {
      located(marker.x + marker.width * 0.5 - r.x);
      pin(true);
    }
    startPrint();
    animate(
      $("#writing .to"),
      [
        { transform: "translateX(-6px)", opacity: 0 },
        { transform: "translateX(1px)", opacity: 1, offset: 0.77 },
        { transform: "translateX(0px)", opacity: 1 },
      ],
      364
    );
    sync();
  }
  function mount(state) {
    const first = !home;
    if (home && state.copy !== home.copy) clock = 0;
    clearPrint();
    cached = {};
    home = state;
    locate();
    if (first && !seen) {
      seen = true;
      launch();
    } else if (preview) display(preview, true);
    else if (stopped && !reduced.matches) writePlume(clock / 1000);
    sync();
  }
  function handwriting() {
    const { ink, px, py, rect, copy, manuscript } = home;
    const sz = manuscript ? clamp(px * 0.00535, 3.7, 6.2) : clamp(px * 0.0118, 9.4, 12.6);
    return (manuscript ? typeset : scriptPortrait)(settings.writing.img, copy, px, py, {
      rect,
      range: [147, 26],
      size: sz,
      ink,
    });
  }
  function portrait() {
    const img = settings.about.img,
      { w, h, ink } = home;
    if (!img.naturalWidth) return;
    const px = Math.min(w, 1400),
      py = (px * h) / w;
    const wid = clamp((w / h) * 368, 449, 1080),
      ht = clamp((h * wid) / w, 286, 579),
      s = img.naturalWidth / 1080;
    const rect = [(1080 - wid) * 0.99 * s, (110 - ht * 0.114) * s, wid * s, ht * s];
    return scriptPortrait(img, settings.about.copy, px, py, {
      rect,
      range: [156, 27],
      size: clamp(px * 0.0124, 9, 13),
      ink,
    });
  }
  function lastFrame() {
    if (!current.naturalWidth) return;
    const { w, h } = home;
    const px = Math.min(w, 1380),
      py = Math.round((px * h) / w);
    const plate = draw(px, py);
    const factor = Math.max(px / current.naturalWidth, py / current.naturalHeight),
      a = current.naturalWidth * factor,
      b = current.naturalHeight * factor;
    const ramp = plate.createLinearGradient(0, 0, 0, py);
    ramp.addColorStop(0, "#0000");
    ramp.addColorStop(0.28, "#0004");
    ramp.addColorStop(0.73, "#000f");
    plate.drawImage(current, (px - a) / 2, (py - b) * 0.47, a, b);
    plate.globalCompositeOperation = "destination-in";
    plate.fillStyle = ramp;
    plate.fillRect(0, 0, px, py);
    return plate.canvas;
  }
  function display(next, refresh = false) {
    if (!home || sheet.dataset.page !== "writing" || !$("#specimen").hidden) return;
    if (preview === next && !refresh) return;
    preview = next;
    const dest =
      {
        original: "writing",
        ink: "writing",
        coast: "photos",
        photos: "photos",
        work: "work",
        about: "about",
      }[next] || "writing";
    const id =
      next === "coast"
        ? "photos"
        : next === "photos" &&
            current.hasAttribute("src") &&
            current.naturalWidth &&
            (roll !== 0 || index !== 10)
          ? "frame"
          : next;
    if (id === "about" || id === "ink" || id === "frame") {
      const k = id === "frame" ? id + roll + "-" + index : id;
      const img =
        cached[k] ||
        (cached[k] = id === "about" ? portrait() : id === "frame" ? lastFrame() : handwriting());
      if (img) peek.replaceChildren(img);
    }
    if (next) sheet.dataset.preview = id;
    else delete sheet.dataset.preview;
    if (mode !== dest) {
      mode = dest;
      pin(true, dest);
    }
  }
  function request(tag, ms = 0) {
    clearTimeout(hoverTimer);
    if (ms) hoverTimer = setTimeout(() => display(tag), ms);
    else display(tag);
  }
  function respond(el, tag) {
    el.addEventListener("pointerenter", (ev) => {
      if (ev.pointerType === "mouse" || ev.pointerType === "pen")
        request(tag, tag === "original" ? 0 : 74);
    });
    el.addEventListener("pointerleave", (ev) => {
      if (ev.pointerType !== "touch") request("", 65);
    });
    el.addEventListener("focus", () => {
      if (el.matches(":focus-visible")) request(tag);
    });
    el.addEventListener("blur", () => request(""));
  }
  respond(coast, "coast");
  respond($("#open"), "original");
  respond($("#revisit"), "original");
  respond($(".top .author"), "ink");
  for (const n of ["work", "about", "photos"]) respond($('a[href="#' + n + '"]', nav), n);
  function depart() {
    clearTimeout(hoverTimer);
    preview = "";
    mode = "";
    delete sheet.dataset.preview;
    clearPrint();
  }
  pause.onclick = () => {
    stopped = !stopped;
    try {
      localStorage.setItem("nebela.motion", stopped ? "off" : "on");
    } catch {}
    sync();
    if (stopped) pin();
  };
  document.addEventListener("visibilitychange", sync);
  if (typeof IntersectionObserver !== "undefined")
    new IntersectionObserver((es) => {
      awake = es[0].isIntersecting;
      sync();
    }).observe(sheet);
  reduced.addEventListener?.("change", sync);
  return {
    mount,
    depart,
    sync,
    replay() {
      if (stopped) pause.click();
      depart();
      launch();
    },
    resize() {
      if (preview) pin(false, mode);
      else if (!printing) pin();
      if (home && sheet.dataset.page === "writing") locate();
    },
  };
}
