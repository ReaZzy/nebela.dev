const playAll = $("#playAll"),
  filmIcon = $("path", playAll);
let reel = null;
const walkOrder = ["travel", "photo", "rain", "run", "code", "rest"];
const sublines = [
  "He checks the path before setting off.",
  "A pause to look at the photograph.",
  "He leans into the wind.",
  "One more stride before the jump.",
  "The words settle back into the hillside.",
  "One last bit of light.",
];
const cuts = [4.65, 5.95, 5.41, 5.42, 5.56, 6.81];
function storyLabel() {
  const on = !!reel;
  playAll.setAttribute("aria-pressed", String(on));
  playAll.setAttribute("aria-label", on ? "Stop the sequence" : "Play all six characters");
  playAll.title = on ? "Stop the sequence" : "Watch all six in one sequence";
  $("span", playAll).textContent = on ? "Stop" : "Play all";
  filmIcon.setAttribute("d", on ? "M4 4H14V14H4Z" : "M4 2L15.5 9L4 16L4 2Z");
  playAll.style.setProperty("--elapsed", "0%");
}
function stopReel() {
  if (!reel) return;
  const rePause = reel.rePause;
  if (cameraOpen()) leavePhoto();
  reel = null;
  pressed = false;
  touchOrigin = null;
  playPrint = null;
  contactPrint();
  storyLabel();
  refreshUndo();
  invitation.textContent = roles[fact.indexOf(kind)][3];
  if (restUntil === Infinity) restUntil = time + 0.85;
  if (kind === "rain") {
    interest = false;
    releaseWind(true);
  }
  if (kind === "rest") releaseSky(false);
  if (rePause) switchMotion(true);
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
  invitation.textContent = sublines[i];
  const rel = W / u;
  if (h === "travel") {
    progress = closeup ? Math.max(0.125, edge()) : Math.max(0.098, edge());
    const dest = Math.min(0.252, progress + 107 / rel);
    const to = clamp(Math.max(dest, progress + 0.075), edge(), 1 - edge());
    destination(to);
    restUntil = time + 0.53;
  } else if (h === "photo") {
    restUntil = Infinity;
  } else if (h === "rain") {
    destination(Math.min(0.735, progress + Math.min(0.36, 172 / rel)));
  } else if (h === "run") {
    destination(clamp(progress - Math.min(0.45, 387 / rel), edge() + 0.037, 0.33));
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
  if (cameraOpen()) {
    cam.nextRole = null;
    cam.backRole = null;
    cam.queuePlay = true;
    leavePhoto();
    return;
  }
  if (editing) cancelTyping(false);
  restorePending = null;
  reel = { index: -1, start: time, rePause: isPaused, dir: 1 };
  if (isPaused) switchMotion(false);
  sceneCut(0);
  storyLabel();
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
  playAll.style.setProperty(
    "--elapsed",
    (((reel.index + age / reel.length) / 6) * 100).toFixed(2) + "%"
  );
  if (kind === "travel") {
    focusAt = time;
    focusY = age < 0.8 ? 0.02 : -0.32;
    focusX = places[pick].peak;
    if (arrive > 0) restUntil = Infinity;
  } else if (kind === "photo") {
    once(0, 0.52, () => {
      openView(false, true);
      const p = cam.preset;
      reel.sx = p.x;
      reel.sy = p.y;
      reel.fx = p.fx;
      reel.fy = p.fy;
      panTo(p.x - 0.141, p.y + 0.077);
      paintView();
      arrangeFlight(false);
    });
    if (age > 1.21 && age < 2.52 && liveCam()) {
      camUI.classList.add("drag");
      const n = phase(age, 1.21, 2.52);
      panTo(reel.sx - 0.141 * (1 - n), reel.sy + 0.077 * (1 - n));
      paintView();
    }
    once(1, 2.54, () => {
      camUI.classList.remove("drag");
      panTo(reel.sx, reel.sy);
      paintView(true);
      autofocus(reel.fx, reel.fy);
    });
    once(2, 3.04, () => {
      holdShutter();
    });
    once(3, 3.53, () => {
      requestShot();
    });
  } else if (kind === "rain") {
    if (arrive > 0) restUntil = Infinity;
    once(0, 1.09, () => startWind(0.9));
    once(1, 2.88, () => releaseWind());
  } else if (kind === "run") {
    once(0, 1.18, () => {
      pressed = true;
      holdAt = time - 0.21;
    });
    once(1, 1.56, () => {
      hop();
    });
    once(2, 2.41, () => {
      pressed = false;
    });
    if (arrive > 0) restUntil = Infinity;
  } else if (kind === "rest") {
    once(0, 0.41, () => touchSky(0.77));
    once(1, 0.51, () => releaseSky());
  }
}
playAll.onclick = beginReel;
storyLabel();
