function createWalker(cut, moving) {
  const q = (selector, from = cut) => from.querySelector(selector);
  const all = (selector, from) => Array.from(from.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const figure = q(".figure"),
    path = q(".line path");
  const track = q(".line", cut);
  let scene, previous, swimming;
  const legs = all(".back,.front", figure),
    torso = q(".body", figure);
  const swim = document.createElementNS("http://www.w3.org/2000/svg", "g");
  swim.innerHTML =
    '<path stroke="var(--fir)" stroke-width="6" fill="none" d="M7 105q11-6 22 0t22 0 22 0 22 0 22 0"/>';
  const head = q(".nod", torso).cloneNode(true);
  head.setAttribute("transform", "translate(-22 57) scale(1.45) rotate(18 62 25)");
  swim.append(head);
  figure.append(swim);
  function useScene(route) {
    if (scene === route) return;
    scene = route;
    previous = undefined;
    const { w, h, ground, img } = scene;
    if (img && q("img", cut).getAttribute("src") !== img) q("img", cut).src = img;
    cut.style.width = Math.min(100, (w / 150) * 100) + "%";
    cut.style.aspectRatio = w + "/" + h;
    cut.style.setProperty("--walker", (16 / w) * 100 + "%");
    q(".line", cut).setAttribute("viewBox", "0 0 " + w + " " + h);
    path.setAttribute("d", "M" + ground.map((y, i) => i + 0.5 + " " + y).join("L"));
  }
  function walk(t) {
    if (previous === t) return;
    previous = t;
    const { w, h, ground, water } = scene;
    const x = 8 + (w - 16) * t;
    const a = Math.floor(x - 0.5),
      f = x - 0.5 - a;
    const y = ground[a] * (1 - f) + ground[a + 1] * f;
    const step = moving() ? Math.sin((x - 8) * 0.48) : 0;
    const xPosition = (x / w) * 100 + "%";
    if (cut.parentElement.dataset.trail === "glimpse") cut.style.setProperty("--x", xPosition);
    figure.style.left = xPosition;
    figure.style.top = ((y - 13.84) / h) * 100 + "%";
    const wet = x < water;
    if (swimming !== wet) {
      swimming = wet;
      for (const leg of legs) leg.style.display = wet ? "none" : "";
      torso.style.display = wet ? "none" : "";
      swim.style.display = wet ? "" : "none";
    }
    if (!wet)
      for (const [i, g] of legs.entries()) {
        g.setAttribute("transform", "rotate(" + (i ? -1 : 1) * (-25 + step * 17) + " 59 71)");
      }
    if (!wet)
      torso.setAttribute(
        "transform",
        "rotate(" + (step * 2 - clamp((ground[a + 3] - ground[a - 3]) * 1.6, -7, 7)) + " 59 71)"
      );
    track.style.clipPath =
      "inset(0 " + (t === 1 ? 0 : t === 0 ? 100 : 100 * (1 - x / w)) + "% 0 0)";
  }

  return { useScene, walk };
}
