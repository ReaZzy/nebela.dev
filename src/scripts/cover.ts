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
  const arrows = document.querySelector<HTMLElement>(".arrows")!;
  const status = arrows.querySelector<HTMLElement>('[role="status"]')!;
  const small = matchMedia("(max-width:48rem)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let selected = -1;

  function updateEdges() {
    rail.toggleAttribute("data-before", rail.scrollLeft > 1);
    rail.toggleAttribute("data-after", rail.scrollWidth - rail.clientWidth - rail.scrollLeft > 1);
  }

  function centerFrame(animate = false) {
    if (!small.matches || selected < 0) return;
    const frame = frames[selected];
    rail.scrollTo({
      left: frame.offsetLeft - (rail.clientWidth - frame.offsetWidth) / 2,
      behavior: animate && !reduced.matches ? "smooth" : "instant",
    });
    updateEdges();
  }

  rail.addEventListener("scroll", updateEdges, { signal });
  const resize = new ResizeObserver(() => centerFrame());
  resize.observe(rail);
  signal.addEventListener("abort", () => resize.disconnect(), { once: true });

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
    // A shared URL takes precedence over history on reload and Back. Keep
    // that parameter in sync without adding it to ordinary home visits.
    const url = new URL(location.href);
    if (changed && url.searchParams.has("scene")) url.searchParams.set("scene", id);
    history.replaceState({ ...history.state, scene: id }, "", url);
    if (changed) status.textContent = frame.dataset.label!;
    frames.forEach((f, i) => {
      if (i === selected) f.title = "Open photo: " + f.dataset.label;
      else f.removeAttribute("title");
      f.tabIndex = i === selected ? 0 : -1;
      f.setAttribute("aria-pressed", String(i === selected));
    });
    if (focus) frame.focus({ preventScroll: true });
    centerFrame(changed);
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
        if (i === selected) return;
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
}
