// Use the same images as the landscape and viewer. The buttons can address
// an absolute frame or move relative to the live location. The walking
// character can change that location too, even with no control focused.
const wrap = (n) => ((n % scenes.length) + scenes.length) % scenes.length;
const index = () =>
  Math.max(
    0,
    scenes.findIndex((p) => p.id === draft.dataset.place)
  );
const canMove = () =>
  !draft.classList.contains("paused") && !matchMedia("(prefers-reduced-motion:reduce)").matches;
const photos = scenes.map((p) => document.getElementById("p" + p.id).getAttribute("src"));
const inside = (selector) => [...intro.querySelectorAll(selector)];
let lastIndex, requested, pending;

function syncPhotos() {
  const i = index();
  const moved = lastIndex !== undefined && lastIndex !== i;
  const direction = wrap(i - lastIndex) <= scenes.length / 2 ? 1 : -1;
  lastIndex = i;
  intro.style.setProperty("--index", i);
  intro.style.setProperty("--progress", i / (scenes.length - 1));
  for (const el of inside("img[data-photo], img[data-frame]")) {
    const relative = el.hasAttribute("data-photo");
    const j = relative ? wrap(i + Number(el.dataset.photo)) : Number(el.dataset.frame);
    el.draggable = false;
    el.toggleAttribute("data-current-photo", j === i);
    if (el.getAttribute("src") === photos[j]) continue;
    el.setAttribute("src", photos[j]);
    if (el.hasAttribute("data-alt")) el.alt = scenes[j].alt;
    if (moved && relative && canMove()) {
      el.animate(
        [
          { opacity: 0.55, translate: direction * 4 + "px 0" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 185, easing: "cubic-bezier(.15,.83,.3,1)" }
      );
    }
  }
  for (const el of inside("[data-place-name]")) el.textContent = scenes[i].name;
  for (const el of inside("[data-number]")) el.textContent = String(i + 1).padStart(2, "0");
  for (const el of inside("[data-pick]")) {
    const n = Number(el.dataset.pick);
    const name = String(n + 1).padStart(2, "0") + " · " + scenes[n].name;
    el.setAttribute("aria-pressed", String(n === i));
    if (el.closest('[role="toolbar"]')) el.tabIndex = n === i ? 0 : -1;
    if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", "Show " + name);
    if (el.hasAttribute("data-open")) {
      el.title = (n === i ? "Open original photo · " : "Show ") + scenes[n].name;
      el.setAttribute("aria-label", (n === i ? "Open original photo · " : "Show ") + name);
    } else if (!el.title) el.title = scenes[n].name;
  }
  for (const el of inside("input[data-slide]")) {
    if (requested === undefined || requested === i) el.value = i;
    el.setAttribute("aria-valuetext", scenes[Number(el.value)].name);
  }
  for (const el of inside("a[href='#photos']")) {
    if (!el.textContent.trim() || el.querySelector("img[data-photo='0']"))
      el.setAttribute("aria-label", "Open photos · " + scenes[i].name);
  }
  if (requested === i) requested = undefined;
  if (moved)
    intro.dispatchEvent(new CustomEvent("photochange", { detail: { index: i, direction } }));
}

// Native stepPlace declines input while a ridge is developing. Retain the
// last requested frame during a drag so the scrubber and final scene agree.
function pickPhoto(n) {
  requested = wrap(n);
  clearTimeout(pending);
  function tryPick() {
    if (requested === undefined) return;
    if (!onLanding()) {
      requested = undefined;
      return;
    }
    const turn = new CustomEvent("landingpick", { detail: requested, cancelable: true });
    intro.dispatchEvent(turn);
    // The renderer accepts a request before the new image is ready. Keep
    // that target for subsequent arrow presses until data-place catches up.
    if (!turn.defaultPrevented) pending = setTimeout(tryPick, 66);
    else if (index() === requested) syncPhotos();
  }
  tryPick();
}

function stepPhoto(step) {
  pickPhoto((requested ?? index()) + step);
}

new MutationObserver(syncPhotos).observe(draft, {
  attributes: true,
  attributeFilter: ["data-place"],
});
intro.addEventListener("input", (e) => {
  if (e.target.matches("input[data-slide]")) pickPhoto(Number(e.target.value));
});
intro.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button || e.defaultPrevented) return;
  if (button.hasAttribute("data-character")) leaf.querySelector(".mast .sign").click();
  if (button.hasAttribute("data-step")) stepPhoto(Number(button.dataset.step));
  if (button.hasAttribute("data-pick")) {
    if (
      button.hasAttribute("data-open") &&
      requested === undefined &&
      index() === Number(button.dataset.pick)
    )
      leaf.querySelector("#shot").click();
    else pickPhoto(Number(button.dataset.pick));
  }
});
intro.addEventListener("keydown", (e) => {
  if (
    e.defaultPrevented ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.shiftKey ||
    e.target.matches("input,textarea,select") ||
    !e.target.closest("[data-swipe], [data-step], [data-pick], a[href='#photos']")
  )
    return;
  const vertical = e.target.closest('[data-swipe="vertical"]');
  const delta =
    { ArrowLeft: -1, ArrowRight: 1 }[e.key] || (vertical && { ArrowUp: -1, ArrowDown: 1 }[e.key]);
  if (!delta && e.key !== "Home" && e.key !== "End") return;
  e.preventDefault();
  if (e.repeat) return;
  if (delta) stepPhoto(delta);
  else pickPhoto(e.key === "Home" ? 0 : scenes.length - 1);
  if (e.target.closest("[data-pick]"))
    intro
      .querySelector('[data-pick="' + (requested ?? index()) + '"]')
      ?.focus({ preventScroll: true });
});

let drag,
  suppressClick = false;
intro.addEventListener("pointerdown", (e) => {
  suppressClick = false;
  const shot = e.target.closest("[data-swipe]");
  if (!shot || e.button !== 0 || !e.isPrimary || e.target.closest("input")) return;
  drag = { source: shot, id: e.pointerId, x: e.clientX, y: e.clientY };
});
intro.addEventListener("dragstart", (e) => {
  if (e.target.closest("[data-swipe]")) e.preventDefault();
});
window.addEventListener("pointermove", (e) => {
  if (e.pointerId !== drag?.id || !e.buttons) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  // The vertical strip is a direct selector. Follow the row under the
  // pointer, even when it crosses several photographs during a handoff.
  if (drag.source.dataset.swipe === "vertical") {
    if (!suppressClick) {
      if (Math.abs(dy) < 8 || Math.abs(dx) > Math.abs(dy)) return;
      drag.source.setPointerCapture?.(e.pointerId);
      suppressClick = true;
    }
    const { top, height } = drag.source.getBoundingClientRect();
    if (!height) return;
    const row = Math.floor(((e.clientY - top) / height) * scenes.length);
    const target = Math.min(scenes.length - 1, Math.max(0, row));
    if (target !== (requested ?? index())) pickPhoto(target);
    return;
  }
  if (suppressClick || Math.abs(dx) < 24 || Math.abs(dy) > Math.abs(dx)) return;
  drag.source.setPointerCapture?.(e.pointerId);
  suppressClick = true;
  stepPhoto(dx < 0 ? 1 : -1);
});
for (const type of ["pointercancel", "pointerup", "blur"])
  window.addEventListener(type, () => {
    drag = null;
  });
intro.addEventListener(
  "click",
  (e) => {
    if (!suppressClick || !e.detail) return;
    suppressClick = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  },
  true
);
