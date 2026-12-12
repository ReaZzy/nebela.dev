let paragraphAt = 0,
  chunk = "",
  keyPulse = -10;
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
  keyPulse = typedAt = time;
}
function typing(now, x) {
  const begin = now - startTime,
    still = isPaused;
  const raised = (still ? 1 : phase(begin, 0.04, 0.48)) * (reel ? 1 - phase(begin, 4.95, 5.45) : 1);
  const nowKey = beat(time - keyPulse, 0, 0.03, 0.075, 0.19);
  tr(
    rig.top,
    "translate(83 74) matrix(1 0 " +
      round((1 - raised) * 1.37) +
      " " +
      round(0.12 + 0.88 * raised) +
      " 0 0) translate(-83 -74)"
  );
  rig.caret.style.opacity = raised * (fract(now * 1.25) < 0.62 ? 1 : 0.08);
  if (!chunk && !editing) extractLine();
  if (!still && !editing && begin > 0.56 && time - manualAt > 0.9) {
    const next = chunk[typed - 1],
      delay =
        next === " "
          ? 0.18
          : /[.,!?—]/.test(next)
            ? 0.37
            : 0.069 + rand(typed + paragraphAt) * 0.067;
    if (now - typedAt > delay) typeMore(false);
  }
  const taps = now - keyPulse < 0.22;
  const a = taps ? nowKey : 0,
    bob = wave(now, 0.45);
  tr(rig.body, shift(0, 0.5 * bob + a * 0.66) + " " + rot(a * 1.5, 38, 86));
  tr(rig.head, rot((time - typedAt > 0.4 ? -8 : 1) + bob * 2 + a * 2, 60, 41));
  swingEye(1.05);
  const limbs = rig.keys;
  tr(limbs[0], rot((typed % 2 === 0 ? a * 9 : 0) - 1.5, 42, 65));
  tr(limbs[1], rot((typed % 2 === 1 ? a * 10 : 0) - 2, 55, 60));
  const wordy = editing
    ? Array.from(phrase.value)
    : Array.from(chunk.slice(0, still ? chunk.length : typed));
  const side = direction === 1 ? W - x : x;
  const working = now - typedAt > 0.35 && !editing ? beat(now - typedAt, 0.4, 0.73, 1.31, 1.9) : 0;
  if (working > 0) {
    tr(rig.head, rot(-8 - 9 * working + 2 * bob, 60, 41));
    tr(limbs[0], rot(-54 * working, 42, 65));
  }
  const settle =
    still || editing ? 0 : typed === chunk.length ? phase(now - typedAt, 1.07, 1.88) : 0;
  const font = clamp(11.9 * u, 9.5, 19);
  bg.font = "590 " + font + "px GMono, monospace";
  bg.textBaseline = "alphabetic";
  const dx = bg.measureText("M").width;
  const avail = Math.max(3, Math.floor((side - 52 * u - 7) / dx) - 1);
  const shown = wordy.slice(-avail);
  const start =
    direction > 0
      ? Math.min(x + 51 * u, W - (shown.length + 1.5) * dx)
      : Math.max(7, x - 53 * u - (shown.length + 1) * dx);

  for (let i = 0; i <= shown.length; i++) {
    const a = start + i * dx,
      z = groundAt(a + dx * 0.5) - 4;
    const slope = Math.atan2(groundAt(a + dx) - groundAt(a - dx), dx * 2) * 0.7;
    bg.save();
    bg.translate(a, z + settle * font);
    bg.rotate(slope);
    bg.fillStyle = nightInk() ? "#a8f4b4" : "#115933";
    bg.globalAlpha = 1 - settle;
    if (i < shown.length) bg.fillText(shown[i], 0, 0);
    else if ((editing || !still) && (fract(now * 1.5) < 0.63 || taps || still))
      bg.fillRect(0, -font * 0.87, dx * 0.9, font * 0.95);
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
    keyPulse = typedAt = manualAt = time;
    typed = phrase.value.length;
    $("#writeNow").disabled = !phrase.value.trim();
    drawFrame(0);
  }
}
function refreshUndo() {
  undo.hidden = !(
    historyLines.length &&
    kind === "code" &&
    !editing &&
    isUp() &&
    !cameraOpen() &&
    !reel
  );
}
function cancelTyping(refocus = true) {
  if (!editing) return;
  editing = false;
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
  const before = map?.print;
  customLine = line;
  paragraphAt = 0;
  chunk = "";
  typedAt = time;
  manualAt = time;
  ink(true);
  if (before && before !== map.print && motionOK()) {
    const old = document.createElement("span");
    old.className = "oldHill";
    old.style.cssText =
      "display:block;position:absolute;inset:0;pointer-events:none;overflow:hidden";
    before.style.cssText = "width:100%;height:100%;display:block";
    old.append(before);
    ridgeFill.after(old);
    const wipe = artistMotion(
      old,
      [
        { clipPath: "inset(0 0 0 0)", opacity: 1 },
        { clipPath: "inset(100% 0 0 0)", opacity: 0.34 },
      ],
      615,
      { easing: "cubic-bezier(.39,.05,.22,1)" }
    );
    wipe.finished.then(
      () => old.remove(),
      () => old.remove()
    );
  }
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
