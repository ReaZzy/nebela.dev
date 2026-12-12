// A small detail from the same negative. Use the actual scale on both axes
// even when the margin is too short to show a whole cliff.
function marginCrop(cfg, pic, w, h, reserve) {
  // Left, right, and the feature that should sit just below the reader.
  const [a, b, y, minBottom] = cfg.margin;
  const unit = ((b - a) * 1333 * pic.naturalWidth) / (2000 * w * pic.naturalHeight);
  const bottom = clamp(y + unit * (h - reserve), minBottom, 1300);
  const frame = project(cfg, pic, w, h, a, b - a, bottom);
  frame.strength = (x, y) => phase(y, 0, reserve * 0.9);
  return frame;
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
  const w = pacePrint.clientWidth,
    available = lane.clientHeight,
    figure = walker.offsetWidth;
  if (!w || !available) return;
  const text = customLine || settings.writing.copy;
  const key = [
    w,
    available,
    figure,
    pick,
    nightInk(),
    text,
    document.fonts.check("16px GMono"),
  ].join("|");
  if (key !== paceKey) {
    const h = available;
    const reserve = Math.ceil(figure * 0.88) + 2;
    const frame = marginCrop(cfg, pic, w, h, reserve);
    const { print, feet } = finishPrint(inkRows(frame, cfg, text, true));
    paceKey = key;
    paceMap = frame;
    paceGround = feet.map((edge, x) => {
      const px = frame.fromX(x);
      if (cfg.id === "water") return clamp(frame.toY(708), reserve, h - 5);
      let level = edge;
      // Use the same footholds as the full-size figure. The top of the
      // photograph is a crop through the ice and is never part of the track.
      if (cfg.id === "glacier" && px < 530) level = Math.max(edge, frame.toY(interp(iceLedge, px)));
      if (cfg.id === "cliff") {
        const rock = Math.max(edge, frame.toY(interp(coastalLedge, px)));
        level = mix(frame.toY(943), rock, phase(px, 1040, 1118));
      }
      const headroom = reserve + Math.min(7, h * 0.115);
      if (level < headroom) {
        const top = frame.toY(0);
        level = mix(reserve, headroom, phase(level, Math.max(top, 0), headroom));
      }
      return clamp(level, reserve, h - 4);
    });
    paceWidth = w;
    lane.style.setProperty("--rangeHeight", h + "px");
    for (const c of [pacePrint, paceTrace]) {
      c.width = print.width;
      c.height = print.height;
      const ctx = c.getContext("2d");
      if (c === pacePrint) ctx.drawImage(print, 0, 0);
      else {
        ctx.scale(c.width / w, c.height / h);
        ctx.beginPath();
        paceGround.forEach((v, x) => ctx.lineTo(x, v));
        ctx.lineJoin = "round";
        ctx.lineWidth = 1.12;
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
  const ix = Math.floor(x);
  const ground = mix(paceGround[ix], paceGround[Math.min(ix + 1, paceWidth - 1)], fract(x));
  const slope =
    (paceGround[clamp(ix + 3, 0, paceWidth - 1)] - paceGround[clamp(ix - 3, 0, paceWidth - 1)]) / 6;
  const lean = clamp(Math.atan(slope) * 14, -7, 7);
  walker.style.transform = shiftCSS(
    x - width * 0.5,
    ground - width * 0.864 + Math.abs(step) * 0.47
  );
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
  tr(paceBack, rot(-28 + step * 26, 59, 71));
  tr(paceFront, rot(28 - step * 26, 59, 71));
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
