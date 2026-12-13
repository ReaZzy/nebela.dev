// Keep the preceding exposure intact until the browser has decoded its replacement.
export function createExposure(plate: HTMLElement) {
  const print = plate.querySelector<HTMLElement>(".print")!;
  const ridge = plate.querySelector<SVGElement>(".ridge")!;
  let previous: HTMLElement | undefined;
  let revision = 0;
  function freeze() {
    revision++;
    if (previous) return;
    previous = print.cloneNode() as HTMLElement;
    previous.style.backgroundImage = getComputedStyle(print).backgroundImage;
    print.after(previous);
  }
  function clear() {
    revision++;
    previous?.remove();
    previous = undefined;
    for (const layer of [ridge, print]) layer.getAnimations().forEach((a) => a.cancel());
  }
  async function reveal(points: readonly number[]) {
    const token = ++revision;
    const image = new Image();
    const background = getComputedStyle(print).backgroundImage;
    if (!background.startsWith("url(")) return clear();
    image.src = background.slice(5, -2);
    try {
      await image.decode();
    } catch {
      if (token === revision) clear();
      return;
    }
    if (token !== revision) return;
    const initial = !previous;
    const duration = initial ? 540 : 320;
    if (previous) {
      const old = previous;
      previous = undefined;
      const fade = old.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration,
        easing: "ease-in-out",
      });
      fade.onfinish = () => old.remove();
    }
    ridge
      .querySelector("polyline")!
      .setAttribute(
        "points",
        points.map((y, i) => [(1000 * i) / (points.length - 1), y].join(",")).join(" ")
      );
    ridge.animate(
      [
        { strokeDashoffset: "1", opacity: 0 },
        { strokeDashoffset: ".65", opacity: 0.78, offset: 0.21 },
        { strokeDashoffset: "0", opacity: 0.52, offset: 0.64 },
        { strokeDashoffset: "0", opacity: 0 },
      ],
      duration
    );
    print.animate(
      [
        { opacity: initial ? 0.38 : 0.85, filter: "grayscale(1) contrast(1.35)" },
        { opacity: 1, filter: "grayscale(0) contrast(1)" },
      ],
      { duration, easing: "ease-out" }
    );
  }
  return { freeze, clear, reveal };
}
