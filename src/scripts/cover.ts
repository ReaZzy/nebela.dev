import type { Scene } from "@/content/terrain";

export function initCover(
  rail: HTMLElement,
  initial: Scene,
  setScene: (id: Scene, morph: boolean) => void,
  turning: () => boolean,
  signal: AbortSignal,
  morph: boolean
) {
  const frames = [...rail.querySelectorAll("a")];
  const view = document.querySelector<HTMLAnchorElement>("#view")!;
  const label = view.querySelector("span")!;
  const icon = view.querySelector(".icon")!;
  const arrows = document.querySelector<HTMLElement>(".arrows")!;
  const small = matchMedia("(max-width:48rem)");
  let selected = -1;

  function select(index: number, focus = false, force = false) {
    if (!force && turning()) return;
    const changed = selected >= 0 && index !== selected;
    selected = (index + frames.length) % frames.length;
    const frame = frames[selected];
    const id = frame.dataset.place as Scene;
    setScene(id, force && morph);
    try {
      sessionStorage.setItem("reading-scene", id);
    } catch {
      /* Optional storage */
    }
    history.replaceState({ ...history.state, scene: id }, "");
    view.href = frame.href;
    label.textContent = "View " + frame.dataset.label;
    if (changed && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const enter = [
        { opacity: 0, transform: "translateY(4px)" },
        { opacity: 1, transform: "none" },
      ];
      label.animate(enter, 165);
      // Only the mobile arrow follows the text width. Bring it in with the
      // new caption while the link and its tap target stay in place.
      if (small.matches) icon.animate(enter, 165);
    }
    frames.forEach((f, i) => {
      f.tabIndex = i === selected ? 0 : -1;
      f.setAttribute("aria-pressed", String(i === selected));
    });
    if (focus) frame.focus({ preventScroll: true });
    if (small.matches && rail.scrollWidth > rail.clientWidth)
      rail.scrollLeft = frame.offsetLeft - (rail.offsetWidth - frame.offsetWidth) / 2;
  }

  rail.setAttribute("role", "toolbar");
  const orient = () =>
    rail.setAttribute("aria-orientation", small.matches ? "horizontal" : "vertical");
  small.addEventListener("change", orient, { signal });
  orient();
  frames.forEach((frame, i) => {
    frame.setAttribute("role", "button");
    frame.addEventListener(
      "click",
      (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (i === selected && !turning()) return;
        event.preventDefault();
        select(i, true);
      },
      { signal }
    );
    frame.addEventListener(
      "keydown",
      (event) => {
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
      },
      { signal }
    );
  });
  arrows.querySelectorAll("button").forEach((el, i) => {
    el.addEventListener("click", () => select(selected + (i ? 1 : -1)), { signal });
    el.disabled = false;
  });
  document
    .querySelector(".land")!
    .addEventListener(
      "travel",
      (event) => select(selected + (event as CustomEvent<number>).detail),
      { signal }
    );

  const initialIndex = frames.findIndex((el) => el.dataset.place === initial);
  select(Math.max(0, initialIndex), false, true);
  label.setAttribute("aria-live", "polite");
}
