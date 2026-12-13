// The thumbnails belong to fixed frames. Selecting one changes only its state,
// never the row box, so a finger can scrub the film from either end.
const pile = $(".n5-roll", leaf);
const photoPair = pile;
const rows = $$(".n5-row", pile);
const printButtons = rows.map((button) => $("img", button));
let swipeStart = null,
  dragged = false,
  requestedFrame = null,
  retryFrame;
function contactPrint() {
  if (sheet.dataset.page !== "writing" || closeup) return;
  for (const [i, button] of rows.entries()) {
    const { id, name, alt } = places[i];
    const image = printButtons[i];
    const selected = i === pick;
    if (!image.dataset.photo) {
      image.draggable = false;
      image.width = 132;
      image.height = 88;
      image.dataset.photo = id;
      image.src = linkFor(id, true);
    }
    if (button.getAttribute("aria-pressed") === String(selected)) continue;
    button.tabIndex = selected ? 0 : -1;
    button.setAttribute("aria-pressed", String(selected));
    image.toggleAttribute("data-current-photo", selected);
    const action = selected ? "Open original photo" : "Show landscape";
    button.title = action + " · " + name;
    button.setAttribute("aria-label", pad(i + 1) + " · " + name + ". " + action + ". " + alt);
  }
  if (requestedFrame === pick) requestedFrame = null;
}
function printSnapshot() {
  return pick;
}
function shufflePrints(before) {
  if (typeof before !== "number" || before === pick || !motionOK()) return;
  const number = $(".n5-no", rows[pick]);
  artistMotion(
    number,
    [
      { opacity: 0.5, translate: "-2px 0" },
      { opacity: 1, translate: "0 0" },
    ],
    180
  );
}
// Keep only the final destination if the previous print is still developing.
function requestFrame(target) {
  clearTimeout(retryFrame);
  if (closeup || sheet.dataset.page !== "writing" || target === pick) {
    requestedFrame = null;
    return;
  }
  requestedFrame = target;
  if (changingPlace()) {
    retryFrame = setTimeout(() => requestFrame(target), 60);
    return;
  }
  choosePlace(target);
}
pile.addEventListener("keydown", (event) => {
  if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.repeat && ["Enter", " "].includes(event.key)) event.preventDefault();
  // A short, wide viewport holds two columns of four prints.
  const across = rows[4].offsetLeft === rows[0].offsetLeft ? 1 : 4;
  const keys = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -across, ArrowRight: across };
  const dir = keys[event.key];
  const end = event.key === "End";
  if (!dir && !end && event.key !== "Home") return;
  event.preventDefault();
  if (event.repeat) return;
  const n = dir ? placeIndex((requestedFrame ?? pick) + dir) : end ? rows.length - 1 : 0;
  requestFrame(n);
  rows[n].focus({ preventScroll: true });
});
pile.addEventListener("click", (event) => {
  const button = event.target.closest("[data-pick]");
  if (!button || (dragged && event.detail)) return;
  const n = Number(button.dataset.pick);
  const same = n === pick;
  requestFrame(n);
  if (same) album(button);
});
pile.onpointerdown = (event) => {
  if (event.button !== 0 || !event.isPrimary) return;
  dragged = false;
  swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
};
pile.onpointermove = (event) => {
  if (!event.buttons || event.pointerId !== swipeStart?.id) return;
  if (!dragged) {
    const dy = Math.abs(event.clientY - swipeStart.y);
    if (dy < 7 || dy < Math.abs(event.clientX - swipeStart.x)) return;
    pile.setPointerCapture?.(event.pointerId);
    dragged = true;
  }
  const { top, height, left, width } = pile.getBoundingClientRect();
  const columns = rows[4].offsetLeft === rows[0].offsetLeft ? 1 : 2;
  const count = rows.length / columns;
  const column = clamp(Math.floor(((event.clientX - left) / width) * columns), 0, columns - 1);
  const n =
    column * count + clamp(Math.floor(((event.clientY - top) / height) * count), 0, count - 1);
  if (n !== (requestedFrame ?? pick)) requestFrame(n);
};
pile.onpointercancel =
  pile.onpointerup =
  pile.onlostpointercapture =
    () => {
      swipeStart = null;
    };
function releaseRail() {
  clearTimeout(retryFrame);
  requestedFrame = swipeStart = null;
  dragged = false;
}
