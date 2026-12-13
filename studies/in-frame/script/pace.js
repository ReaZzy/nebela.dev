// Fit the trail and the walker before making the print. A tall mountain
// gets a narrower print, at the exact same scale in both dimensions.
function marginCrop(cfg, pic, width, h, reserve) {
  const [a, b, detail] = cfg.margin;
  let summit = Infinity,
    foot = detail;
  for (let px = a; px <= b; px += 2) {
    const level = readingTrail(cfg, px, interp(cfg.ridge, px));
    summit = Math.min(summit, level);
    foot = Math.max(foot, level);
  }
  const aspect = (2000 * pic.naturalHeight) / (1333 * pic.naturalWidth);
  const scale = (h - reserve - 2) / ((foot - summit) * aspect);
  const w = Math.max(1, Math.min(width, Math.floor((b - a) * scale)));
  const bottom = summit + ((h - reserve) * (b - a)) / (w * aspect);
  const frame = project(cfg, pic, w, h, a, b - a, bottom);
  frame.strength = (x, y) => phase(y, 1, reserve * 0.9);
  return frame;
}
// The water and the left-hand shelf of ice are inside the silhouette.
// Onshore the trail rejoins the actual edge of the landscape mask.
function readingTrail(cfg, px, edge) {
  if (cfg.id === "water") return 674;
  if (cfg.id === "cliff")
    return mix(928, Math.max(edge, interp(coastalLedge, px)), phase(px, 1040, 1082));
  if (cfg.id === "glacier" && px < 550)
    return mix(Math.max(edge, interp(iceLedge, px)), edge, phase(px, 518, 550));
  return edge;
}
const lane = $("#paceLane"),
  walker = $("#paceWalker"),
  meter = $("#readPosition"),
  pct = $("output", lane);
walker.innerHTML = cast.travel;
const paceBody = $(".body", walker),
  paceFront = $(".front", walker),
  paceBack = $(".back", walker);
const pacePrint = $("canvas", lane);
const paceTrace = document.createElement("canvas");
paceTrace.className = "routeInk";
paceTrace.ariaHidden = "true";
lane.insertBefore(paceTrace, walker);
let paceKey = "",
  paceGround = null,
  paceWidth = 0,
  paceFrame = 0,
  paceMap = null;

// The waterline cuts across the shoulders. The head is from the same
// drawing. Scrubbing the text, even backwards, turns the swimmer's stroke.
const paceSwimmer = document.createElementNS("http://www.w3.org/2000/svg", "g");
paceSwimmer.innerHTML =
  '<path stroke="#70bda1" stroke-width="9" stroke-linecap="round"/><path stroke="var(--fresh)" stroke-width="4" stroke-linecap="round" d="M5 104q8-3 15 0t17 0m4 0q8 3 19 0t19 0"/>';
paceSwimmer.append($(".nod", paceBody).cloneNode(true));
$("svg", walker).append(paceSwimmer);

function measurePace() {
  if (!readingNow() || lane.hidden) return;
  const cfg = places[pick],
    pic = $("#p" + cfg.id);
  if (!pic.naturalWidth || !lane.clientWidth || !$("#cut-" + cfg.id).complete) return;
  const width = lane.clientWidth,
    available = lane.clientHeight,
    figure = walker.offsetWidth;
  if (!width || !available) return;
  const text = customLine || settings.writing.copy;
  const key = [
    width,
    available,
    figure,
    pick,
    nightInk(),
    text,
    document.fonts.check("16px GMono"),
  ].join("|");
  if (key !== paceKey) {
    const h = available;
    const reserve = Math.ceil(figure * 0.85) + 1;
    const frame = marginCrop(cfg, pic, width, h, reserve);
    const w = frame.W;
    const { print, edge } = finishPrint(inkRows(frame, cfg, text, true));
    paceKey = key;
    paceMap = frame;
    // Keep fine peaks intact. Average only the neighbouring pixels
    // under each foot so an individual letter cannot throw the step.
    paceGround = edge.map((v, x) => {
      const px = frame.fromX(x + 0.5);
      const neighbours = (edge[Math.max(0, x - 1)] + edge[Math.min(w - 1, x + 1)]) / 2;
      const lip = v + clamp((neighbours - v) * 0.35, -0.75, 0.75);
      return frame.toY(readingTrail(cfg, px, frame.fromY(lip)));
    });
    paceWidth = w;
    lane.style.setProperty("--rangeWidth", w + "px");
    lane.style.setProperty("--pace-left", (width - w) / 2 + "px");
    lane.style.setProperty("--rangeHeight", h + "px");
    for (const c of [pacePrint, paceTrace]) {
      c.width = print.width;
      c.height = print.height;
      const ctx = c.getContext("2d");
      if (c === pacePrint) ctx.drawImage(print, 0, 0);
      else {
        ctx.scale(c.width / w, c.height / h);
        ctx.beginPath();
        paceGround.forEach((v, x) => ctx.lineTo(x + 0.5, v));
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.lineWidth = 1;
        ctx.strokeStyle = getComputedStyle(root).getPropertyValue("--fresh");
        ctx.stroke();
      }
    }
  }
  matchPace();
}
function matchPace() {
  paceFrame = 0;
  if (!readingNow() || !paceGround || lane.hidden) return;
  const ratio = clamp(reader.scrollTop / Math.max(1, reader.scrollHeight - reader.clientHeight));
  const amount = Math.round(100 * ratio),
    width = walker.offsetWidth;
  const inset = width * 0.51;
  const x = inset + ratio * Math.max(1, paceWidth - 2 * inset);
  const step = motionOK() ? Math.sin((x - inset) * 0.48) : 0;
  const ix = Math.floor(x - 0.5);
  const ground = mix(paceGround[ix], paceGround[Math.min(ix + 1, paceWidth - 1)], fract(x - 0.5));
  const slope =
    (paceGround[clamp(ix + 3, 0, paceWidth - 1)] - paceGround[clamp(ix - 3, 0, paceWidth - 1)]) / 6;
  const lean = clamp(Math.atan(slope) * 14, -7, 7);
  walker.style.transform =
    "translate3d(" +
    round(x - width * 0.5) +
    "px," +
    round(ground - width * 0.864 + Math.abs(step) * 0.18) +
    "px,0)";
  const coast = places[pick].id === "cliff";
  const water = places[pick].id === "water" || (coast && paceMap.fromX(x) < 1060);
  for (const g of [paceBody, paceBack, paceFront]) g.style.display = water ? "none" : "";
  paceSwimmer.style.display = water ? "" : "none";
  if (water) {
    tr(paceSwimmer.lastElementChild, "translate(-22 57) scale(1.45) rotate(18 62 25)");
    paceSwimmer.firstElementChild.setAttribute(
      "d",
      "M17 101 Q39 " + round(71 + 18 * step) + " 56 101"
    );
  }
  tr(paceBack, rot(-26 + step * 18, 59, 71));
  tr(paceFront, rot(25 - step * 18, 59, 71));
  tr(paceBody, rot(2 * step - lean, 59, 71));
  const travelled = ratio === 0 ? 0 : ratio === 1 ? 100 : (100 * x) / paceWidth;
  paceTrace.style.clipPath = "inset(0 " + (100 - travelled) + "% 0 0)";
  meter.value = Math.round(ratio * 1000);
  meter.setAttribute("aria-valuetext", amount + " percent through the article");
  pct.textContent = amount + "%";
}
function schedulePace() {
  if (!paceFrame && readingNow()) paceFrame = requestAnimationFrame(matchPace);
}
meter.oninput = () => {
  reader.scrollTop = ((reader.scrollHeight - reader.clientHeight) * meter.value) / 1000;
  matchPace();
};
meter.onkeydown = (e) => {
  const dir = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[
    e.key
  ];
  if (!dir) return;
  e.preventDefault();
  reader.scrollBy({
    top: dir * (reader.clientHeight - lane.clientHeight) * 0.77,
    behavior: motionOK() ? "smooth" : "auto",
  });
};
reader.addEventListener("scroll", schedulePace, { passive: true });
const paceResize = new ResizeObserver(() => {
  if (readingNow()) measurePace();
});
paceResize.observe(lane);
paceResize.observe(story);
function paceTransition(opening) {
  if (!motionOK() || reader.scrollTop > 1) return;
  const full = { opacity: 1, visibility: "visible", transform: "none" };
  const retreat = {
    opacity: 0,
    visibility: "visible",
    transform: "translateY(17px)",
    clipPath: "inset(0 0 94% 0)",
  };
  const held = { ...full, clipPath: "inset(0)" };
  turn(vista, opening ? [held, retreat] : [retreat, held], opening ? 226 : 215);
  if (opening) {
    turn(
      lane,
      [
        { opacity: 0, translate: "0 17px" },
        { opacity: 1, translate: "0 0" },
      ],
      220,
      100
    );
    const second = $("#reading > p:nth-of-type(2)");
    turn(
      second,
      [
        { opacity: 0, translate: "0 8px" },
        { opacity: 1, translate: "0 0" },
      ],
      196,
      105
    );
    if (second.nextElementSibling)
      turn(second.nextElementSibling, [{ opacity: 0 }, { opacity: 1 }], 160, 154);
  }
  beam();
}
