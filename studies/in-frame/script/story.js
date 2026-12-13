let reel = null;
const walkOrder = fact;
const sublines = [
  "He checks the path before setting off.",
  "He waits for the light.",
  "One more stride before the jump.",
  "The words settle back into the hillside.",
];
const cuts = [4.65, 3.25, 5.42, 5.56];
function stopReel() {
  if (!reel) return;
  reel = null;
  pressed = false;
  touchOrigin = null;
  contactPrint();
  refreshUndo();
  inviteTrek();
  if (restUntil === Infinity) restUntil = time + 0.85;
}
function sceneCut(i) {
  const h = walkOrder[i];
  if (!h) {
    stopReel();
    return;
  }
  reel.index = i;
  reel.start = time;
  reel.phase = 0;
  reel.length = cuts[i];
  changeRole(h, { duringPlay: true, keep: i > 0, quiet: true });
  invitation.textContent =
    onLake() || onCoast()
      ? [
          "A breath, then a long stroke.",
          sublines[1],
          "One more stroke before the dive.",
          "A line of text rides the current.",
        ][i]
      : sublines[i];
  const rel = W / u;
  if (h === "travel") {
    progress = onCourse(closeup ? 0.125 : 0.098);
    const dest = Math.min(0.252, progress + 107 / rel);
    const to = onCourse(Math.max(dest, progress + 0.075));
    destination(to);
    restUntil = time + 0.53;
  } else if (h === "photo") {
    restUntil = Infinity;
  } else if (h === "run") {
    // Continue along the line of sight from the camera. The jump starts
    // before contact with the final slope, even on a narrow phone.
    const target = onCourse(Math.min(progress + 416 / rel, 0.73));
    const finish =
      onLake() || onCoast() ? target : clamp(flatSpot(target), target - 0.045, target + 0.021);
    destination(finish);
    const span = Math.abs(goal - progress) * rel;
    reel.takeoff = clamp(1.02 + span / 540, 1.12, 1.56);
  } else if (h === "code") {
    restUntil = Infinity;
  }
}
function beginReel() {
  if (!isUp()) return;
  if (reel) {
    stopReel();
    return;
  }
  if (isPaused) {
    say("Resume motion to play the sequence.");
    return;
  }
  if (editing) cancelTyping(false);
  reel = { index: -1, start: time, dir: 1 };
  sceneCut(0);
}
function runReel() {
  if (!reel || !isUp()) return;
  let age = time - reel.start;
  if (age >= reel.length) {
    sceneCut(reel.index + 1);
    return;
  }
  const once = (n, at, op) => {
    if (reel.phase === n && age >= at) {
      reel.phase++;
      op();
    }
  };
  if (kind === "travel") {
    focusAt = time;
    focusY = age < 0.8 ? 0.02 : -0.32;
    focusX = map.subjectX;
    if (arrive > 0) restUntil = Infinity;
  } else if (kind === "photo") {
    focusX = map.subjectX;
    focusY = map.subjectY;
    focusAt = time;
  } else if (kind === "run") {
    once(0, reel.takeoff - 0.38, () => {
      pressed = true;
      holdAt = time - 0.21;
    });
    once(1, reel.takeoff, () => {
      hop();
    });
    once(2, reel.takeoff + 0.85, () => {
      pressed = false;
    });
    if (arrive > 0) restUntil = Infinity;
  }
}
