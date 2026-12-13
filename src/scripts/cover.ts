import { setScene, turning } from "./landscape";
import type { Scene } from "@/content/terrain";
const rail = document.querySelector<HTMLElement>(".rail")!;
const frames = [...rail.querySelectorAll("a")];
const view = document.querySelector<HTMLAnchorElement>("#view")!;
const label = view.querySelector("span")!;
const arrows = document.querySelector<HTMLElement>(".arrows")!;
const small = matchMedia("(max-width:48rem) and (max-height:45.99rem), (max-width:369px)");
let selected = 0;

function select(index: number, focus = false) {
  if (turning()) return;
  const changed = index !== selected;
  selected = (index + frames.length) % frames.length;
  const frame = frames[selected];
  const id = frame.dataset.place as Scene;
  setScene(id);
  try {
    sessionStorage.setItem("reading-scene", id);
  } catch {
    /* Optional storage */
  }
  history.replaceState({ ...history.state, scene: id }, "");
  view.href = frame.href;
  label.textContent = "View " + frame.dataset.label;
  if (changed && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    label.animate(
      [
        { opacity: 0, transform: "translateY(4px)" },
        { opacity: 1, transform: "none" },
      ],
      165
    );
  frames.forEach((f, i) => {
    f.tabIndex = i === selected ? 0 : -1;
    f.setAttribute("aria-pressed", String(i === selected));
  });
  if (focus) frame.focus({ preventScroll: true });
  if (rail.scrollWidth > rail.clientWidth)
    rail.scrollLeft = frame.offsetLeft - (rail.offsetWidth - frame.offsetWidth) / 2;
}

rail.setAttribute("role", "toolbar");
arrows.hidden = false;
const orient = () =>
  rail.setAttribute("aria-orientation", small.matches ? "horizontal" : "vertical");
small.addEventListener("change", orient);
orient();
frames.forEach((frame, i) => {
  frame.setAttribute("role", "button");
  frame.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (i === selected && !turning()) return;
    event.preventDefault();
    select(i, true);
  });
  frame.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const offsets: Record<string, number> = {
      ArrowLeft: i - 1,
      ArrowRight: i + 1,
      ArrowUp: i - 1,
      ArrowDown: i + 1,
      Home: 0,
      End: frames.length - 1,
      " ": i,
    };
    if (event.key === " " && i === selected) {
      event.preventDefault();
      frame.click();
      return;
    }
    if (Object.hasOwn(offsets, event.key)) {
      event.preventDefault();
      select(offsets[event.key], true);
    }
  });
});
arrows
  .querySelectorAll("button")
  .forEach((el, i) => el.addEventListener("click", () => select(selected + (i ? 1 : -1))));
document
  .querySelector(".land")!
  .addEventListener("travel", (event) => select(selected + (event as CustomEvent<number>).detail));
const previous = history.state?.scene ?? new URLSearchParams(location.search).get("scene");
select(
  Math.max(
    0,
    frames.findIndex((el) => el.dataset.place === previous)
  )
);
label.setAttribute("aria-live", "polite");
