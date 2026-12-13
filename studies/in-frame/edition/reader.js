// Progressive enhancement. The full article, stable anchors and downloads
// are already in the document before this code runs.
const root = document.getElementById("edition");
const q = (sel, from = root) => from.querySelector(sel);
const all = (sel, from = root) => Array.from(from.querySelectorAll(sel));
const scrollBox = demo ? document.querySelector("#viewport") : document.scrollingElement;
const eventTarget = demo ? scrollBox : window;
const prefsKey = "nebela/reader/1";
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const active = () => !root.hidden;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const height = () => scrollBox.clientHeight;
const top = () => (demo ? scrollBox.getBoundingClientRect().top : 0);
const zoom = () => (demo ? Number.parseFloat(getComputedStyle(scrollBox).zoom) || 1 : 1);
const distance = () => Math.max(1, scrollBox.scrollHeight - height());
const fraction = () => clamp(scrollBox.scrollTop / distance());
function jumpTo(y) {
  scrollBox.scrollTo({ top: y, behavior: "instant" });
}
const controls = q("#reader-dialog"),
  contents = q("#contents-pane"),
  actions = q("#actions-pane");
const outline = q(".outline"),
  commands = q(".commands"),
  tray = q(".tray");
const trail = q(".route"),
  cut = q(".cut"),
  mini = q(".mini"),
  figure = q(".figure"),
  path = q(".line path");
const edge = q(".edge"),
  thread = q(".thread"),
  ink = q(".finish"),
  slider = q("#jump-range");
const readouts = all(".position");
const hint = q(".tip"),
  announcer = q("#notice");
const titles = [q("#opening"), ...all(".prose h2,.prose h3")].map((el, i) => {
  const link = q('a[data-id="' + el.id + '"]');
  const item = {
    el,
    link,
    title: link.textContent.trim(),
    main: i === 0 || el.tagName === "H2",
    offset: 0,
  };
  el.tabIndex = -1;
  if (i && item.main) {
    item.dot = document.createElement("i");
    thread.prepend(item.dot);
  }
  return item;
});
const chapters = titles.filter((a) => a.main);
const tell = (text) => {
  clearTimeout(tell.id);
  announcer.textContent = text;
  tell.id = setTimeout(() => (announcer.textContent = ""), 2100);
};
let mode = "",
  scene = routes[0],
  paused = false,
  frame = 0,
  signed = false,
  origin,
  drag = null,
  previous;
let prefs = { tone: "ink", face: "serif", step: 0, short: false, room: false, motion: false };
const defaults = { ...prefs };
try {
  const saved = JSON.parse(localStorage.getItem(prefsKey));
  if (saved && typeof saved === "object") {
    if (["ink", "contrast", "sepia", "paper"].includes(saved.tone)) prefs.tone = saved.tone;
    if (saved.face === "sans") prefs.face = "sans";
    if (Number.isInteger(saved.step)) prefs.step = clamp(saved.step, -1, 10);
    for (const k of ["room", "short", "motion"]) prefs[k] = saved[k] === true;
  }
} catch {}
const moving = () => !(motion.matches || prefs.motion || paused);
function applyPrefs(save = false) {
  const scale = 1 + prefs.step * 0.1;
  root.dataset.face = prefs.face;
  root.dataset.tone = prefs.tone;
  root.style.setProperty("--factor", scale);
  for (const k of ["room", "short", "motion"]) {
    root.toggleAttribute("data-" + k, !!prefs[k]);
    q('input[name="' + k + '"]').checked = prefs[k];
  }
  for (const b of all("button[data-tone]"))
    b.setAttribute("aria-pressed", b.dataset.tone === prefs.tone);
  for (const b of all("button[data-face]"))
    b.setAttribute("aria-pressed", b.dataset.face === prefs.face);
  q(".resize output").value = Math.round(scale * 100) + "%";
  q('[data-step="-1"]').disabled = prefs.step <= -1;
  q('[data-step="1"]').disabled = prefs.step >= 10;
  if (save)
    try {
      localStorage.setItem(prefsKey, JSON.stringify(prefs));
    } catch {}
  if (!moving()) ink.getAnimations({ subtree: true }).forEach((a) => a.cancel());
}
function keepLine() {
  const lines = all(".prose p,.prose li,.prose h2,.prose h3,.prose pre,.prose figure");
  const here = lines.find((el) => el.getBoundingClientRect().bottom > top() + 8);
  if (scrollBox.scrollTop < 1 || !here) return null;
  const box = here.getBoundingClientRect();
  return { here, part: (top() - box.top) / box.height, end: distance() - scrollBox.scrollTop < 3 };
}
function restoreLine(view) {
  if (!view || !active()) return;
  const box = view.here.getBoundingClientRect();
  jumpTo(
    view.end
      ? distance()
      : scrollBox.scrollTop + (box.top - top() + view.part * box.height) / zoom()
  );
}
function configure(update) {
  const line = keepLine();
  Object.assign(prefs, update);
  applyPrefs(true);
  restoreLine(line);
  measure();
}
for (const button of all("button[data-tone],button[data-face],button[data-step],button.reset")) {
  button.onclick = () => {
    const { tone, face, step } = button.dataset;
    configure(
      tone
        ? { tone }
        : face
          ? { face }
          : step
            ? { step: clamp(prefs.step + Number(step), -1, 10) }
            : defaults
    );
    if (button.disabled) q(step === "1" ? '[data-step="-1"]' : '[data-step="1"]').focus();
  };
}
for (const checkbox of all(".tick input"))
  checkbox.onchange = () => configure({ [checkbox.name]: checkbox.checked });
function house(child, host) {
  if (child.parentElement !== host) host.append(child);
}
function placePanels() {
  if (!active()) return;
  mode = getComputedStyle(root).getPropertyValue("--mode").trim();
  const paired = mode === "paired";
  house(commands, q(paired ? ".left" : ".right"));
  house(trail, q(paired ? ".trackLeft" : mode === "phone" ? ".tail" : ".trackRight"));
}
function restorePanels() {
  house(contents, outline);
  house(actions, commands);
  for (const e of [contents, actions]) e.hidden = false;
}
function panel(key, from) {
  if (!controls.open) {
    origin = from || document.activeElement;
    // WebKit can pan a deeply scrolled document to focus the sheet's first
    // control, even when the dialog is fixed. Keep the underlying line still.
    const y = scrollBox.scrollTop;
    controls.showModal();
    jumpTo(y);
    if (moving())
      controls.animate(
        [
          { opacity: 0.3, translate: "0 7px" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 148, easing: "ease-out" }
      );
  }
  restorePanels();
  if (key === "contents") house(contents, tray);
  if (key === "actions") house(actions, tray);
  for (const el of all(".tray > section")) el.hidden = el.id !== key + "-pane";
  q(".jump").hidden = key !== "contents";
  for (const b of all("[data-tab]")) b.setAttribute("aria-pressed", String(b.dataset.tab === key));
  controls.scrollTop = 0;
  const head = q('[data-tab="' + key + '"]') || q(".close");
  head.focus({ preventScroll: true });
  if (key === "manual") {
    const ta = q("#raw");
    ta.focus();
    ta.select();
  }
}
function closeTools(refocus = true) {
  if (!controls.open) return;
  const btn = origin;
  origin = null;
  controls.close();
  restorePanels();
  if (refocus && btn?.isConnected && btn.getClientRects().length)
    btn.focus({ preventScroll: true });
  schedule();
}
q(".close").onclick = () => closeTools();
controls.oncancel = (e) => {
  e.preventDefault();
  closeTools();
};
controls.addEventListener("click", (e) => {
  const rect = controls.getBoundingClientRect();
  if (
    e.target === controls &&
    (e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom)
  )
    closeTools();
});
for (const b of all("[data-tab],[data-panel]"))
  b.onclick = () => panel(b.dataset.tab || b.dataset.panel, b);
for (const b of all(".fold")) {
  const list = q("#" + b.getAttribute("aria-controls"));
  list.hidden = true;
  b.onclick = () => {
    list.hidden = !list.hidden;
    b.setAttribute("aria-expanded", !list.hidden);
  };
}
for (const btn of all("[data-copy]")) {
  const span = q("span", btn),
    label = span.textContent;
  btn.onclick = async () => {
    const value =
      btn.dataset.copy === "md" ? source : "https://nebela.dev/blog/fe-sdet-fe-here-is-why/";
    let done = false;
    try {
      await navigator.clipboard.writeText(value);
      done = true;
    } catch {}
    if (!done) {
      const t = document.createElement("textarea");
      t.value = value;
      t.style.cssText = "position:fixed;opacity:0;top:0;left:0;pointer-events:none";
      (controls.open ? controls : root).append(t);
      t.focus({ preventScroll: true });
      t.select();
      try {
        done = document.execCommand("copy");
      } catch {}
      t.remove();
      btn.focus({ preventScroll: true });
    }
    if (!done) {
      q("#raw").value = value;
      panel("manual", btn);
      return;
    }
    clearTimeout(btn.timer);
    span.textContent = btn.dataset.copy === "md" ? "Markdown copied" : "Link copied";
    btn.classList.add("copied");
    (controls.open ? q(".tray") : root).append(announcer);
    announcer.classList.add("sr");
    tell(span.textContent);
    btn.timer = setTimeout(() => {
      span.textContent = label;
      btn.classList.remove("copied");
    }, 1900);
  };
}
function goHere(item, push = true) {
  closeTools(false);
  if (!demo && push) {
    const hash = "#" + (embedded ? "essay/" : "") + item.el.id;
    if (location.hash !== hash)
      try {
        history.pushState({ ...history.state, reading: true }, "", hash);
      } catch {}
  }
  jumpTo(item.offset);
  item.el.focus({ preventScroll: true });
  schedule();
}
for (const item of titles)
  item.link.onclick = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    goHere(item);
  };
q(".skip-tools").onclick = (e) => {
  e.preventDefault();
  if (mode === "phone") panel("contents", q(".shortcuts button"));
  else chapters[0].link.focus();
};
q(".skip-read").onclick = (e) => {
  e.preventDefault();
  goHere(chapters[0], false);
};
function sign() {
  if (
    signed ||
    !active() ||
    controls.open ||
    drag ||
    ink.getBoundingClientRect().bottom > top() + height() * zoom() + 2
  )
    return;
  signed = true;
  if (!moving()) return;
  const letters = all(".signature > g:first-child path", ink);
  const lengths = letters.map((el) => el.getTotalLength()),
    total = lengths.reduce((n, v) => n + v, 0);
  let delay = 0;
  letters.forEach((letter, i) => {
    const n = lengths[i],
      duration = (468 * n) / total;
    letter.animate(
      [
        { strokeDasharray: n + " " + n, strokeDashoffset: n, opacity: 0.08 },
        { strokeDasharray: n + " " + n, strokeDashoffset: 0, opacity: 1 },
      ],
      { duration, delay, fill: "backwards", easing: "ease-out" }
    );
    delay += duration;
  });
  q(".signature>g:last-child", ink).animate(
    [
      { clipPath: "inset(0 100% 0 0)", opacity: 0.1 },
      { clipPath: "inset(0)", opacity: 1 },
    ],
    { duration: 236, delay: 345, fill: "backwards", easing: "cubic-bezier(.15,.55,.3,1)" }
  );
}
// The terrain is the same crop and the same contact line as the main study.
// All positions are fractions of the scrollable range, measured after reflow.
const legs = all(".back,.front", figure),
  torso = q(".body", figure);
const swim = document.createElementNS("http://www.w3.org/2000/svg", "g");
swim.innerHTML =
  '<path stroke="var(--fir)" stroke-width="6" fill="none" d="M7 105q11-6 22 0t22 0 22 0 22 0 22 0"/>';
const head = q(".nod", torso).cloneNode(true);
head.setAttribute("transform", "translate(-22 57) scale(1.45) rotate(18 62 25)");
swim.append(head);
figure.append(swim);
function useScene(index) {
  scene = routes[index] || routes[0];
  const { w, h, ground, img } = scene;
  if (img) q("img", cut).src = img;
  cut.style.width = Math.min(100, (w / 150) * 100) + "%";
  cut.style.aspectRatio = w + "/" + h;
  cut.style.setProperty("--walker", (16 / w) * 100 + "%");
  q(".line", cut).setAttribute("viewBox", "0 0 " + w + " " + h);
  path.setAttribute("d", "M" + ground.map((y, i) => i + 0.5 + " " + y).join("L"));
}
function walk(t) {
  const { w, h, ground, water } = scene;
  const x = 8 + (w - 16) * t;
  const a = Math.floor(x - 0.5),
    f = x - 0.5 - a;
  const y = ground[a] * (1 - f) + ground[a + 1] * f;
  const step = moving() ? Math.sin((x - 8) * 0.48) : 0;
  figure.style.left = ((x - 8) / w) * 100 + "%";
  figure.style.top = ((y - 13.84) / h) * 100 + "%";
  for (const [i, g] of legs.entries()) {
    g.style.display = x < water ? "none" : "";
    g.setAttribute("transform", "rotate(" + (i ? -1 : 1) * (-25 + step * 17) + " 59 71)");
  }
  torso.style.display = x < water ? "none" : "";
  torso.setAttribute(
    "transform",
    "rotate(" + (step * 2 - clamp((ground[a + 3] - ground[a - 3]) * 1.6, -7, 7)) + " 59 71)"
  );
  swim.style.display = x < water ? "" : "none";
  q(".line", cut).style.clipPath =
    "inset(0 " + (t === 1 ? 0 : t === 0 ? 100 : 100 * (1 - x / w)) + "% 0 0)";
}
function measure() {
  if (!active()) return;
  placePanels();
  const d = distance(),
    scale = zoom(),
    ref = top() - scrollBox.scrollTop * scale,
    gap = clamp(height() * 0.05, 16, 42);
  for (const i of titles) {
    i.offset =
      i === chapters[0] ? 0 : clamp((i.el.getBoundingClientRect().top - ref) / scale - gap, 0, d);
    if (i.dot) i.dot.style.top = (i.offset / d) * 100 + "%";
  }
  sync();
}
function sync() {
  frame = 0;
  if (!active()) return;
  const t = fraction(),
    d = distance(),
    pct = (1 - t) * d < 1.5 ? 100 : Math.min(99, Math.round(t * 100));
  const section = chapters.findLast((c) => c.offset <= t * d + 1.25) || chapters[0];
  const part = titles.findLast((c) => c.offset <= t * d + 1.25) || section;
  if (previous !== part) {
    for (const entry of chapters) {
      if (entry === section) entry.link.setAttribute("aria-current", "location");
      else entry.link.removeAttribute("aria-current");
      if (entry.dot) entry.dot.classList.toggle("seen", entry.offset <= section.offset);
    }
    for (const entry of titles) {
      entry.link.toggleAttribute("data-current", entry === part);
      if (!entry.main) {
        if (entry === part) entry.link.setAttribute("aria-current", "location");
        else entry.link.removeAttribute("aria-current");
      }
    }
    previous = part;
  }
  const val = drag?.preview ?? t;
  walk(val);
  const target = titles.findLast((s) => s.offset <= val * d + 1.25) || titles[0];
  for (const o of readouts) o.textContent = pct + "%";
  root.style.setProperty("--read", t * 100 + "%");
  slider.value = Math.round(t * 1000);
  slider.setAttribute("aria-valuetext", part.title + ", " + pct + " percent");
  mini.setAttribute(
    "aria-label",
    "Reading position, " + target.title + ", " + Math.round(val * 100) + " percent. Open chapters."
  );
  hint.textContent = drag?.cancel
    ? "Release to cancel"
    : target.title + " · " + Math.round(val * 100) + "%";
  edge.setAttribute("aria-label", "Chapters, " + pct + " percent read");
  sign();
}
function schedule() {
  if (!frame && active()) frame = requestAnimationFrame(sync);
}
function seek(t) {
  jumpTo(distance() * clamp(t));
  sync();
}
slider.oninput = () => seek(Number(slider.value) / 1000);
function endDrag(commit) {
  if (!drag) return;
  const g = drag;
  drag = null;
  trail.classList.remove("aim");
  if (g.el.hasPointerCapture(g.id)) g.el.releasePointerCapture(g.id);
  if (commit && !g.cancel) {
    if (g.preview == null) panel("contents", g.el);
    else seek(g.preview);
  }
  schedule();
}
for (const button of [mini, edge]) {
  const vertical = button === edge;
  button.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary || drag) return;
    button.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, el: button, preview: null };
  };
  const updateDrag = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (drag.preview == null && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
    const r = (vertical ? thread : cut).getBoundingClientRect();
    if (vertical) {
      drag.preview = clamp((e.clientY - r.top) / r.height);
      seek(drag.preview);
    } else {
      trail.classList.add("aim");
      const pad = (8 / scene.w) * r.width;
      const width = r.width - 2 * pad;
      const raw = clamp((e.clientX - r.left - pad) / width);
      drag.cancel = Math.abs(e.clientY - drag.y) > 65;
      const snap = chapters.find((c) => Math.abs(c.offset / distance() - raw) * width < 3.3);
      drag.preview = drag.cancel
        ? fraction()
        : snap && raw < 0.995
          ? snap.offset / distance()
          : raw;
      schedule();
    }
  };
  button.onpointermove = updateDrag;
  button.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    // Fast flicks may deliver only down and up, especially in WebKit.
    updateDrag(e);
    endDrag(true);
  };
  button.onlostpointercapture = button.onpointercancel = (e) => {
    if (drag?.id === e.pointerId) endDrag(false);
  };
  button.onclick = (e) => {
    if (e.detail === 0) panel("contents", button);
  };
  button.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const y = scrollBox.scrollTop;
    const prev = chapters.findLast((c) => c.offset < y - 2),
      next = chapters.find((c) => c.offset > y + 2);
    const target = {
      ArrowLeft: prev?.offset ?? 0,
      ArrowUp: prev?.offset ?? 0,
      ArrowDown: next?.offset ?? distance(),
      ArrowRight: next?.offset ?? distance(),
      Home: 0,
      End: distance(),
    }[e.key];
    if (target != null) {
      e.preventDefault();
      jumpTo(target);
      schedule();
    }
  };
}
root.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (drag) {
      endDrag(false);
      e.stopPropagation();
      e.preventDefault();
    } else if (controls.open) {
      e.preventDefault();
      e.stopPropagation();
      closeTools();
    }
  }
});
function enter({ index = 0, light, still = false, hash = "", y = 0, focus = false } = {}) {
  root.hidden = false;
  signed = false;
  paused = still;
  if (typeof light === "boolean" && !userTone) prefs.tone = light ? "paper" : "ink";
  applyPrefs();
  useScene(index);
  measure();
  if (hash && titles.find((t) => t.el.id === hash))
    goHere(
      titles.find((t) => t.el.id === hash),
      false
    );
  else {
    jumpTo(y);
    if (focus) q("#essay-heading").focus({ preventScroll: true });
  }
  schedule();
}
function exit() {
  closeTools(false);
  endDrag(false);
  ink.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  root.hidden = true;
}
let userTone = false;
try {
  userTone = !!localStorage.getItem(prefsKey);
} catch {}
all("button[data-tone],button.reset").forEach((button) =>
  button.addEventListener("click", () => (userTone = true))
);
root.dataset.ready = "";
const observer = new ResizeObserver(() => {
  if (active()) measure();
});
observer.observe(root);
observer.observe(q(".column"));
observer.observe(scrollBox);
eventTarget.addEventListener("scroll", schedule, { passive: true });
window.addEventListener("resize", measure, { passive: true });
window.addEventListener("blur", () => endDrag(false));
document.fonts.ready.then(measure);
if (embedded) window.nebelaArticle = { enter, exit, measure, active, closeTools };
else {
  useScene(0);
  applyPrefs();
  measure();
  const hash = location.hash.slice(1);
  if (hash)
    document.fonts.ready.then(() => {
      const target = titles.find((t) => t.el.id === hash);
      if (target) goHere(target, false);
    });
  window.addEventListener("popstate", () => {
    const target = titles.find((t) => t.el.id === location.hash.slice(1));
    if (target) goHere(target, false);
  });
}
