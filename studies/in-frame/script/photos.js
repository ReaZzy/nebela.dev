const label = $("#shot"),
  placeIndex = (i) => (i + places.length) % places.length;
function album(invoker) {
  go("photos", true, false, invoker);
}

// One turn per gesture, with no trailing queue. Use the actual ink turn
// as the lock and a short double-tap guard for instantaneous changes.
let lastPlaceTurn = -Infinity;
function changingPlace() {
  return (
    (motionOK() && (pendingRidge || handoff?.changing)) || performance.now() - lastPlaceTurn < 290
  );
}
function stepPlace(step) {
  if (changingPlace()) return;
  choosePlace(pick + step);
}
function choosePlace(id, restart = true, fromWalk = 0, automatic = false) {
  if (restart && reel) stopReel();
  const old = pick,
    next = placeIndex(id),
    moved = next !== old && restart;
  const before = moved && previousRidge(),
    cards = moved && sheet.dataset.page === "writing" && printSnapshot(next);
  if (moved) {
    lastPlaceTurn = performance.now();
    turnDirection = placeIndex(next - old) > places.length / 2 ? -1 : 1;
    label.setAttribute("aria-live", automatic ? "off" : "polite");
  }
  pick = next;
  const cfg = places[pick];
  label.textContent = placeName.textContent = cfg.name;
  $("#landscapeDescription").textContent = cfg.name + ". " + cfg.alt + ".";
  label.setAttribute("aria-label", "Open the original photograph · " + cfg.name);
  label.title = "Open the original photograph · " + cfg.name;
  contactPrint();
  if (!moved) {
    ink();
    return;
  }
  const dir = automatic ? direction : fromWalk || turnDirection;
  ink({ old: before, mode: fromWalk ? "walk" : "place", dir, fromWalk, automatic });
  shufflePrints(cards, turnDirection);
  const title = closeup ? placeName : label;
  artistMotion(
    title,
    [
      { clipPath: "inset(0 0 96% 0)", translate: "0 " + dir * 6 + "px" },
      { clipPath: "inset(0 0 0 0)", translate: "0 0" },
    ],
    169
  );
}
// Resolve the route only against the newly developed photograph. Keep both
// the stride and the facing direction when walking into the next landscape.
function enterPlace({ fromWalk, automatic, dir }) {
  const stride = footCycle,
    speed = drive;
  travelOut = awaitCross = 0;
  initRoute(true, !!fromWalk);
  footCycle = stride;
  drive = speed;
  if (fromWalk) {
    goal = onCourse(progress + dir * Math.min(0.17, ((automatic ? 38 : 82) * u) / W));
    direction = dir;
    restUntil = time + (automatic ? 0.1 : 0.025);
    drive = automatic ? 0.16 : 0.62;
    trailNo = 0;
  }
  if (kind === "code") {
    chunk = "";
    paragraphAt = 0;
  }
}
for (const button of [$("#beforeShot"), $("#prevPlace")]) button.onclick = () => stepPlace(-1);
for (const button of [$("#afterShot"), $("#nextPlace")]) button.onclick = () => stepPlace(1);
label.onclick = () => album(label);
