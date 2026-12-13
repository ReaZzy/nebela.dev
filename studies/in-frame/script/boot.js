// Each opening uses the live landscape and stays behind the real controls.
(() => {
  let finish = () => {};
  const allowed = () =>
    !isPaused && sheet.dataset.page === "writing" && !closeup && !reel && !editing;
  function openPrint(manual = false) {
    finish();
    if (!allowed()) return false;
    const controller = new AbortController();
    const card = printButtons[0],
      savedPlace = pick,
      actor = kind;
    const overlay = document.createElement("canvas"),
      ctx = overlay.getContext("2d");
    const dpi = Math.min(window.devicePixelRatio || 1, 2);
    let strokes = sign.getAnimations({ subtree: true });
    let observer,
      visible = manual || window === window.top,
      frame = 0,
      started,
      t0,
      previous,
      t = 0,
      origin,
      stack,
      extra,
      size;
    const skip = (done) => {
      controller.abort();
      observer?.disconnect();
      cancelAnimationFrame(frame);
      overlay.remove();
      if (done === true && pick === 0 && allowed())
        vapor.animate([{ clipPath: "inset(100% 0 0)" }, { clipPath: "inset(0)" }], {
          duration: 255,
          easing: "ease-out",
        });
      strokes.forEach((a) => a.cancel());
      for (const el of [costume, ...printButtons]) {
        el.style.translate = el.style.scale = el.style.rotate = "";
      }
      costume.style.clipPath = "";
      delete root.dataset.boot;
      finish = () => {};
    };
    finish = skip;
    for (const event of ["pointerdown", "keydown", "wheel", "touchstart", "pagehide", "popstate"]) {
      window.addEventListener(event, skip, {
        capture: true,
        passive: true,
        signal: controller.signal,
      });
    }
    root.dataset.boot = "step";
    costume.style.scale = "0";
    function start() {
      if (controller.signal.aborted || started != null || !visible || document.hidden) return;
      observer?.disconnect();
      started = performance.now();
      if (!manual) {
        costume.getAnimations().forEach((a) => a.cancel());
        // The group strokes already began before parsing the gallery.
        strokes.forEach((a) => {
          if (a.effect?.target?.localName === "path") a.cancel();
        });
      }
      if (manual || !sign.getAnimations({ subtree: true }).length) {
        beam();
        strokes = sign.getAnimations({ subtree: true });
      }
      frame = requestAnimationFrame(drawNext);
    }
    function layOut() {
      const area = vista.getBoundingClientRect(),
        c = card.getBoundingClientRect();
      if (!area.width || !c.width) return false;
      origin = {
        x: c.left - area.left + c.width / 2,
        y: c.bottom - area.top - c.height * 0.245,
        w: card.offsetWidth * 0.78,
        h: card.offsetHeight * 0.56,
      };
      size = [W, H];
      extra = Math.max(0, Math.ceil(-origin.y + origin.h * 1.6));
      stack = printButtons.map((b) => {
        const r = b.getBoundingClientRect();
        return origin.x - (r.left - area.left + r.width / 2);
      });
      overlay.width = Math.round(W * dpi);
      overlay.height = Math.round((H + extra) * dpi);
      overlay.style.cssText =
        "position:absolute;display:block;bottom:0;left:0;pointer-events:none;width:100%;height:" +
        (H + extra) +
        "px";
      overlay.setAttribute("aria-hidden", "true");
      vista.insertBefore(overlay, vapor.parentElement);
      ctx.scale(dpi, dpi);
      ctx.translate(0, extra);
      return true;
    }
    function fan(t) {
      printButtons.forEach((b, i) => {
        const snap = beat(t, 0.025, 0.13, 0.145, 0.32);
        const tuck = 1 - phase(t, 0.042 + i * 0.035, 0.35 + i * 0.036);
        const extra = beat(t, 0.21, 0.38, 0.38, 0.57);
        b.style.translate =
          round(stack[i] * (tuck - 0.036 * extra)) + "px " + round(-snap * (i ? 2 : 5)) + "px";
        b.style.rotate = round((i ? -8 * i * tuck : 3.5 * snap) + i * 0.54 * extra) + "deg";
      });
    }
    function land(age, height) {
      const fall = clamp(age / 0.138);
      const press = beat(age, 0.123, 0.172, 0.172, 0.26);
      const spring = beat(age, 0.181, 0.261, 0.261, 0.352);
      const stretch = 0.08 * Math.sin(Math.PI * fall) - 0.14 * press + 0.044 * spring;
      const s = phase(age, 0, 0.084);
      costume.style.scale = round(s * (1 - 0.54 * stretch)) + " " + round(s * (1 + stretch));
      costume.style.translate = "0 " + round((fall * fall - 1) * u * height) + "px";
      costume.style.rotate = round(direction * (7 * (fall - 1) + 3 * press)) + "deg";
    }

    // A footstep refreshes the negative, then the actual ink, from the heel out.
    let heel, impressions;
    function electronicPaper(plate, inverse) {
      const { width: w, height: h } = plate.canvas;
      const frame = plate.getImageData(0, 0, w, h),
        p = frame.data;
      const dark = nightInk();
      const [black, white] = [16, 189];
      for (let x = 0; x < w; x++) {
        for (let y = 0; y < h; y++) {
          const i = 4 * (y * w + x);
          if (!p[i + 3]) continue;
          // A low-resolution, stationary screen. Adjacent exposures never
          // boil and the paper fibres stay put as the pixels flip.
          const grainAtPixel = grain[(x & 3) + 4 * (y & 3)];
          const value = (p[i] * 0.26 + p[i + 1] * 0.64 + p[i + 2] * 0.1 - black) / (white - black);
          const steps = inverse ? 1 : 3;
          const luma = Math.round(steps * clamp(value + grainAtPixel * (0.78 / steps))) / steps;
          const tone = inverse ? 1 - luma : luma;
          const level = dark
            ? 22 + (inverse ? 146 : 187) * tone
            : 67 + (inverse ? 145 : 171) * tone;
          p[i] = level;
          p[i + 1] = level + 3;
          p[i + 2] = level - 1;
        }
      }
      plate.putImageData(frame, 0, 0);
      return plate.canvas;
    }
    function paperPasses() {
      const w = Math.min(1512, Math.round(W * 0.91)),
        h = Math.ceil((w * H) / W);
      return [true, false].map((inverse) => {
        const plate = draw(w, h);
        plate.drawImage(map.print, 0, 0, w, h);
        return electronicPaper(plate, inverse);
      });
    }
    function refresh(age) {
      ctx.clearRect(0, -extra, W, H + extra);
      const wet = inWater(progress * W);
      land(age, wet ? 12 : 36);
      if (age < 0.016) return;
      if (!impressions) impressions = paperPasses();
      if (heel == null || age < 0.138) heel = Math.round(progress * W + direction * u * 9);
      const run = Math.max(heel, W - heel);
      const level = wet ? surfaceAt(heel) : 0;
      const reach = wet ? Math.hypot(run, 1.8 * Math.max(level, H - level)) : run;
      const radius = phase(age, 0.12, 0.411) * run;
      const a = Math.max(0, Math.floor(heel - radius)),
        b = Math.min(W - 1, Math.ceil(heel + radius));
      const first = phase(age, 0.024, 0.143);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      // The last imprint lingers until the foot hits. The display then
      // refreshes in short, staggered lines from the point of contact.
      ctx.globalAlpha = first * 0.61;
      ctx.drawImage(impressions[0], 0, 0, W, H);
      ctx.globalAlpha = 1;
      const row = Math.max(3, Math.round(H / 42));
      const levels = [impressions[1], map.print];
      for (let j = 0; j < 2; j++) {
        ctx.save();
        ctx.beginPath();
        for (let y = 0, i = 0; y < H; y += row, i++) {
          // On water the two refreshes ripple out from the swimmer.
          // Only the ink changes. Each wave stays in its original position.
          const stagger = wet ? 0 : (y / H) * 0.091;
          const scan = age - j * 0.134 - stagger - (i % 4) * 0.008;
          const r = reach * phase(scan, 0.084, wet ? 0.475 : 0.394);
          const d = wet ? (y + row * 0.5 - level) * 1.8 : 0;
          const spread = Math.round(Math.sqrt(Math.max(0, r * r - d * d)) / 3) * 3;
          if (spread > 0) ctx.rect(Math.floor(heel - spread) - 2, y, 2 * spread + 4, row);
        }
        ctx.clip();
        ctx.clearRect(0, 0, W, H);
        ctx.imageSmoothingEnabled = !!j;
        ctx.drawImage(levels[j], 0, 0, W, H);
        ctx.restore();
      }
      if (!wet && b > a) {
        ctx.strokeStyle = nightInk() ? "#a4f6b6" : "#116939";
        ctx.lineWidth = 1.35;
        ctx.lineJoin = "round";
        ctx.globalAlpha = 1 - phase(age, 0.35, 0.564);
        ctx.beginPath();
        let tracing = false;
        for (let x = a; x <= b; x++) {
          const y = map.edge[x];
          if (inWater(x) || map.strength(x, y) < 0.75 || y < 0) {
            tracing = false;
            continue;
          }
          if (tracing) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
          tracing = true;
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    function drawNext(now) {
      if (!allowed() || pick !== savedPlace || kind !== actor) return skip();
      if (t0 == null) {
        if (!map || !W || !H) {
          if (now - started > 380) return skip();
          frame = requestAnimationFrame(drawNext);
          return;
        }
        if (!layOut()) return skip();
        // A first frame can inherit a stale timestamp after a large inline
        // image was parsed. Preserve at least one visible start pose.
        t0 = Math.max(now, performance.now() - 35);
      }
      // Starting a large inline document can delay the second frame. Don't
      // lose an entire short opening to an image decode or a host resize.
      t += clamp((now - (previous ?? t0)) / 1000, 0, 0.065);
      previous = now;
      if (!map) return skip();
      if (W !== size[0] || H !== size[1]) {
        // Frame hosts can resize after first paint. Re-register the artwork
        // at the same point in time instead of ending or replaying the intro.
        for (const card of printButtons) card.style.translate = card.style.rotate = "";
        impressions = heel = undefined;
        if (!layOut()) return skip();
      }
      if (t > 0.666) return skip(true);
      fan(t);
      refresh(t);

      frame = requestAnimationFrame(drawNext);
    }
    // In a thread, the frame is often inserted offscreen and gets several
    // height adjustments. Start once the landscape is actually visible.
    // Keyboard focus is intentionally irrelevant here.
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden && started != null) skip();
        else start();
      },
      { signal: controller.signal }
    );
    if (!visible) {
      observer = new IntersectionObserver((entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        start();
      });
      observer.observe(vista);
    }
    start();
    return true;
  }
  window.skipBoot = () => finish();
  window.replayBoot = () => openPrint(true);
  openPrint();
})();
