export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
const transform = (el: Element | null, value: string) => el?.setAttribute("transform", value);

// Resolve the SVG parts once. The animation loop only updates geometry.
export function bindFigure(figure: SVGElement) {
  return {
    legs: figure.querySelectorAll(".back,.front"),
    body: figure.querySelector(".body"),
    arm: figure.querySelector(".tug"),
    finger: figure.querySelector(".finger"),
    nod: figure.querySelector(".nod"),
    blink: figure.querySelector(".blink"),
    typeleft: figure.querySelector(".typeleft"),
    typeright: figure.querySelector(".typeright"),
    scope: figure.querySelector(".scope"),
  };
}
type Figure = ReturnType<typeof bindFigure>;

// The leading toe lands, stays planted for the contact portion of the stride,
// and lifts as the other leg takes the weight. Solve the knee between hip and toe.
export function poseLegs(
  figure: Figure,
  speed: number,
  y: number,
  stride: number,
  size: number,
  run: boolean,
  incline: number,
  groundAtOffset: (offset: number) => number
) {
  const hipX = run ? 54 : 59;
  const bounce = Math.sin(4 * Math.PI * stride) * speed * (run ? 3.5 : 1.55);
  const hipY = (run ? 66 : 71) - bounce;
  const unit = size / 120;
  const strideLength = run ? 92 : 58;
  const contact = run ? 0.31 : 0.515;
  figure.legs.forEach((leg, j) => {
    const phase = (stride + j * 0.5) % 1;
    const t = clamp((phase - contact) / (1 - contact), 0, 1);
    const rise = Math.sin(t * Math.PI);
    const distance = phase < contact ? contact / 2 - phase : contact * (t * t * (3 - 2 * t) - 0.5);
    const dx = (j ? 11 : -11) * (1 - speed) + distance * strideLength * speed;
    const footX = hipX + dx;
    const underFoot = groundAtOffset((footX - 60) * unit);
    const footY = 100 + clamp((underFoot - y) / unit, -7, 7) - rise * (run ? 25 : 10) * speed;
    const dy = footY - hipY;
    const length = Math.hypot(dx, dy) || 1;
    const bend = Math.sqrt(Math.max(1, (run ? 19.1 : 17.05) ** 2 - length ** 2 / 4));
    const kx = (footX + hipX) / 2 + (bend * dy) / length;
    const ky = (footY + hipY) / 2 - (bend * dx) / length;
    leg.children[0].setAttribute("d", `M${hipX} ${hipY}L${kx} ${ky}L${footX} ${footY}`);
    if (run)
      leg.children[1].setAttribute(
        "d",
        `M${footX + (kx - footX) * 0.42} ${footY + (ky - footY) * 0.42}L${footX} ${footY}`
      );
    transform(
      leg.lastElementChild,
      `translate(${footX} ${footY}) rotate(${rise * speed * (run ? 47 : 14)}) scale(${run ? 1.12 : 0.94})`
    );
  });
  transform(
    figure.arm,
    "rotate(" + (incline * -25 + Math.sin(stride * Math.PI * 2) * speed * 7) + " 46 50)"
  );
  const lean = incline * 13 + (run ? 4 : 2) * Math.cos(stride * Math.PI * 2) * speed;
  transform(figure.body, `translate(0 ${-bounce}) rotate(${lean} ${hipX} ${hipY})`);
}

export function animateFigure(figure: Figure, time: number) {
  const nod = figure.nod;
  transform(nod, `rotate(${Math.sin(time * 1.65) * 2} 60 41)`);
  const blink = figure.blink;
  if (blink) blink.setAttribute("opacity", time % 4.6 > 4.46 ? "0" : "1");
  if (figure.typeleft) {
    transform(figure.typeleft, `rotate(${Math.sin(time * 18) * 3} 25 52)`);
    transform(figure.typeright, `rotate(${Math.sin(time * 18 + 2) * 3} 52 55)`);
  } else if (figure.scope) {
    const lift = clamp((Math.sin(time * 1.4 - 1) - 0.2) * 1.6, 0, 1);
    transform(figure.finger, "translate(0 " + (lift > 0.98 && time % 4.5 < 1.9 ? 1 : 0) + ")");
    transform(figure.scope, `rotate(${-lift * 39} 41 56)`);
    transform(nod, `rotate(${lift * 9} 60 41)`);
  }
}
