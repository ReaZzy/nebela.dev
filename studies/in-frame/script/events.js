function beam() {
  const paths = $$("path", sign);
  if (!motionOK()) return;
  const shade = $(".nameShade", sign);
  if (shade && !readingNow()) {
    shade.getAnimations().forEach((a) => a.cancel());
    shade.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 170,
      delay: 215,
      fill: "backwards",
    });
  }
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
// Follow the same photograph whether it is approached from the menu or the stack.
let scouting = false;
function watch(link, enter, leave = () => {}) {
  link.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "touch") enter();
  });
  link.addEventListener("pointerleave", leave);
  link.addEventListener("focusin", (e) => {
    if (e.target.matches(":focus-visible")) enter();
  });
  link.addEventListener("focusout", leave);
}
for (const el of [$("#take"), pile]) {
  watch(
    el,
    () => {
      if (
        kind !== "travel" ||
        closeup ||
        sheet.dataset.page !== "writing" ||
        pressed ||
        reel ||
        isPaused
      )
        return;
      scouting = true;
      const point = printButtons[0].getBoundingClientRect();
      look({ clientX: point.left + point.width / 2, clientY: point.top });
      face(Math.sign(focusX - progress));
    },
    () => {
      if (!scouting) return;
      scouting = false;
      if (kind === "travel" && !pressed) face(Math.sign(goal - progress));
    }
  );
}
watch(sign, () => {
  if (isUp() && !root.dataset.boot) beam();
});
function hideTip() {
  clearTimeout(tipTime);
  tip.hidden = true;
  tip.getAnimations().forEach((a) => a.cancel());
}
function showTip(message) {
  hideTip();
  if (readingNow() || closeup || reel || editing) return;
  $("span", tip).textContent = message || invitation.textContent;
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

// Preserve the two controls that exist on both layouts. The remaining lines
// retract in reading order. Make a short-lived paper copy before display:none
// so measuring the incoming title never displaces the real article.
const turns = new Set();
function turn(node, frames, ms, delay = 0, after) {
  if (!node || !motionOK()) return;
  const effect = artistMotion(node, frames, ms, {
    delay,
    fill: "backwards",
    easing: "cubic-bezier(.27,.07,.2,1)",
  });
  turns.add(effect);
  const done = () => {
    turns.delete(effect);
    after?.();
  };
  effect.finished.then(done, done);
}
function cancelTurns() {
  for (const a of turns) a.cancel();
  turns.clear();
  for (const old of $$(".retract", reader)) old.remove();
}
function snapshotLine(source) {
  const dims = source.getBoundingClientRect();
  if (!dims.width || !dims.height) return;
  const copy = source.cloneNode(true);
  copy.inert = true;
  copy.ariaHidden = true;
  const originals = [source, ...source.querySelectorAll("*")];
  const clones = [copy, ...copy.querySelectorAll("*")];
  clones.forEach((element, i) => {
    const original = originals[i],
      style = getComputedStyle(original);
    element.removeAttribute("id");
    if (element instanceof HTMLCanvasElement) {
      element.getContext("2d").drawImage(original, 0, 0);
      return;
    }
    if (element instanceof SVGElement) return;
    for (const prop of [
      "font",
      "fontVariationSettings",
      "color",
      "letterSpacing",
      "lineHeight",
      "display",
      "visibility",
      "whiteSpace",
      "textDecoration",
      "textUnderlineOffset",
      "border",
      "verticalAlign",
      "objectFit",
      "objectPosition",
      "transform",
      "margin",
      "padding",
      "gap",
      "gridTemplateColumns",
      "gridArea",
      "alignItems",
      "justifySelf",
      "textWrap",
      "textAlign",
      "width",
      "height",
    ])
      element.style[prop] = style[prop];
    element.style.pointerEvents = "none";
  });
  const base = reader.getBoundingClientRect();
  copy.classList.add("retract");
  Object.assign(copy.style, {
    position: "absolute",
    zIndex: 3,
    margin: "0",
    left: dims.left - base.left + "px",
    top: dims.top - base.top + "px",
    width: dims.width + "px",
    height: dims.height + "px",
    transform: "none",
    pointerEvents: "none",
  });
  reader.append(copy);
  return copy;
}
function fadeOut(source) {
  const copy = snapshotLine(source);
  if (!copy) return;
  const opacity = getComputedStyle(source).opacity;
  const animation = copy.animate([{ opacity }, { opacity: 0 }], {
    duration: 120,
    easing: "ease-in-out",
  });
  animation.finished.then(
    () => copy.remove(),
    () => copy.remove()
  );
}
function retract(source, lag, travel) {
  const copy = snapshotLine(source);
  if (!copy) return;
  turn(
    copy,
    [
      { clipPath: "inset(-12px -5px -12px -5px)", translate: "0 0", opacity: 1 },
      {
        clipPath: travel > 0 ? "inset(94% 0 0 0)" : "inset(0 0 94% 0)",
        translate: "0 " + travel + "px",
        opacity: 0.08,
      },
    ],
    149,
    lag,
    () => copy.remove()
  );
}
function modeFrom(on) {
  if (!motionOK()) return;
  const before = [
    sign,
    on ? label : placeName,
    $(on ? "#beforeShot" : "#prevPlace"),
    $(on ? "#afterShot" : "#nextPlace"),
  ].map((el) => el.getBoundingClientRect());
  cancelTurns();
  if (on) {
    retract($(".lead:not([hidden])", leaf), 0, -13);
    retract($(".mast nav", leaf), 0, -9);
    retract(pile, 15, 12);
    for (const link of $$("footer > a:not([hidden]), #contacts:not([hidden])", leaf))
      if (link.closest("footer").parentNode === leaf) retract(link, 0, 8);
  } else {
    retract(voice, 0, -12);
    retract(invitation, 15, -9);
  }
  return before;
}
function modeTo(old, on) {
  if (!old) return;
  const controls = [
    sign,
    on ? placeName : label,
    $(on ? "#prevPlace" : "#beforeShot"),
    $(on ? "#nextPlace" : "#afterShot"),
  ];
  controls.forEach((el, i) => {
    const from = old[i],
      to = el.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const dx = from.left - to.left + (from.width - to.width) / 2;
    const dy = from.top - to.top + (from.height - to.height) / 2;
    // Leave the physical print controls in a single motion, then hand the
    // eye to the newly exposed line. The mark keeps its actual proportions.
    const magnification =
      i === 0 ? from.width / to.width : i === 1 ? clamp(from.width / to.width, 0.78, 1.3) : 1;
    const travel = i === 0 ? 358 : 248;
    const layer = i === 0 ? "6" : "5";
    turn(
      el,
      [
        {
          translate: round(dx) + "px " + round(dy) + "px",
          scale: String(magnification),
          zIndex: layer,
          opacity: 1,
        },
        {
          translate: round(dx * 0.54) + "px " + round(dy * 0.54 - (i === 0 ? 8 : 4)) + "px",
          scale: String((magnification + 1) / 2),
          zIndex: layer,
          opacity: i === 0 ? 1 : 0.69,
          offset: 0.46,
        },
        { translate: "0 0", scale: "1", zIndex: layer, opacity: 1 },
      ],
      travel,
      i === 0 ? 0 : 67
    );
  });
  const enter = on
    ? [voice, invitation]
    : sheet.dataset.page === "about"
      ? [$(".mast nav", leaf), $("#about"), $("#contacts")]
      : [
          $(".mast nav", leaf),
          $(".lead time", leaf),
          $(".lead h1", leaf),
          $(".pull", leaf),
          $(".leaf > footer > a", root),
        ];
  enter.forEach((el, i) => {
    turn(
      el,
      [
        { clipPath: "inset(0 0 100% 0)", opacity: 0.4 },
        { clipPath: "inset(0 0 0% 0)", opacity: 1 },
      ],
      174,
      (on ? 218 : 147) + i * 17
    );
  });
  if (!on) stackFold(false, 159);
}
function stackFold(folded, lag = 0) {
  const stride = printButtons[1].offsetLeft - printButtons[0].offsetLeft;
  printButtons.forEach((card, i) => {
    const packed = {
      visibility: "visible",
      translate: round((1 - i) * stride * 0.73) + "px 19px",
      scale: ".83",
      opacity: 0,
      rotate: (1 - i) * 6 + "deg",
    };
    const loose = {
      visibility: "visible",
      translate: "0 0",
      scale: "1",
      opacity: 1,
      rotate: "0deg",
    };
    turn(
      card,
      folded ? [loose, packed] : [packed, loose],
      folded ? 190 : 242,
      lag + (folded ? 2 - i : i) * 21
    );
  });
}
function switchSize(on, profileChange = false) {
  if (!profileChange && root.classList.contains("profile")) {
    go("writing");
    return;
  }
  if (closeup === on) return;
  const before = previousRidge(),
    shared = profileChange ? null : modeFrom(on);
  closeup = on;
  hideTip();
  root.classList.toggle("closeup", on);
  near.setAttribute("aria-pressed", String(on));
  near.title = on ? "Back to the homepage" : "See the character up close";
  near.setAttribute("aria-label", on ? "Homepage" : "Close-up");
  $("span", near).textContent = on ? "Homepage" : "Close-up";
  $("path", near).setAttribute(
    "d",
    on ? "M3 7h4V3m6 0v4h4M3 13h4v-4m6 0v4h4" : "M7 3H3v4m10-4h4v4M3 13v4h4m10-4v4h-4"
  );
  ink(true);
  progress = onCourse(progress);
  goal = onCourse(goal);
  if (kind === "code") {
    if (!onLake() && !onCoast()) progress = onCourse(flatSpot(progress));
    if (kind === "code") direction = progress > 0.5 ? -1 : 1;
  }
  contactPrint();

  rebuildRidge(before, "size");
  drawFrame(0);
  modeTo(shared, on);
}
function flipPerson() {
  const n = fact.indexOf(kind);
  selectRole(fact[(n + 1) % fact.length]);
  beam();
}
ctrlKeys.forEach((b, i) => (b.onclick = () => selectRole(fact[i])));
near.onclick = () => switchSize(!closeup);
sign.onclick = () => (sheet.dataset.page !== "writing" ? go("writing") : flipPerson());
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
  if (!isUp() || editing) return;
  if (reel) stopReel();
  hideTip();
  pressed = true;
  holdAt = time;
  fingerAt = performance.now();
  interest = true;
  if (kind === "photo" && frozen()) drawFrame(0);
  if (kind === "travel") {
    if (Math.abs(focusX - progress) > 0.06) face(Math.sign(focusX - progress));
    if (frozen()) {
      peekLevel = 1;
      drawFrame(0);
    }
  }
}
function endAct(brief, cancel = false) {
  if (!pressed) return;
  pressed = false;

  if (cancel) return;
  if (kind === "travel") {
    peekLevel = frozen() ? 0 : peekLevel;
    walkTo(focusX);
  }
  if (kind === "run" && brief) hop();
  if (kind === "photo") {
    lookUntil = time + (brief ? 1.6 : 0.28);
    if (frozen()) drawFrame(0);
  }
  if (kind === "code") startTyping();
}
function tapRidge() {
  if (!isUp()) return;
  focusX = progress < 0.45 ? 0.72 : 0.23;
  focusY = 0.37;
  startAct();
  endAct(true);
}
root.addEventListener("pointermove", (e) => {
  if (
    isUp() &&
    !reel &&
    e.pointerType !== "touch" &&
    e.target.closest(".page") &&
    !(sheet.dataset.page !== "writing" && e.target.closest(".leaf"))
  )
    look(e);
});
vista.onpointermove = (e) => {
  if (!isUp() || reel) return;
  interest = true;
  look(e);
  atEdge();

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
  if (!isUp() || editing || e.button !== 0 || !e.isPrimary) return;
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
  if (e.defaultPrevented) return;
  let offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[e.key];
  if (!isUp() || !offset) return;
  e.preventDefault();
  e.stopPropagation();
  if (kind === "travel") {
    if (e.repeat) return;
    walkTo(offset < 0 ? Math.max(0, progress - 0.18) : Math.min(1, progress + 0.18));
  } else if (kind === "code") typeMore(true);
  else tapRidge();
};
root.addEventListener("click", (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  hideTip();
  const target = link.hash.slice(1);
  if (target === "photos") {
    album();
    return;
  }
  go(target);
});
let profileZoom = false;
function syncPage() {
  stopReel();
  scouting = false;
  hush();
  hideTip();
  if (editing) cancelTyping(false);
  vista.tabIndex = isUp() ? 0 : -1;
  const profileOpen = root.classList.contains("profile");
  if (profileOpen !== profileZoom) {
    profileZoom = profileOpen;
    switchSize(profileOpen, true);
  } else if (isUp()) ink(true);
  if (isUp()) reader.scrollTop = 0;
  refreshUndo();
  wake();
}
new MutationObserver(syncPage).observe(sheet, { attributes: true, attributeFilter: ["data-page"] });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && landscapeMenu.matches(":popover-open")) return;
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
    else if (editing) cancelTyping();
    else if (sheet.dataset.page !== "writing") go("writing");
    else if (closeup) switchSize(false);
    e.preventDefault();
    return;
  }
  // Single-key scene shortcuts belong to the focused landscape on About.
  if (sheet.dataset.page === "about" && e.target !== vista) return;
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
  if (editing) return;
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
  if (e.code === "Space" && spacePress) {
    const p = spacePress;
    spacePress = "";
    if (p === kind) endAct(performance.now() - fingerAt < 263);
    interest = false;
    e.preventDefault();
  }
});
function lostFocus() {
  scouting = false;
  if (!reel) {
    if (pressed) endAct(false, true);
    touchOrigin = null;
    spacePress = "";
    interest = false;
    atEdge();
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
  inView = es[es.length - 1].isIntersecting;
  if (!inView) hush();
  else wake();
}).observe(page);
window.addEventListener("pageshow", wake);
// Keep one playback state. A deliberate resume lasts until the next system
// preference change or reload, including when it happens during the intro.
reduced.addEventListener("change", (event) => switchMotion(event.matches));
const frameResize = new ResizeObserver(() => {
  if (vista.clientWidth) ink();
});
frameResize.observe(vista);
frameResize.observe(page);
document.fonts.ready.then(() => {
  ink();
});
readContext = () => ({ index: pick, choosePlace, light: !nightInk(), still: !motionOK(), fadeOut });
choosePlace(0, false);
changeRole("travel", { first: true });
switchMotion(isPaused);
if (!inline) beam();
if (sheet.dataset.page !== "writing") syncPage();
wake();
const landscapeMenu = $("#landOptions"),
  landscapeOptions = $(".adjust", deskHome);
function setLandscapeMenu() {
  if (!landscapeMenu.matches(":popover-open")) return;
  const b = landscapeOptions.getBoundingClientRect();
  landscapeMenu.style.left =
    clamp(b.right - landscapeMenu.offsetWidth, 12, innerWidth - landscapeMenu.offsetWidth - 12) +
    "px";
  landscapeMenu.style.top =
    clamp(b.bottom + 4, 12, innerHeight - landscapeMenu.offsetHeight - 12) + "px";
}
landscapeMenu.addEventListener("toggle", setLandscapeMenu);
window.addEventListener("resize", setLandscapeMenu);
landscapeMenu.addEventListener("click", (e) => {
  if (e.target.closest("button:not(#sound,#tone)")) landscapeMenu.hidePopover();
});
