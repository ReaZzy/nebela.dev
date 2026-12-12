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
