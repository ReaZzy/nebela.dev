const pile = $(".prints", root),
  label = $("#shot"),
  placeIndex = (i) => (i + places.length) % places.length;
const preserved = places.map((p) => linkFor(p.detail));
const frameAction = $("span", framer);
const shots = [],
  remembered = [],
  presets = [
    [0.716, 0.464, 0.57, 0.566, 0.444],
    [0.548, 0.445, 0.657, 0.662, 0.416],
    [0.376, 0.433, 0.649, 0.53, 0.52],
    [0.513, 0.41, 0.69, 0.478, 0.428],
    [0.492, 0.49, 0.718, 0.587, 0.539],
  ];
let fadingCard = null;
let dragged = false,
  swipeStart = null,
  playPrint = null;
const printAt = (id = pick) => (playPrint && playPrint.id === id ? playPrint : shots[id]);
function album(i) {
  const n = rolls.length - 1;
  series(n, 2 * pick + i);
  if (!!printingPhoto !== !i) printKey.click();
  go("photos");
}
function settleCard() {
  if (fadingCard === null) return;
  const f = phase(time - fadingCard, 0, 0.235);
  if (f >= 1 || !motionOK()) {
    shotcard.hidden = true;
    fadingCard = null;
    shotcard.style.opacity = "";
    shotcard.style.translate = "";
    shotcard.style.pointerEvents = "";
  } else {
    setAlpha(shotcard, 1 - f);
    shotcard.style.translate = round(f * 7) + "px " + round(f * 16) + "px";
  }
}
function contactPrint() {
  printButtons.forEach((card, i) => {
    const j = placeIndex(i + pick),
      p = places[j],
      thumb = $("img", card),
      cv = $("canvas", card),
      our = printAt(j);
    card.setAttribute("aria-pressed", String(i === 0));
    const name = i === 0 ? (our ? "Review your shot from " : "Open ") : "Show ";
    card.setAttribute("aria-label", name + p.name);
    card.title = name + p.name;
    if (thumb.getAttribute("src") !== preserved[j]) thumb.src = preserved[j];
    thumb.style.objectPosition = "50% " + p.pos + "%";
    cv.hidden = !our;
    if (our) cv.getContext("2d").drawImage(our.image, 0, 0, cv.width, cv.height);
  });
  const s = printAt(),
    live = $("canvas", shotcard);
  const show = !!(closeup && kind === "photo" && s);
  if (shotcard.hidden && show) shotcard.style.opacity = "";
  if (!show && closeup && motionOK() && !shotcard.hidden && !cameraOpen() && fadingCard === null) {
    fadingCard = time;
    shotcard.style.pointerEvents = "none";
  } else if (show || !closeup || !motionOK() || cameraOpen()) {
    fadingCard = null;
    shotcard.hidden = !show;
    shotcard.style.translate = "";
    shotcard.style.pointerEvents = "";
    if (!cameraOpen()) shotcard.style.opacity = "";
  }
  if (show) live.getContext("2d").drawImage(s.image, 0, 0, live.width, live.height);

  if (kind === "photo" && !reel)
    invitation.textContent = s
      ? "Open your print to review it. Tap the photographer to shoot again."
      : roles[1][3];
  frameAction.textContent = "camera";
  framer.title = framer.ariaLabel = "Open camera";
}
function choosePlace(id, restart = true, fromWalk = 0) {
  if (restart && reel) stopReel();
  const old = pick,
    prev = map?.print;
  pick = placeIndex(id);
  const cfg = places[pick];
  label.textContent = placeName.textContent = cfg.name;
  label.setAttribute("aria-label", "Open photographs · " + cfg.name);
  label.title = "Open photographs · " + cfg.name;
  if (cameraOpen() && cam.stage === "review" && !shots[pick]) startLive(false);
  contactPrint();
  if (cameraOpen()) loadFrame(false);
  const moved = old !== pick && restart,
    canSlide = moved && motionOK() && prev;
  const fromY = rig && groundAt(progress * W);
  map = null;
  ink(true);
  if (moved) {
    const dir = fromWalk || ((pick - old + places.length) % places.length > 2 ? -1 : 1);
    if (canSlide) moveLandscape(prev, dir, fromWalk, fromY);
    if (!cameraOpen()) {
      if (fromWalk) {
        travelOut = 0;
        direction = dir;
      }
      initRoute(true);
      if (fromWalk) {
        goal = clamp(progress + dir * Math.min(0.23, (90 * u) / W), edge(), 1 - edge());
        direction = dir;
        restUntil = time + 0.025;
        drive = 0.62;
        trailNo = 0;
      }
      if (kind === "rain") resetWind();
      if (kind === "rest") restPose();
      if (kind === "code") {
        chunk = "";
        paragraphAt = 0;
      }
    }
    pops = [];
    lastContact = [];
    artistMotion(
      label,
      [
        { opacity: 0.1, translate: "0 " + dir * 5 + "px" },
        { opacity: 1, translate: "0 0" },
      ],
      240
    );
    printButtons.forEach((card, i) =>
      artistMotion(
        card,
        [
          { opacity: 0.12, translate: dir * (18 + i * 5) + "px 2px", rotate: dir * 5 + "deg" },
          { opacity: 1, translate: "0px 0px", rotate: "0deg" },
        ],
        260 + 30 * i
      )
    );
    drawFrame(0);
  }
}
function moveLandscape(prev, dir, long = false, fromY = 0) {
  const fresh = map.print;
  if (!fresh || fresh === prev) return;
  for (const el of $$(".oldHill", vista)) el.remove();
  const old = document.createElement("span");
  old.className = "oldHill";
  old.style.cssText = "display:block;position:absolute;inset:0;pointer-events:none;overflow:hidden";
  prev.getAnimations().forEach((a) => a.cancel());
  prev.style.cssText = "width:100%;height:100%;display:block";
  old.append(prev);
  ridgeFill.after(old);
  const m = long ? 714 : 382,
    x = long ? 20 : 9;
  const a = artistMotion(
    old,
    [
      { translate: "0 0", opacity: 1 },
      { translate: -dir * x + "% 0", opacity: 0 },
    ],
    m
  );
  artistMotion(
    fresh,
    [
      { translate: dir * x + "% 0", opacity: 0.035 },
      { translate: "0 0", opacity: 1 },
    ],
    m
  );
  if (a)
    a.finished.then(
      () => old.remove(),
      () => old.remove()
    );
  else old.remove();
  if (Number.isFinite(fromY))
    artistMotion(
      avatar,
      [{ translate: "0 " + round(fromY - groundAt(progress * W)) + "px" }, { translate: "0 0" }],
      m
    );
}
for (const button of [$("#beforeShot"), $("#prevPlace")])
  button.onclick = () => choosePlace(pick - 1);
for (const button of [$("#afterShot"), $("#nextPlace")])
  button.onclick = () => choosePlace(pick + 1);
framer.onclick = () => selectRole("photo", true);
label.onclick = () => album(0);
shotcard.onclick = () => {
  if (reel) {
    stopReel();
    return;
  }
  if (shots[pick]) openView(true);
};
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
      if (!i) {
        if (shots[pick]) openView(true);
        else album(1);
      } else choosePlace(pick + i);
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
