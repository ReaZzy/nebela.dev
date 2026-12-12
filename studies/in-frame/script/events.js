function beam() {
  const paths = $$("path", sign);
  if (!motionOK()) return;
  paths.forEach((g, i) => {
    g.getAnimations().forEach((a) => a.cancel());
    const n = g.getTotalLength();
    if (i < 6)
      g.animate(
        [
          { strokeDasharray: n + " " + n, strokeDashoffset: n, opacity: 0.48 },
          { strokeDasharray: n + " " + n, strokeDashoffset: 0, opacity: 1 },
        ],
        { duration: 226, delay: i * 20, easing: "ease-out", fill: "backwards" }
      );
    else
      g.animate(
        [
          { opacity: 0.16, translate: "0 -3px" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 145, delay: 125 + (i - 6) * 20, fill: "backwards" }
      );
  });
}
const tip = $("#suggest");
let tipTime = 0,
  spacePress = "",
  fingerAt = 0;
function hideTip() {
  clearTimeout(tipTime);
  tip.hidden = true;
  tip.getAnimations().forEach((a) => a.cancel());
}
function showTip(message) {
  hideTip();
  if (readingNow() || cameraOpen() || closeup || reel || editing) return;
  $("span", tip).textContent = message || roles[fact.indexOf(kind)][3];
  tip.hidden = false;
  artistMotion(
    tip,
    [
      { opacity: 0, translate: "0 -3px" },
      { opacity: 1, translate: "0 0" },
    ],
    200
  );
  tipTime = setTimeout(() => {
    const effect = artistMotion(tip, [{ opacity: 1 }, { opacity: 0 }], 260);
    if (effect) effect.finished.then(hideTip, () => {});
    else hideTip();
  }, 4250);
}
function switchSize(on) {
  const before = rectLocal(avatar),
    from = rectLocal(sign);
  closeup = on;
  hideTip();
  root.classList.toggle("closeup", on);
  near.setAttribute("aria-pressed", String(on));
  near.title = on ? "Back to the homepage" : "See the character up close";
  $("span", near).textContent = on ? "Homepage" : "Close-up";
  $("path", near).setAttribute(
    "d",
    on ? "M3 7h4V3m6 0v4h4M3 13h4v-4m6 0v4h4" : "M7 3H3v4m10-4h4v4M3 13v4h4m10-4v4h-4"
  );
  ink(true);
  const e = edge();
  progress = clamp(progress, e, 1 - e);
  goal = clamp(goal, e, 1 - e);
  if (kind === "rest" || kind === "code") {
    progress = flatSpot(progress);
    if (kind === "code") direction = progress > 0.5 ? -1 : 1;
  }
  contactPrint();
  placeStory();
  if (kind === "rain") clearAir();
  if (cameraOpen()) {
    viewport();
    arrangeFlight(cam.exiting);
  }
  drawFrame(0);
  const after = rectLocal(avatar),
    to = rectLocal(sign);
  if (before.w && after.w) {
    const q = before.w / after.w;
    const dx = before.x - after.x,
      dy = before.y - after.y;
    artistMotion(
      avatar,
      [
        { translate: dx + "px " + dy + "px", scale: String(q) },
        { translate: "0 0", scale: "1" },
      ],
      355
    );
  }
  if (!cameraOpen()) {
    artistMotion(
      sign,
      [
        { translate: from.x - to.x + "px " + (from.y - to.y) + "px", scale: String(from.w / to.w) },
        { translate: "0 0", scale: "1" },
      ],
      375
    );
    artistMotion(
      $(".lead"),
      [
        { opacity: 0, translate: "0 8px" },
        { opacity: 1, translate: "0 0" },
      ],
      260
    );
    artistMotion(
      $(".studioHead"),
      [
        { opacity: 0, translate: "0 -7px" },
        { opacity: 1, translate: "0 0" },
      ],
      220
    );
  }
}
function flipPerson() {
  const n = fact.indexOf(kind);
  selectRole(fact[(n + 1) % fact.length]);
  beam();
}
ctrlKeys.forEach((b, i) => (b.onclick = () => selectRole(fact[i])));
near.onclick = () => switchSize(!closeup);
sign.onclick = () => (readingNow() ? go("writing") : flipPerson());
$("#tone").onclick = (e) => {
  const b = e.currentTarget,
    light = root.classList.toggle("light");
  b.title = light ? "Switch to graphite" : "Switch to paper";
  b.setAttribute("aria-label", b.title);
  ink(true);
};
halt.onclick = () => switchMotion(!isPaused);
const edgeArt =
  '<svg viewBox="0 0 28 24" stroke="currentColor" fill="none" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13Q12 11 25 12M16 5L25 12L17 19"/></svg>';
for (const where of ["left", "right"]) {
  const el = document.createElement("span");
  el.innerHTML = edgeArt;
  el.className = "edgeHint " + where;
  el.ariaHidden = true;
  vista.append(el);
}
function look(e) {
  const r = vista.getBoundingClientRect();
  focusX = clamp((e.clientX - r.left) / r.width);
  focusY = clamp((e.clientY - r.top) / r.height, -1, 1);
  focusAt = time;
}
function atEdge() {
  root.classList.toggle("edgeLeft", interest && focusX < 0.085 && kind === "travel");
  root.classList.toggle("edgeRight", interest && focusX > 0.915 && kind === "travel");
}
function startAct() {
  if (!isUp() || cameraOpen() || editing) return;
  if (reel) stopReel();
  hideTip();
  pressed = true;
  holdAt = time;
  fingerAt = performance.now();
  interest = true;
  if (kind === "travel") {
    if (Math.abs(focusX - progress) > 0.06) face(Math.sign(focusX - progress));
    if (frozen()) {
      peekLevel = 1;
      drawFrame(0);
    }
  } else if (kind === "rain") startWind(focusX);
  else if (kind === "rest") touchSky(focusX);
}
function endAct(brief, cancel = false) {
  if (!pressed) return;
  pressed = false;
  if (kind === "rain") releaseWind(cancel);
  if (kind === "rest") releaseSky(cancel);
  if (cancel) return;
  if (kind === "travel") {
    peekLevel = frozen() ? 0 : peekLevel;
    walkTo(focusX);
  }
  if (kind === "run" && brief) hop();
  if (kind === "photo") openView();
  if (kind === "code") startTyping();
}
function tapRidge() {
  if (!isUp() || cameraOpen()) return;
  focusX = progress < 0.45 ? 0.72 : 0.23;
  focusY = 0.37;
  startAct();
  endAct(true);
}
root.addEventListener("pointermove", (e) => {
  if (isUp() && !cameraOpen() && !reel && e.pointerType !== "touch" && e.target.closest(".page"))
    look(e);
});
vista.onpointermove = (e) => {
  if (!isUp() || reel || cameraOpen()) return;
  interest = true;
  look(e);
  atEdge();
  if (pressed && kind === "rain") swipeWind(focusX);
  if (pressed && kind === "rest") moveSun(focusX);
  if (pressed && kind === "travel" && Math.abs(focusX - progress) > 0.085)
    face(Math.sign(focusX - progress));
};
vista.onpointerleave = () => {
  if (!pressed) {
    interest = false;
    atEdge();
  }
};
vista.onpointercancel = () => {
  endAct(false, true);
  touchOrigin = null;
  interest = false;
  atEdge();
};
vista.onpointerdown = (e) => {
  if (!isUp() || cameraOpen() || editing || e.button !== 0 || !e.isPrimary) return;
  touchOrigin = e.pointerId;
  vista.setPointerCapture?.(touchOrigin);
  look(e);
  startAct();
  atEdge();
};
vista.onpointerup = (e) => {
  if (touchOrigin === null || touchOrigin !== e.pointerId || !isUp()) return;
  touchOrigin = null;
  look(e);
  endAct(performance.now() - fingerAt < 263);
  if (e.pointerType === "touch") interest = false;
  atEdge();
};
vista.onclick = (e) => {
  if (!e.detail && isUp() && !spacePress) tapRidge();
};
vista.onkeydown = (e) => {
  let offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[e.key];
  if (!isUp() || !offset) return;
  e.preventDefault();
  e.stopPropagation();
  if (kind === "travel")
    walkTo(offset < 0 ? Math.max(0, progress - 0.18) : Math.min(1, progress + 0.18));
  else if (kind === "rain") blowAcross(offset);
  else if (kind === "rest") nudgeSun(offset);
  else if (kind === "code") typeMore(true);
  else tapRidge();
};
root.addEventListener("click", (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  leavePhoto(true);
  hideTip();
  const target = link.hash.slice(1);
  if (target === "photos") {
    album(0);
    return;
  }
  if (target === "essay" && readingNow() && link.classList.contains("headline")) {
    go("writing");
    return;
  }
  go(target, true, false, link === back);
});
function syncPage() {
  stopReel();
  hush();
  hideTip();
  if (editing) cancelTyping(false);
  vista.tabIndex = isUp() ? 0 : -1;
  if (readingNow()) {
    leavePhoto(true);
    placeStory();
    offsetPair();
    if (!beforeReading) beforeReading = kind;
    changeRole("rest", { keep: true, quiet: true });
    if (reader.scrollTop < 1)
      artistMotion(
        $("#reading>p:nth-of-type(2)"),
        [
          { opacity: 0, translate: "0 4px" },
          { opacity: 1, translate: "0 0" },
        ],
        166
      );
  } else if (isUp()) {
    back.hidden = $("#revisit").hidden;
    reader.scrollTop = 0;
    placeStory();
    ink(true);
    if (beforeReading) {
      const k = beforeReading;
      beforeReading = null;
      changeRole(k, { keep: true, quiet: true });
    }
  } else leavePhoto(true);
  refreshUndo();
  wake();
}
new MutationObserver(syncPage).observe(sheet, { attributes: true, attributeFilter: ["data-page"] });
new MutationObserver(() => {
  placeStory();
  offsetPair();
}).observe(root, { attributes: true, attributeFilter: ["class"] });
$("#remember").addEventListener("click", () => {
  customLine = "";
  historyLines = [];
  chunk = "";
  paragraphAt = 0;
  ink(true);
  back.hidden = $("#revisit").hidden;
});
$("#proceed").onclick = () =>
  reader.scrollTo({ top: reader.clientHeight - 12, behavior: motionOK() ? "smooth" : "auto" });
reader.addEventListener("scroll", wake, { passive: true });
document.addEventListener("keydown", (e) => {
  if (
    !isUp() ||
    e.defaultPrevented ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey ||
    e.isComposing ||
    e.target.matches("input,textarea,select")
  )
    return;
  if (e.key === "Escape") {
    if (reel) stopReel();
    else if (cameraOpen()) leavePhoto();
    else if (editing) cancelTyping();
    else if (closeup) switchSize(false);
    e.preventDefault();
    return;
  }
  if (camKeys(e, true)) {
    e.preventDefault();
    return;
  }
  const n = Number(e.key) - 1;
  if (fact[n]) {
    if (!e.repeat) selectRole(fact[n]);
    return;
  }
  if (e.key === "j" || e.key === "k") {
    e.preventDefault();
    selectRole(fact[(fact.indexOf(kind) + (e.key === "j" ? 1 : -1) + fact.length) % fact.length]);
    return;
  }
  if (e.key === "a") {
    if (!e.repeat) beginReel();
    return;
  }
  if (e.key === "c") {
    if (!e.repeat) switchSize(!closeup);
    return;
  }
  if (cameraOpen() || editing) return;
  if (kind === "code" && e.key === "i") {
    e.preventDefault();
    startTyping();
    return;
  }
  if (kind === "code" && e.key === "u") {
    e.preventDefault();
    undoLine();
    return;
  }
  const onStage =
    !e.target.closest("a,button") || e.target === vista || e.target.closest("button[data-kind]");
  if (e.code === "Space" && onStage) {
    e.preventDefault();
    if (!spacePress && !e.repeat) {
      spacePress = kind;
      focusX = progress < 0.45 ? 0.72 : 0.23;
      focusY = 0.37;
      startAct();
    }
  }
});
document.addEventListener("keyup", (e) => {
  if (!isUp() || e.target.matches("input,textarea,select")) return;
  if (camKeys(e, false)) {
    e.preventDefault();
    return;
  }
  if (e.code === "Space" && spacePress) {
    const p = spacePress;
    spacePress = "";
    if (p === kind) endAct(performance.now() - fingerAt < 263);
    interest = false;
    e.preventDefault();
  }
});
function lostFocus() {
  if (!reel) {
    if (pressed) endAct(false, true);
    touchOrigin = null;
    spacePress = "";
    interest = false;
    atEdge();
    if (liveCam() && cam.fireAt === null) cancelShutter();
  }
}
window.addEventListener("blur", lostFocus);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    hush();
    lostFocus();
  } else wake();
});
new IntersectionObserver((es) => {
  inView = es[0].isIntersecting;
  if (!inView) hush();
  else wake();
}).observe(page);
reduced.addEventListener("change", () => switchMotion(reduced.matches));
new ResizeObserver(() => {
  if (!vista.clientWidth) return;
  if (cameraOpen()) {
    viewport();
    arrangeFlight(cam.exiting);
  }
  ink();
  if (kind === "rain") clearAir();
}).observe(vista);
document.fonts.ready.then(() => {
  ink(true);
  placeStory();
  offsetPair();
});
back.hidden = $("#revisit").hidden;
choosePlace(0, false);
changeRole("travel", { first: true });
switchMotion(isPaused);
if (!inline) beam();
if (readingNow()) syncPage();
wake();
