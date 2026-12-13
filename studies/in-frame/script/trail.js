// The photo carries the position. Its four waypoints come from the essay.
const chapterMap = $("#chapterMap", lane),
  trailHint = $(".trailHint span", lane),
  trailStops = $(".trailStops", lane),
  autograph = $("#signOff", story);
const sections = $$("h2,h3", story).map((heading) => ({
  heading,
  label: heading.textContent.trim().replace(/\s+/g, " "),
  at: 0,
}));
const chapters = [null, ...sections.filter((s) => s.heading.matches("h2"))].map((section, i) => {
  const heading = section?.heading;
  const label = section?.label ?? "Opening";
  const item = document.createElement("li"),
    button = document.createElement("button"),
    name = document.createElement("span"),
    subtitle = document.createElement("small");
  name.textContent = label;
  button.type = "button";
  button.append(name, subtitle);
  item.append(button);
  $("ol", chapterMap).append(item);
  const mark = document.createElement("i");
  if (i) trailStops.append(mark);
  const dot = document.createElement("i");
  if (i) $(".thread", chapterMap).append(dot);
  const chapter = { heading, label, button, subtitle, mark, dot, section, at: 0 };
  button.onclick = () => jumpChapter(chapter);
  return chapter;
});
let scrub = null,
  signed = false,
  signAt = Infinity;
const trailLength = () => Math.max(1, reader.scrollHeight - reader.clientHeight);
const trailFraction = () => clamp(reader.scrollTop / trailLength());
const trailX = (t) => {
  const pad = walker.offsetWidth * 0.51;
  return pad + t * (paceWidth - 2 * pad);
};
function measureStops() {
  const distance = trailLength();
  const top = reader.getBoundingClientRect().top - reader.scrollTop;
  const gap = clamp(reader.clientHeight * 0.067, 22, 44);
  signAt = Math.min(
    distance,
    autograph.getBoundingClientRect().bottom - top - reader.clientHeight + lane.offsetHeight + 6
  );
  for (const s of sections)
    s.at = clamp((s.heading.getBoundingClientRect().top - top - gap) / distance);
  for (const entry of chapters) {
    const { heading, mark, section } = entry;
    entry.at = section?.at ?? 0;
    if (!heading) continue;
    const x = trailX(entry.at),
      ix = Math.floor(x - 0.5);
    const y = mix(paceGround[ix], paceGround[Math.min(ix + 1, paceWidth - 1)], fract(x - 0.5));
    mark.style.left = x + "px";
    // At the end of a short viewport the final heading may coincide
    // with the very edge of the print. Keep its index stop only.
    mark.hidden = entry.at > 0.98;
    mark.style.top = y + "px";
    entry.dot.style.top = 100 * entry.at + "%";
  }
}
// Draw once per visit, after the last line. Ink stays put if you scroll back.
function signLetter() {
  if (signed || scrub || !chapterMap.hidden || reader.scrollTop + 1 < signAt) return;
  signed = true;
  autograph.classList.add("signed");
  if (!motionOK()) return;
  const letters = $$("g:first-child path", autograph);
  const lengths = letters.map((letter) => letter.getTotalLength());
  const total = lengths.reduce((sum, n) => sum + n, 0);
  let pen = 0;
  letters.forEach((letter, i) => {
    const n = lengths[i],
      duration = (n * 434) / total;
    letter.animate(
      [
        { strokeDasharray: n + " " + n, strokeDashoffset: n, opacity: 0.15 },
        { strokeDasharray: n + " " + n, strokeDashoffset: 0, opacity: 1 },
      ],
      { duration, delay: pen, fill: "backwards", easing: "ease-out" }
    );
    pen += duration;
  });
  const stamp = $("g:last-child", autograph);
  stamp.animate(
    [
      { clipPath: "inset(0 100% 0 0)", opacity: 0.1 },
      { clipPath: "inset(0)", opacity: 1 },
    ],
    { duration: 211, delay: 345, fill: "backwards", easing: "cubic-bezier(.15,.55,.3,1)" }
  );
}
function chapterFor(t) {
  return chapters.findLast((ch) => ch.at <= t + 1.25 / trailLength()) || chapters[0];
}
function showTrailState(t, amount) {
  const current = chapterFor(t);
  const passage = sections.findLast((s) => s.at <= t + 1.25 / trailLength());
  const title = passage?.label ?? current.label;
  for (const entry of chapters) {
    const here = entry === current,
      passed = entry.at <= current.at;
    const subtitle = here && passage?.heading.matches("h3") ? title : "";
    if (entry.subtitle.textContent !== subtitle) entry.subtitle.textContent = subtitle;
    entry.mark.classList.toggle("passed", passed);
    entry.dot.classList.toggle("passed", passed);
    entry.mark.classList.toggle("near", Math.abs(trailX(entry.at) - trailX(t)) < 5);
    if (here) entry.button.setAttribute("aria-current", "location");
    else entry.button.removeAttribute("aria-current");
  }
  pct.textContent = amount + "%";
  if (!chapterMap.hidden) {
    chapterMap.style.setProperty("--progress", t * 100 + "%");
    $(".where", chapterMap).textContent = amount + "%";
    marginInput.value = Math.round(t * 1000);
    marginInput.setAttribute("aria-valuetext", title + ", " + amount + "%");
  }
  trailHint.textContent = scrub?.cancel ? "Release to cancel" : title;
  meter.setAttribute(
    "aria-label",
    "Chapters, " + title + ", " + amount + " percent through the essay"
  );
  signLetter();
}
function showChapters(open, keyboard = false) {
  if (chapterMap.hidden === !open) return;
  chapterMap.hidden = !open;
  meter.setAttribute("aria-expanded", String(open));
  if (open) {
    if (paceGround) matchPace();
    if (motionOK())
      chapterMap.animate(
        [
          { opacity: 0, transform: "translateY(7px) scale(.99)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 158, easing: "cubic-bezier(.16,.76,.32,1)" }
      );
    if (keyboard) chapterFor(trailFraction()).button.focus({ preventScroll: true });
  } else if (keyboard) meter.focus({ preventScroll: true });
  schedulePace();
}
function seekTrail(t) {
  reader.scrollTop = clamp(t) * trailLength();
  matchPace();
}
function jumpChapter(ch) {
  const focus = chapterMap.contains(document.activeElement);
  showChapters(false);
  seekTrail(ch.at);
  if (focus) {
    const target = ch.heading || $(".lead h1", root);
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
}
$("header button", chapterMap).onclick = () => showChapters(false, true);
chapterMap.addEventListener("keydown", (e) => {
  if (e.target === marginInput || !["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
  e.preventDefault();
  const i = chapters.findIndex((c) => c.button === document.activeElement);
  const n =
    e.key === "Home"
      ? 0
      : e.key === "End"
        ? chapters.length - 1
        : i + (e.key === "ArrowUp" ? -1 : 1);
  chapters[clamp(n, 0, chapters.length - 1)].button.focus({ preventScroll: true });
});
function dismissChapters(e) {
  if (!chapterMap.hidden && !lane.contains(e.target)) showChapters(false);
}
document.addEventListener("pointerdown", dismissChapters, true);
document.addEventListener("focusin", dismissChapters);
// Vertical seeking is available on the open index. Scrolling the essay dismisses it.
const marginInput = $(".margin input", chapterMap);
let indexedTop = null;
marginInput.oninput = () => {
  seekTrail(Number(marginInput.value) / 1000);
  indexedTop = reader.scrollTop;
};
reader.addEventListener(
  "scroll",
  () => {
    if (indexedTop === null || Math.abs(reader.scrollTop - indexedTop) > 1) showChapters(false);
    indexedTop = null;
  },
  { passive: true }
);
window.addEventListener("blur", () => finishScrub(false));
document.addEventListener(
  "keydown",
  (e) => {
    if (e.key !== "Escape" || (chapterMap.hidden && !scrub)) return;
    e.preventDefault();
    e.stopPropagation();
    finishScrub(false);
    showChapters(false, true);
  },
  true
);
function leaveTrail() {
  signed = false;
  autograph.classList.remove("signed");
  autograph.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  showChapters(false);
  finishScrub(false);
}
function finishScrub(commit) {
  if (!scrub) return;
  const gesture = scrub;
  scrub = null;
  lane.classList.remove("scrubbing");
  if (meter.hasPointerCapture(gesture.id)) meter.releasePointerCapture(gesture.id);
  if (commit && !gesture.cancel) {
    if (gesture.preview == null) showChapters(chapterMap.hidden);
    else seekTrail(gesture.preview);
  }
  schedulePace();
}
// A tap unfolds the index. While dragging, audition another position on
// the miniature, without losing the paragraph beneath the finger.
meter.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || !e.deltaY) return;
    e.preventDefault();
    reader.scrollTop +=
      e.deltaY * (e.deltaMode === 1 ? 22 : e.deltaMode === 2 ? reader.clientHeight : 1);
  },
  { passive: false }
);
meter.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || !paceGround) return;
  meter.setPointerCapture(e.pointerId);
  scrub = { id: e.pointerId, x: e.clientX, y: e.clientY, preview: null, cancel: false };
};
meter.onpointermove = (e) => {
  if (!scrub || scrub.id !== e.pointerId) return;
  if (scrub.preview == null && Math.hypot(e.clientX - scrub.x, e.clientY - scrub.y) < 5) return;
  showChapters(false);
  lane.classList.add("scrubbing");
  const rect = pacePrint.getBoundingClientRect();
  const width = trailX(1) - trailX(0);
  const x = e.clientX - rect.left - trailX(0);
  const closest = chapters.reduce((best, ch) =>
    Math.abs(ch.at * width - x) < Math.abs(best.at * width - x) ? ch : best
  );
  scrub.cancel = Math.abs(e.clientY - scrub.y) > 68;
  scrub.preview = scrub.cancel
    ? trailFraction()
    : x >= width
      ? 1
      : Math.abs(closest.at * width - x) < 3.5
        ? closest.at
        : clamp(x / width);
  schedulePace();
};
meter.onpointerup = (e) => {
  if (scrub?.id === e.pointerId) finishScrub(true);
};
meter.onpointercancel = meter.onlostpointercapture = (e) => {
  if (scrub?.id === e.pointerId) finishScrub(false);
};
meter.onclick = (e) => {
  if (e.detail === 0) showChapters(chapterMap.hidden, true);
};
meter.onkeydown = (e) => {
  const t = trailFraction();
  const next = chapters.find((c) => c.at > t + 0.002)?.at ?? 1;
  const prev = chapters.findLast((c) => c.at < t - 0.002)?.at ?? 0;
  const step = ((reader.clientHeight - lane.clientHeight) * 0.8) / trailLength();
  const goal = {
    ArrowLeft: prev,
    ArrowRight: next,
    ArrowUp: prev,
    ArrowDown: next,
    Home: 0,
    End: 1,
    PageDown: t + step,
    PageUp: t - step,
  }[e.key];
  if (goal == null) return;
  e.preventDefault();
  showChapters(false);
  seekTrail(goal);
};
