function letteringStudy(author, initial = 0) {
  const marks = $$("[data-mark]", author),
    cols = $$(".press .row:first-child .col", author),
    pair = $$(".press .row:nth-child(2) .col", author);
  const widths = [108, 88, 91, 83, 89, 108],
    current = widths.slice();
  let selected = initial,
    flipping = false,
    animating = 0,
    returning = 0,
    pointerAt = -1;
  const cancel = () => {
    cancelAnimationFrame(animating);
    clearTimeout(returning);
    for (const a of author.getAnimations({ subtree: true })) a.cancel();
  };
  function paint(x) {
    const ds = widths.map((w, i) => Math.exp(-((i - x) ** 2) / 0.91)),
      sum = ds.reduce((a, b) => a + b, 0);
    return widths.map((v, i) => v + 65 * (ds[i] - sum / 6));
  }
  function setTypes(vals) {
    for (let i = 0; i < 6; i++) {
      let v = Math.round(vals[i] * 10) / 10;
      if (Math.abs(v - current[i]) < 0.05) continue;
      current[i] = v;
      pair[i].style.fontVariationSettings = cols[i].style.fontVariationSettings = '"wdth" ' + v;
    }
  }
  function pressMotion(target) {
    if (selected !== 2) return;
    cancelAnimationFrame(animating);
    const orig = current.slice(),
      time = performance.now(),
      wave = target === -2;
    const to = target >= 0 ? paint(target) : widths;
    if (reduced.matches) {
      setTypes(widths);
      return;
    }
    function step(now) {
      let u = clamp((now - time) / (wave ? 394 : 134)),
        m = 1 - (1 - u) ** 3;
      const dest = wave ? paint(-2 + u * 9) : to;
      setTypes(dest.map((v, i) => orig[i] + (v - orig[i]) * (wave ? 1 : m)));
      if (u < 1) animating = requestAnimationFrame(step);
      else if (wave) setTypes(widths);
    }
    animating = requestAnimationFrame(step);
  }
  function write(start, end, time, delay = 0) {
    if (reduced.matches) return;
    const lines = $$(".penline", author).filter(
      (p) => +p.dataset.n >= start && +p.dataset.n <= end
    );
    const unit = time / lines.reduce((n, p) => n + (+p.dataset.l) ** 0.64, 0);
    let t = delay;
    for (const path of lines) {
      const dur = (+path.dataset.l) ** 0.64 * unit;
      for (const a of path.getAnimations()) a.cancel();
      if (path.animate) {
        path.style.strokeDasharray = "1 1";
        path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
          duration: dur + 10,
          delay: t,
          fill: "backwards",
          easing: "cubic-bezier(.28,.2,.39,.91)",
        });
      }
      t += dur;
    }
  }
  function drawCover(first) {
    const paths = $$(".outline", author);
    if (reduced.matches) return;
    paths.forEach((v, i) => {
      for (const a of v.getAnimations())
        if (a instanceof Animation && a.constructor.name !== "CSSTransition") a.cancel();
      v.animate?.(
        first
          ? [
              { opacity: 0, translate: "0 .42em", transform: "scale(.55,.78)" },
              { opacity: 1, translate: "0 -1px", transform: "scale(1.025,1.05)", offset: 0.66 },
              { opacity: 1, translate: "0 0", transform: "scale(1)" },
            ]
          : [
              { transform: "rotate(0)" },
              { transform: "translateY(-9px) rotate(" + (i % 2 ? 1 : -1) * 4 + "deg)" },
              { transform: "rotate(0)" },
            ],
        { duration: 177, delay: i * 14, fill: "backwards", easing: "cubic-bezier(.36,.1,.25,.96)" }
      );
    });
  }
  function flip(on) {
    if (on === flipping) return;
    flipping = on;
    author.toggleAttribute("data-flip", on);
    if (selected === 0) {
      if (on) write(14, 17, 132, 142);
      else write(1, 6, 171, 153);
    } else if (selected === 1) drawCover(false);
    else if (!on) {
      [...cols, ...pair].forEach((v) => v.classList.remove("hot"));
      pressMotion(-1);
      pointerAt = -1;
    }
  }
  function choose(n, go = true) {
    cancel();
    flipping = false;
    author.removeAttribute("data-flip");
    selected = n;
    pointerAt = -1;
    setTypes(widths);
    [...cols, ...pair].forEach((v) => v.classList.remove("hot"));
    marks.forEach((el, k) => (el.hidden = k !== n));
    if (!go || reduced.matches) return;
    if (n === 0) write(0, 12, 442);
    else if (n === 1) drawCover(true);
    else pressMotion(-2);
  }
  function play() {
    clearTimeout(returning);
    if (selected === 2) {
      choose(2);
      return;
    }
    flip(true);
    returning = setTimeout(() => flip(false), reduced.matches ? 1050 : 998);
  }
  function follow(event) {
    if (selected !== 2 || event.pointerType === "touch") return;
    const r = $(".press", author).getBoundingClientRect(),
      x = clamp(((event.clientX - r.left) / r.width) * 6 - 0.5, 0, 5);
    if (Math.abs(x - pointerAt) < 0.11) return;
    pointerAt = x;
    [...cols, ...pair].forEach((c, i) => c.classList.toggle("hot", Math.round(x) === i % 6));
    pressMotion(x);
  }
  author.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "touch") {
      clearTimeout(returning);
      flip(true);
      follow(e);
    }
  });
  author.addEventListener("pointermove", follow);
  author.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch") flip(false);
  });
  author.addEventListener("click", (e) => {
    if (e.detail === 0 || !matchMedia("(hover:hover)").matches) play();
    else if (selected === 2) pressMotion(-2);
  });
  reduced.addEventListener?.("change", () => choose(selected, false));
  choose(initial);
  return {
    choose,
    play,
    get current() {
      return selected;
    },
  };
}

function installStudy() {
  const author = $(".top .author"),
    proof = $("#specimen"),
    zoom = $("#closeup"),
    name = $("#penName");
  const controls = $$("#cuts button"),
    group = $("#space"),
    show = $("#inspect"),
    edit = $("#tryIt"),
    ruler = $("#axisControl");
  const methods = [
    "Your notes start titles with a tilde. Here it doubles as the shortcut for home. Touch the name to fold it into nebela.dev.",
    "These outlined capitals follow the slight curve of your notebook titles. Touch the name to switch which word is inked.",
    "Maksym and Nebela each have six letters. Move across the name to widen a pair while the edges stay in place.",
  ];
  const lab = letteringStudy(author),
    closeLabel = show.getAttribute("aria-label");
  let close = null;
  const live = () => (proof.hidden ? lab : close);
  function prepare() {
    if (!close) {
      zoom.classList.add("author");
      const copied = author.innerHTML
        .replaceAll('id="down', 'id="bigdown')
        .replaceAll("#down", "#bigdown");
      zoom.innerHTML = copied;
      close = letteringStudy(zoom, lab.current);
    }
    name.textContent = controls[lab.current].textContent;
    $("#method").textContent = methods[lab.current];
    const variable = lab.current === 2;
    $("#fontName").textContent = variable ? "Nebela Press" : "Nebela Hand";
    edit.classList.toggle("compressed", variable);
    $("#axis").hidden = !variable;
    if (variable) stretch();
    else edit.style.fontVariationSettings = "";
  }
  function stretch() {
    $("output", $("#axis")).textContent = ruler.value;
    edit.style.fontVariationSettings = '"wdth" ' + ruler.value;
  }
  function inspect(active) {
    if (active === !proof.hidden) return;
    proof.hidden = !active;
    if (typeof scene !== "undefined") scene.sync();
    show.setAttribute("aria-expanded", String(active));
    show.setAttribute("aria-label", active ? "Back to site" : closeLabel);
    show.title = show.getAttribute("aria-label");
    if (active) {
      prepare();
      close.choose(lab.current);
      $("#leaveProof").focus({ preventScroll: true });
    } else {
      lab.choose(lab.current, false);
      pin(false);
      update(true);
      show.focus({ preventScroll: true });
    }
  }
  function select(n) {
    controls.forEach((v, i) => v.setAttribute("aria-pressed", String(n === i)));
    lab.choose(n, proof.hidden);
    if (!proof.hidden) {
      prepare();
      close.choose(n);
    }
  }
  function hide(on) {
    if (!proof.hidden) inspect(false);
    group.toggleAttribute("data-focus", on);
    $("#backBench").hidden = !on;
    if (!on) controls[lab.current].focus({ preventScroll: true });
    else if (document.activeElement === $("#focusSite"))
      $("#backBench").focus({ preventScroll: true });
    pin(false);
    update(true);
  }
  controls.forEach((button, n) => (button.onclick = () => select(n)));
  $("#restart").onclick = () => {
    live().choose(lab.current);
    if (proof.hidden && sheet.dataset.page === "writing") scene.replay();
  };
  $("#inspect").onclick = () => inspect(proof.hidden);
  $("#leaveProof").onclick = () => inspect(false);
  $("#focusSite").onclick = () => hide(true);
  $("#backBench").onclick = () => hide(false);
  ruler.oninput = stretch;
  edit.onfocus = () => edit.select();
  const adjust = () => {
    $("#resetWord").hidden = edit.value === edit.defaultValue;
    $("#hint").hidden = !$("#resetWord").hidden;
  };
  edit.oninput = adjust;
  $("#resetWord").onclick = () => {
    edit.value = edit.defaultValue;
    adjust();
    edit.focus();
  };
  document.addEventListener(
    "keydown",
    (e) => {
      if (
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.shiftKey ||
        e.isComposing ||
        sheet.dataset.page === "essay"
      )
        return;
      if (e.key === "Escape" && !proof.hidden) {
        e.preventDefault();
        e.stopPropagation();
        inspect(false);
        return;
      }
      if (e.target.matches("input,textarea,select")) return;
      if (e.key === "0") hide(!group.hasAttribute("data-focus"));
      if (["1", "2", "3"].includes(e.key)) select(+e.key - 1);
      if (!proof.hidden && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        select((lab.current + (e.key === "ArrowRight" ? 1 : 2)) % 3);
      }
    },
    true
  );
  return {
    close: () => {
      if (!proof.hidden) inspect(false);
    },
  };
}

function installWork() {
  const tabs = $$(".employers button"),
    scenes = $$("#work .job");
  let chosen = 0;
  function replay(n = chosen) {
    if (reduced.matches) return;
    const scene = scenes[n];
    for (const a of scene.getAnimations({ subtree: true })) a.cancel();
    function play(selector, frames, duration, delay = 0, s = 0) {
      $$(selector, scene).forEach((el, k) =>
        el.animate?.(frames, {
          duration,
          delay: delay + k * s,
          fill: "backwards",
          easing: "cubic-bezier(.27,.75,.3,1)",
        })
      );
    }
    play(
      ".runnable",
      [
        { translate: "0 13px", opacity: 0 },
        { translate: "0 -2px", opacity: 1, offset: 0.65 },
        { translate: "0 0", opacity: 1 },
      ],
      220,
      0,
      39
    );
    play(
      ".tick,.linkdraw",
      [
        { strokeDasharray: "1 1", strokeDashoffset: 1 },
        { strokeDasharray: "1 1", strokeDashoffset: 0 },
      ],
      234,
      n === 0 ? 122 : 84,
      39
    );
    play(
      ".edit-sheet",
      [
        { translate: "-13px 0", opacity: 0 },
        { translate: "0 0", opacity: 1 },
      ],
      163
    );
    play(
      ".paperout",
      [
        { translate: "-38px 6px", rotate: "-11deg", opacity: 0 },
        { translate: "0 0", rotate: "0deg", opacity: 1 },
      ],
      238,
      181
    );
    play(
      ".van",
      [
        { translate: "-83px 0", opacity: 0.1 },
        { translate: "5px 0", opacity: 1, offset: 0.74 },
        { translate: "0 0", opacity: 1 },
      ],
      457
    );
    play(
      ".cab",
      [{ rotate: "-2deg" }, { rotate: "2deg" }, { rotate: "-1deg" }, { rotate: "0deg" }],
      404,
      104
    );
    play(
      ".drive",
      [
        { scale: "0 1", opacity: 0 },
        { scale: "1 1", opacity: 1 },
      ],
      184,
      107
    );
  }
  const set = (n) => {
    if (chosen === n) return;
    chosen = n;
    $("#workEssay").hidden = n !== 0;
    scenes.forEach((v, k) => (v.hidden = k !== n));
    tabs.forEach((v, k) => {
      v.setAttribute("aria-selected", String(k === n));
      v.tabIndex = k === n ? 0 : -1;
    });
    replay();
    animate(
      scenes[n],
      [
        { translate: "0 5px", opacity: 0.3 },
        { translate: "0 0", opacity: 1 },
      ],
      160
    );
  };
  tabs.forEach((btn, k) => {
    btn.addEventListener("focus", () => set(k));
    btn.addEventListener("click", () => set(k));
    btn.addEventListener("keydown", (e) => {
      const dx = { ArrowUp: -1, ArrowLeft: -1, ArrowRight: 1, ArrowDown: 1, Home: -k, End: 3 - k }[
        e.key
      ];
      if (dx !== undefined) {
        e.preventDefault();
        tabs[(k + dx + 4) % 4].focus();
      }
    });
    $(".sketch", scenes[k]).onclick = () => replay(k);
  });
  const orient = () =>
    $(".employers").setAttribute(
      "aria-orientation",
      getComputedStyle($(".employers")).display === "grid" ? "horizontal" : "vertical"
    );
  new ResizeObserver(orient).observe($(".employers"));
  return { replay: () => replay() };
}
