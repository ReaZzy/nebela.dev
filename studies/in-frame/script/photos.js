const pile = $(".prints", root),
  label = $("#shot"),
  placeIndex = (i) => (i + places.length) % places.length;
// A card, its typed landscape and the first frame in the album share one negative.
const preserved = places.map((p) => linkFor(p.id));
let dragged = false,
  swipeStart = null;
function paperGrain() {
  const tile = draw(4, 4);
  bayer.forEach((v, i) => {
    const g = 17 * v;
    tile.fillStyle = "rgb(" + g + " " + g + " " + g + ")";
    tile.fillRect(i & 3, i >> 2, 1, 1);
  });
  pile.style.setProperty("--paper-dots", "url(" + tile.canvas.toDataURL() + ")");
}
paperGrain();
function album(asInk) {
  const n = rolls.length - 1;
  series(n, pick);
  if (printingPhoto !== asInk) printKey.click();
  go("photos");
}
function contactPrint() {
  printButtons.forEach((card, i) => {
    const j = placeIndex(i + pick),
      p = places[j],
      thumb = $("img", card);
    card.setAttribute("aria-pressed", String(i === 0));
    const name = i === 0 ? "Open the original photograph of " : "Show ";
    card.ariaLabel = card.title = name + p.name;
    if (thumb.getAttribute("src") !== preserved[j]) thumb.src = preserved[j];
    thumb.style.objectPosition = "50% " + p.pos + "%";
  });
}

// Read the live positions, even if a second gesture catches a card in flight.
const printMoves = new WeakMap();
function printSnapshot(next) {
  if (closeup || !motionOK()) return;
  return printButtons.map((card, i) => {
    const id = placeIndex(pick + i),
      style = getComputedStyle(card);
    let echo;
    if (placeIndex(id - next) >= printButtons.length) {
      echo = card.cloneNode(true);
      echo.ariaHidden = true;
      echo.inert = true;
      echo.tabIndex = -1;
    }
    return {
      echo,
      id,
      left: card.offsetLeft,
      top: card.offsetTop,
      transform: style.transform,
      filter: style.filter,
      paper: style.backgroundColor,
      width: card.offsetWidth,
    };
  });
}
function shufflePrints(before, dir) {
  if (!before) return;
  const stride = before[1].left - before[0].left;
  printButtons.forEach((card, i) => {
    printMoves.get(card)?.cancel();
    const seen = before.find((c) => c.id === placeIndex(pick + i));
    const dx = seen ? seen.left - card.offsetLeft : -dir * stride;
    const target = getComputedStyle(card);
    const start = seen
      ? "translateX(" + dx + "px) " + seen.transform
      : "translate(" + dx + "px, 2px) scale(.83) rotate(" + (dir > 0 ? 2 : 0) + "deg)";
    const end = target.transform;
    const frames = [
      {
        transform: start,
        filter: seen?.filter || "brightness(.66)",
        backgroundColor: seen?.paper || "#b5bab1",
      },
      {
        transform:
          "translate(" +
          round(dx * 0.35) +
          "px," +
          (i === 0 ? -3 : 1.5) +
          "px) rotate(" +
          ((i - 1) * 6 - dir * 2) +
          "deg)",
        offset: 0.52,
      },
      { transform: end, filter: target.filter, backgroundColor: target.backgroundColor },
    ];
    const task = artistMotion(card, frames, 347 + 24 * i, {
      easing: "cubic-bezier(.27,.05,.22,1)",
    });
    printMoves.set(card, task);
  });
  for (const card of before) {
    if (!card.echo) continue;
    const el = card.echo;
    pile.append(el);
    el.style.cssText =
      "position:absolute;inset:auto;left:" +
      card.left +
      "px;top:" +
      card.top +
      "px;margin:0;pointer-events:none;transform:" +
      card.transform +
      ";filter:" +
      card.filter +
      ";z-index:5";
    const m = artistMotion(
      el,
      [
        { transform: card.transform, opacity: 1, zIndex: 5 },
        {
          transform:
            "translate(" + -dir * card.width * 0.25 + "px,5px) rotate(" + -dir * 17 + "deg)",
          opacity: 1,
          offset: 0.34,
          zIndex: 5,
        },
        {
          transform:
            "translate(" +
            dir * card.width * 0.29 +
            "px,9px) scale(.89) rotate(" +
            -dir * 9 +
            "deg)",
          opacity: 0.4,
          offset: 0.75,
          zIndex: -1,
        },
        {
          transform: "translateX(" + dir * card.width * 0.53 + "px) scale(.78)",
          opacity: 0,
          zIndex: -1,
        },
      ],
      303,
      { easing: "cubic-bezier(.33,.09,.28,1)" }
    );
    m.finished.then(
      () => el.remove(),
      () => el.remove()
    );
  }
}
function choosePlace(id, restart = true, fromWalk = 0) {
  if (restart && reel) stopReel();
  const old = pick,
    next = placeIndex(id),
    moved = next !== old && restart;
  const before = moved && previousRidge(),
    cards = moved && printSnapshot(next);
  if (moved) turnDirection = placeIndex(next - old) > places.length / 2 ? -1 : 1;
  pick = next;
  const cfg = places[pick];
  label.textContent = placeName.textContent = cfg.name;
  label.setAttribute("aria-label", "See the full print in words · " + cfg.name);
  label.title = "See the full print in words · " + cfg.name;
  contactPrint();
  // The new route and the handoff will draw the first moving frame.
  // Never paint a transient pose on a different shoreline.
  ink(true, !moved);
  if (!moved) return;
  const dir = fromWalk || turnDirection;
  if (fromWalk) {
    travelOut = 0;
    direction = dir;
  }
  const stride = footCycle,
    speed = drive;
  initRoute(true);
  footCycle = stride;
  drive = speed;
  if (fromWalk) {
    goal = clamp(progress + dir * Math.min(0.23, (90 * u) / W), edge(), 1 - edge());
    direction = dir;
    restUntil = time + 0.025;
    drive = 0.62;
    trailNo = 0;
  }
  if (kind === "code") {
    chunk = "";
    paragraphAt = 0;
  }
  rebuildRidge(before, fromWalk ? "walk" : "place", dir);
  shufflePrints(cards, dir);
  const title = closeup ? placeName : label;
  artistMotion(
    title,
    [
      { clipPath: "inset(0 0 96% 0)", translate: "0 " + dir * 6 + "px" },
      { clipPath: "inset(0 0 0 0)", translate: "0 0" },
    ],
    248
  );
  drawFrame(0);
}
for (const button of [$("#beforeShot"), $("#prevPlace")])
  button.onclick = () => choosePlace(pick - 1);
for (const button of [$("#afterShot"), $("#nextPlace")])
  button.onclick = () => choosePlace(pick + 1);
label.onclick = () => album(true);
pile.onpointerdown = (e) => {
  dragged = false;
  swipeStart = { start: e.clientX, id: e.pointerId };
};
pile.onpointermove = (e) => {
  if (!swipeStart || swipeStart.id !== e.pointerId || !e.buttons || dragged) return;
  const distance = e.clientX - swipeStart.start;
  if (Math.abs(distance) > 26) {
    dragged = true;
    choosePlace(pick + (distance < 0 ? 1 : -1));
  }
};
pile.onpointercancel = pile.onpointerup = () => {
  swipeStart = null;
};
printButtons.forEach(
  (card, i) =>
    (card.onclick = (e) => {
      if (dragged && e.detail) {
        dragged = false;
        return;
      }
      if (!i) album(false);
      else choosePlace(pick + i);
    })
);
$(".pair", root).onkeydown = (e) => {
  let s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!s) return;
  e.preventDefault();
  e.stopPropagation();
  choosePlace(pick + s);
  printButtons[0].focus({ preventScroll: true });
};
