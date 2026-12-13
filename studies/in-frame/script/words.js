let paragraphAt = 0,
  chunk = "",
  keyPulse = -10;
const fingersAt = [-10, -10];
function keystroke() {
  fingersAt[typed & 1] = keyPulse = typedAt = time;
}
function extractLine() {
  if (!sourceWords) return;
  const room = Math.max(
    6,
    Math.floor((W * (direction > 0 ? 1 - progress : progress) - 54 * u) / Math.max(6, 7.6 * u)) - 1
  );
  const n = clamp(room, 6, 45);
  if (paragraphAt >= sourceWords.length) paragraphAt = 0;
  const slice = sourceWords.slice(paragraphAt, paragraphAt + n);
  const cut = slice.lastIndexOf(" ");
  const endsWord = !sourceWords[paragraphAt + n] || sourceWords[paragraphAt + n] === " ";
  const next = !endsWord && cut > n * 0.54 ? cut : slice.length;
  chunk = slice.slice(0, next).trim();
  paragraphAt += next;
  while (sourceWords[paragraphAt] === " ") paragraphAt++;
  typed = 0;
  typedAt = time;
}
function typeMore(byHand) {
  if (!chunk || (typed >= chunk.length && byHand)) extractLine();
  if (!chunk) return;
  if (byHand) {
    manualAt = time;
    const gap = chunk.indexOf(" ", typed + 1);
    typed = gap === -1 ? chunk.length : gap + 1;
  } else if (typed < chunk.length) typed++;
  else {
    if (time - typedAt > 1.92) extractLine();
    return;
  }
  keystroke();
}
function typing(now, x) {
  const begin = now - startTime,
    still = isPaused;
  const raised = (still ? 1 : phase(begin, 0.04, 0.48)) * (reel ? 1 - phase(begin, 4.95, 5.45) : 1);

  tr(
    rig.top,
    "translate(83 74) matrix(1 0 " +
      round((1 - raised) * 1.37) +
      " " +
      round(0.12 + 0.88 * raised) +
      " 0 0) translate(-83 -74)"
  );
  if (!chunk && !editing) extractLine();
  if (!still && !editing && begin > 0.56 && time - manualAt > 0.9) {
    const delay = keyDelay(chunk[typed - 1], typed + paragraphAt);
    if (now - typedAt > delay) typeMore(false);
  }
  const elapsed = now - typedAt;
  const pulse = (hand) => beat(now - fingersAt[hand], 0, 0.027, 0.049, 0.142);
  const left = pulse(0),
    right = pulse(1);
  const bob = wave(now, 0.45);
  const read = still || editing ? 0 : beat(elapsed, 0.32, 0.72, 1.3, 1.85);
  const weight = followPose(rig, "press", left + right, 19);
  tr(rig.body, shift(0, 0.52 * bob + 0.6 * weight) + " " + rot(1.22 * weight - 3 * read, 38, 86));
  tr(rig.head, rot(1 + 2 * bob + weight - 14 * read, 60, 41));
  tr(rig.hair, rot(-8 * crosswind(now, x) - 3 * read, -10, 0));
  swingEye(1.05);
  tr(rig.keys[0], rot(9 * left - 1.5 - 49 * read, 42, 65));
  tr(rig.keys[1], rot(10 * right - 2 - 4 * read, 55, 60));
  // The hands move at the actor's cadence. Between keystrokes leave the
  // text on the weather layer until that canvas actually needs a repaint.
  if (lastAir !== now || (!editing && !still && !typed)) return;
  const wordy = editing
    ? Array.from(phrase.value)
    : Array.from(chunk.slice(0, still ? chunk.length : typed));
  const side = direction === 1 ? W - x : x;
  const settle =
    still || editing ? 0 : typed === chunk.length ? phase(now - typedAt, 1.07, 1.88) : 0;
  const font = clamp(11.9 * u, 9.5, 19);
  bg.font = "590 " + font + "px GMono, monospace";
  bg.textBaseline = "alphabetic";
  bg.fillStyle = nightInk() ? "#a8f4b4" : "#115933";
  const dx = bg.measureText("M").width;
  const offset = 52 * u;
  const avail = Math.max(3, Math.floor((side - offset - 7) / dx) - 1);
  const shown = wordy.slice(-avail);
  const start =
    direction > 0
      ? Math.min(x + offset, W - (shown.length + 1.5) * dx)
      : Math.max(7, x - offset - (shown.length + 1) * dx);

  for (let i = 0; i <= shown.length; i++) {
    const a = start + i * dx,
      z = trailY(a + dx * 0.5) - 4;
    const slope = Math.atan2(trailY(a + dx) - trailY(a - dx), dx * 2) * 0.7;
    bg.save();
    const landing = !still && i === shown.length - 1 ? 1 - phase(now - keyPulse, 0, 0.098) : 0;
    bg.translate(a, z + settle * font - 2 * landing);
    bg.rotate(slope);
    bg.globalAlpha = (1 - settle) * (1 - 0.68 * landing);
    if (i < shown.length) bg.fillText(shown[i], 0, 0);
    else if (editing || !still) {
      // Blink only during a rest and restart the blink on each keystroke.
      const blink = still ? 1 : 1 - beat(elapsed % 1.08, 0.42, 0.53, 0.96, 1.08);
      bg.globalAlpha *= blink * (editing || typed > 1 ? 1 : phase(elapsed, 0.02, 0.1));
      bg.fillRect(0, -font * 0.87, dx * 0.9, font * 0.95);
    }
    bg.restore();
  }
}
const editor = $("#editor"),
  phrase = $("#phrase"),
  undo = $("#undoInk");
let editing = false,
  oldLine = "",
  historyLines = [];
function startTyping() {
  if (!isUp() || kind !== "code" || editing) return;
  stopReel();
  hideTip();
  editor.hidden = false;
  editing = true;
  undo.hidden = true;
  oldLine = customLine;
  phrase.value = "";
  manualAt = time;
  keyPulse = -40;
  typed = 0;
  $("#writeNow").disabled = true;
  phrase.focus({ preventScroll: true });
  artistMotion(
    editor,
    [
      { opacity: 0, translate: "0 7px" },
      { opacity: 1, translate: "0 0" },
    ],
    185
  );
  drawFrame(0);
}
function wordChanged() {
  if (editing) {
    manualAt = time;
    typed = phrase.value.length;
    keystroke();
    $("#writeNow").disabled = !phrase.value.trim();
    drawFrame(0);
  }
}
function refreshUndo() {
  const hasFocus = document.activeElement === undo;
  undo.hidden = !(historyLines.length && kind === "code" && !editing && isUp() && !reel);
  if (undo.hidden && hasFocus && isUp()) vista.focus({ preventScroll: true });
}
function cancelTyping(refocus = true) {
  if (!editing) return;
  editing = false;
  if (refocus && motionOK()) fadeOut(editor);
  editor.hidden = true;
  chunk = "";
  paragraphAt = 0;
  typed = 0;
  typedAt = time;
  manualAt = -1;
  phrase.blur();
  refreshUndo();
  if (refocus) vista.focus({ preventScroll: true });
  drawFrame(0);
}
function pourInk(line) {
  const before = previousRidge();
  customLine = line;
  paragraphAt = 0;
  chunk = "";
  typedAt = time;
  manualAt = time;
  ink({ old: before, mode: "line" });
  switchSound("write");
  refreshUndo();
  say(line ? "Line printed on the landscape." : "The essay is back on the landscape.");
}
function undoLine() {
  if (!historyLines.length || editing || kind !== "code") return;
  pourInk(historyLines.pop());
}
editor.onsubmit = (e) => {
  e.preventDefault();
  const line = phrase.value.trim().replace(/\s+/g, " ");
  if (!line) return;
  if (line !== oldLine) historyLines.push(oldLine);
  if (historyLines.length > 12) historyLines.shift();
  cancelTyping();
  pourInk(line);
};
$("#dismissEdit").onclick = () => cancelTyping();
phrase.oninput = wordChanged;
phrase.onkeydown = (e) => {
  e.stopPropagation();
  if (e.key === "Escape") {
    e.preventDefault();
    cancelTyping();
  }
};
undo.onclick = undoLine;
