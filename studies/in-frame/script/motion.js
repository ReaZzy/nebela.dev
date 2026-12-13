let moving = false,
  awaitCross = 0,
  lingerUntil = 0;
function waypoints() {
  const stops = places[pick].route;
  if (map && onCoast()) return stops.map((n) => onCourse(map.toX(n) / W));
  if (map && onLake()) return stops.map(onCourse);
  const route = closeup ? [0.29, 0.49, 0.695, 0.32, 0.54] : stops;
  const [lo, hi] = courseLimits();
  return route.map((p) => mix(lo, hi, clamp((p - 0.06) / 0.88)));
}
function edge() {
  return Math.min(0.3, Math.max(0.052, ((kind === "run" ? 56 : 48) * u) / W));
}
function firstPosition(type) {
  if (type === "code") return closeup ? 0.25 : 0.164;
  if (type === "photo") return closeup ? 0.245 : 0.174;
  if (type === "run") return closeup ? 0.205 : 0.092;
  return waypoints()[0];
}
function facing() {
  const turn = soft((time - turnStart) / 0.21);
  return turn === 1 ? direction : mix(turnSign, direction, turn);
}
function face(side) {
  if (side && side !== direction) {
    turnSign = facing();
    direction = side;
    turnStart = motionOK() ? time : -20;
    drive *= 0.38;
  }
}
function destination(fraction, manual = false) {
  goal = onCourse(fraction);
  const side = Math.sign(goal - progress);
  face(side);
  if (manual) {
    lingerUntil = time + 16;
    restUntil = time + (kind === "run" ? 0.22 : 0.092);
    arrive = -10;
    targetX = goal;
    cue = time;
  }
  if (isPaused) {
    if (travelOut) {
      const dir = travelOut;
      travelOut = 0;
      choosePlace(pick + dir, true, dir);
    } else progress = goal;
    drive = 0;
    drawFrame(0);
  }
}
function initRoute(keep = false, crossing = false) {
  const route = waypoints();
  if (!keep) progress = firstPosition(kind);
  startTrek(crossing);
  // A chosen photograph gets a full visit, even after a short final leg.
  lingerUntil = time + (keep && !crossing ? 21 : 14);
  if (kind === "code" && !onLake() && !onCoast()) progress = flatSpot(progress);
  progress = onCourse(progress);
  direction = 1;
  trailNo = 1;
  goal = kind === "run" ? nextTurn() : route[1];
  if (Math.abs(goal - progress) < 0.065) goal = route[2];
  if (goal < progress) direction = -1;
  restUntil = time + (kind === "run" ? 0.93 : kind === "travel" ? 0.72 : 0.22);
  if (kind === "photo") direction = 1;
  if (kind === "code") direction = progress > 0.5 ? -1 : 1;
  arrive = -10;
  drive = 0;
  footCycle = 0;
  targetX = null;
}
function snapshotBody() {
  const figure = $(".figure", flip);
  if (!figure || !motionOK() || !W || !map) return null;
  const old = document.createElement("span");
  old.className = "former";
  old.appendChild(figure.cloneNode(true));
  avatar.appendChild(old);
  return {
    old,
    at: time,
    was: kind,
    from: direction,
    x: progress * W,
    y: groundY,
    baseline: kind === "code" ? 98 : 103,
  };
}
function endChange() {
  if (coatSwap) coatSwap.old.remove();
  coatSwap = null;
  costume.style.opacity = costume.style.transform = "";
}
function dress() {
  if (!coatSwap) return;
  const prev = coatSwap,
    age = time - prev.at;
  if (age > 0.38 || !motionOK()) {
    endChange();
    return;
  }
  const { old, from } = prev;
  const low = kind === "code",
    wasLow = prev.was === "code";
  const a = phase(age, 0.016, 0.171),
    b = out((age - 0.091) / 0.24),
    bounce = beat(age, 0.184, 0.236, 0.241, 0.358);
  const x = prev.x - progress * W,
    y = prev.y - groundY + ((kind === "code" ? 98 : 103) - prev.baseline) * u;
  const roll = soft((age - 0.058) / 0.265);
  const delta = "translate3d(" + round(x * (1 - roll)) + "px," + round(y * (1 - roll)) + "px,0) ";
  old.style.transform =
    delta +
    "scale(" +
    from * round(1 - 0.48 * a) +
    "," +
    round(1 - (low ? 0.31 : 0.1) * a) +
    ") rotate(" +
    round(a * 7) +
    "deg)";
  setAlpha(old, 1 - phase(age, 0.082, 0.158));
  setAlpha(costume, phase(age, 0.103, 0.188));
  costume.style.transform =
    delta +
    "scale(" +
    round(0.5 + 0.5 * b + 0.01 * bounce) +
    "," +
    round(1 - (1 - b) * (wasLow ? 0.44 : 0.15) + bounce * 0.024) +
    ") rotate(" +
    round(direction * 5 * (b - 1)) +
    "deg)";
}
function changeRole(newKind, options = {}) {
  if (!fact.includes(newKind)) return;
  if (!options.duringPlay) stopReel();
  const previous = kind;
  if (editing) cancelTyping(false);
  endChange();
  hideTip();
  if (!options.first && previous !== newKind) coatSwap = snapshotBody();
  kind = newKind;
  const r = roles[fact.indexOf(kind)];
  root.dataset.kind = kind;
  voice.textContent = r[2];
  invitation.textContent = r[3];
  startTime = time;
  turnStart = -5;
  lookUntil = cue = -30;
  frameAim = lift = 0;
  typedAt = time;
  paragraphAt = 0;
  chunk = "";
  typed = 0;
  manualAt = -40;
  lookX = lookY = 0;
  focusAt = -99;
  interest = false;
  scouting = false;
  pressed = false;
  touchOrigin = null;
  peekLevel = 0;
  travelOut = 0;
  awaitCross = 0;
  jumpAt = turnStart = landed = -20;
  speedUp = hopHeight = 0;
  prepare();
  if (!W) {
    W = vista.clientWidth || 720;
    H = vista.clientHeight || 135;
    canvases();
  }
  initRoute(!!options.keep);
  if (!options.first && !options.duringPlay && !options.quiet)
    say(vista.getAttribute("aria-label"));
  contactPrint();
  refreshUndo();
  if (!options.first && motionOK() && closeup) {
    for (const [el, lag] of [
      [voice, 0],
      [invitation, 27],
    ]) {
      el.getAnimations().forEach((a) => a.cancel());
      artistMotion(
        el,
        [
          { opacity: 0.04, translate: "0 5px" },
          { opacity: 1, translate: "0 0" },
        ],
        235,
        { delay: lag, fill: "backwards" }
      );
    }
  }
  if (options.first && motionOK())
    artistMotion(
      costume,
      [
        { transform: "translateX(-22%)", opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      334
    );
  if (!options.first && !options.quiet && !options.duringPlay && !closeup) showTip();
  drawFrame(0);
}
function selectRole(next) {
  if (!isUp()) return;
  changeRole(next, { keep: next !== kind });
}
function walkTo(point) {
  const exit = point < 0.085 ? -1 : point > 0.915 ? 1 : 0;
  if (exit && (changingPlace() || travelOut === exit)) return;
  travelOut = exit;
  const reach = Math.min(0.21, (74 * u) / W);
  const to = travelOut
    ? travelOut > 0
      ? Math.min(point, progress + reach)
      : Math.max(point, progress - reach)
    : point;
  destination(to, true);
  if (!travelOut && inWater(progress * W)) dive();
}
function nextTurn() {
  const [lo, hi] = courseLimits();
  if (progress < (lo + hi) * 0.5) return mix(lo, hi, 0.964);
  // Stay in the open channel shared by the adjoining photographs.
  const next = places[placeIndex(pick + 1)].id;
  const join = next === "water" ? 0.24 : next === "cliff" ? 0.36 : 0;
  return onCourse(Math.max(join, mix(lo, hi, 0.036)));
}
function hop() {
  if (time - jumpAt < 0.73) return;
  if (frozen()) {
    progress = onCourse(progress + 0.12 * direction);
    drawFrame(0);
    return;
  }
  if (inWater(progress * W)) return dive();
  jumpAt = time;
  if (arrive > 0 || restUntil > time + 0.22) {
    restUntil = time + 0.08;
    if (arrive > 0) restUntil = time;
  }
}
function travelStep(delta) {
  const run = kind === "run";
  if (!delta || isPaused) return;
  if (kind === "travel") {
    const looking = pressed || (scouting && !handoff && !travelOut && !closeup);
    peekLevel = spring(peekLevel, looking ? 1 : 0, looking ? 10 : 7, delta);
    if (looking) {
      drive = spring(drive, 0, 14, delta);
      return;
    }
  }
  if (run) {
    speedUp = spring(speedUp, pressed && time - holdAt > 0.17 ? 1 : 0, pressed ? 4.6 : 2.9, delta);
    if (!reel && speedUp > 0.08 && restUntil > time) restUntil = time;
  }
  if (restUntil === Infinity || time < restUntil) {
    drive = spring(drive, 0, 17, delta);
    if (arrive > 0 && travelOut && time - arrive > 0.16) {
      const dir = travelOut;
      travelOut = 0;
      awaitCross = dir;
    }
    return;
  }
  if (arrive > 0) {
    // Let the reader settle. A tap still sets a destination or starts a run.
    if (sheet.dataset.page !== "writing" && !reel && !travelOut && !pressed) {
      drive = spring(drive, 0, 17, delta);
      return;
    }
    const route = waypoints();
    const lastStop = run ? trailNo >= 2 : trailNo >= route.length - 1;
    // Leave on a footfall, after looking around. A manual destination or
    // an interaction with the print stack always takes priority.
    if (lastStop && !closeup && !reel && targetX === null && time >= lingerUntil) {
      if (
        pressed ||
        swipeStart ||
        scouting ||
        pendingRidge ||
        handoff ||
        time - focusAt < 1.8 ||
        photoPair.matches(":has(:focus-visible)") ||
        (matchMedia("(hover: hover)").matches && photoPair.matches(":hover"))
      )
        return;
      awaitCross = 1;
      return;
    }
    targetX = null;
    if (run) {
      trailNo++;
      destination(nextTurn());
    } else {
      trailNo = (trailNo + 1) % route.length;
      if (Math.abs(progress - route[trailNo]) < 0.04) trailNo = (trailNo + 1) % route.length;
      destination(route[trailNo]);
    }
    arrive = -10;
  }
  const dist = Math.abs(goal - progress) * W,
    side = goal > progress ? 1 : -1;
  const grade = clamp(
    (trailY(progress * W + direction * 15 * u) - trailY(progress * W)) / (15 * u),
    -0.6,
    0.6
  );
  const wet = inWater(progress * W);
  const vmax = wet
    ? (run ? 101 + speedUp * 64 : 74) * (1 - 0.18 * wave(trek.stroke, 2))
    : run
      ? (reel ? 143 : 168) + 96 * speedUp
      : 64;
  const speed =
    vmax *
    clamp(1 + 0.55 * Math.min(grade, 0) - Math.max(grade, 0) * 0.16, 0.54, 1.06) *
    (travelOut ? 1.38 : 1) *
    (1 + 0.85 * trek.sail + 0.24 * trek.slide - 0.19 * trek.climb);
  const rate = clamp(Math.sqrt(dist / (u * (run ? 66 : 16))), 0.16, 1);
  drive = spring(drive, rate, run ? 6.6 : 10, delta);
  // A stride covers distance along the rock, including the vertical part.
  // Some ice clefts are nearly vertical over a single screen pixel.
  const budget = delta * u * speed * Math.max(0.13, drive);
  const x = progress * W;
  const y = trailY(x);
  const distance = (dx) => Math.hypot(dx, trailY(x + side * dx) - y);
  let dd = Math.min(dist, budget);
  if (wet && onCoast() && side > 0 && time - trek.diveAt < 0.98) {
    // Finish the pull under water before reaching for the bank.
    const remain = Math.max(delta, 0.99 - (time - trek.diveAt));
    dd = Math.min(dd, (Math.max(0, map.toX(1040) - x) * delta) / remain);
  }
  if (distance(dd) > budget * 1.025) {
    let a = 0,
      b = dd;
    for (let i = 0; i < 11; i++) {
      const probe = (a + b) / 2;
      if (distance(probe) > budget) b = probe;
      else a = probe;
    }
    dd = a;
  }
  progress += (side * dd) / W;
  if (!wet) footCycle += (distance(dd) * (1 - trek.sail) * (1 - trek.slide)) / (u * legLength(run));
  if (dist - dd < 0.42 && distance(dist) - distance(dd) < 0.42) {
    progress = goal;
    arrive = time;
    const pause = wet ? 1.65 : trailNo % 2 ? 2.85 : 1.48;
    restUntil = time + (targetX !== null ? 4.7 : run ? 3.15 : pause);
  }
}
function pinDrop() {
  const age = time - cue;
  if (!targetX || age > 1.36) return;
  const x = targetX * W,
    y = trailY(x) - 2;
  fg.save();
  fg.translate(x, y);
  fg.globalAlpha = (1 - phase(age, 0.56, 1.36)) * 0.95;
  fg.strokeStyle = nightInk() ? "#9ce7a2" : "#167442";
  fg.lineWidth = 1.6;
  fg.beginPath();
  fg.ellipse(0, 0, (3 + 7 * phase(age, 0, 0.25)) * Math.max(1, u), 3, 0, 0, fullTurn);
  fg.stroke();
  fg.restore();
}
// The photographer studies a detail, then rests the camera against his chest.
function cameraPose(delta) {
  const attention = pressed || (time < lookUntil && !frozen());
  const age = reel ? time - reel.start : (time - startTime) % 12;
  const watching = reel ? beat(age, 0.25, 0.78, 2.05, 2.73) : beat(age, 3.2, 4.1, 6.4, 7.6);
  const following = attention || interest;
  const target = following ? focusX : map.subjectX;
  if (Math.abs(target - progress) > 0.075) face(Math.sign(target - progress));
  const eye = trailY(progress * W) - 74 * u;
  const detail = H * (following ? focusY : map.subjectY);
  const angle = clamp(
    Math.atan2(detail - eye, Math.max(Math.abs(target - progress) * W, 95)) * 38,
    -14,
    11
  );
  frameAim = frozen() ? angle : spring(frameAim, angle, 10.5, delta);
  lift = frozen()
    ? Number(pressed)
    : spring(lift, attention ? 1 : watching, attention ? 13 : 7.5, delta);
}

// The sky moves much more slowly than a footfall. During a walk we can
// leave both canvases intact between weather frames. Keep the jump shadow,
// water, glider, and new keystrokes at the same speed as the actor.
let lastAir = -1,
  frontDirty = false,
  backDirty = false;
function sceneLayers(delta) {
  const front =
    onLake() ||
    onCoast() ||
    trek.spray.length > 0 ||
    trek.slide > 0 ||
    (targetX && time - cue < 1.38) ||
    handoff;
  if (frontDirty || !delta) fg.clearRect(0, -ctxTop, W, fxHeight);
  frontDirty = !!front;
  fg.globalAlpha = 1;
  const back =
    handoff ||
    (kind === "code" && (editing || time - keyPulse < 0.12)) ||
    trek.sail > 0 ||
    (kind === "run" && time - jumpAt < 0.68);
  if (!back && !backDirty && delta && time - lastAir < (modest ? 0.041 : 0.031)) return;
  backDirty = !!back;
  lastAir = time;
  bg.clearRect(0, -ctxTop, W, fxHeight);
  bg.globalAlpha = 1;
  if (!pendingRidge && !root.dataset.boot) animatePlace();
}
function drawFrame(delta) {
  if (
    !map ||
    !rig ||
    !pathHeights ||
    !W ||
    !H ||
    moving ||
    !isUp() ||
    map.pic.id !== "p" + places[pick].id
  )
    return;
  moving = true;
  dt = delta;
  handoff?.advance();
  const fullU = u;
  if (handoff) u = handoff.scale;
  const z = kind;
  progress = onCourse(progress);
  goal = onCourse(goal);
  if (roaming()) travelStep(delta);
  const x = (progress + (handoff?.offset || 0)) * W;
  const launching = handoff && roaming() && trek.entering && time < trek.diveAt;
  const wet = !launching && inWater(handoff ? progress * W : x);
  let y = trailY(x);
  // Carry the actor's position across changing viewport heights. The swim
  // line need not coincide with either photograph's skyline.
  if (handoff?.zoom !== undefined) {
    // The new route may have different clearance beneath the text.
    y = mix(H + handoff.ground, y, phase(handoff.zoom, 0, 0.65));
  } else if (handoff && trek.previous) {
    const { bottom } = trek.previous;
    y = mix(H - bottom, y, phase(handoff.elapsed, 0, 0.95));
  } else if (!handoff) trek.previous = null;
  groundY = y;
  const wantsLook = interest || scouting || time - focusAt < 1.6;
  lookX = spring(lookX, wantsLook ? clamp((focusX - progress) * 4, -1, 1) : 0, 8, delta);
  lookY = spring(lookY, wantsLook ? clamp((focusY * H - y + 64 * u) / 140, -1, 1) : 0, 8, delta);
  if (z === "photo") cameraPose(delta);
  let jump = terrainStep(x, y, delta, wet);
  sceneLayers(delta);
  if (z === "run" && !wet) {
    const n = clamp((time - jumpAt - 0.081) / 0.52);
    const prev = hopHeight;
    hopHeight = 4 * n * (1 - n);
    // Ease into a shorter hop near the captions. Both feet still follow
    // the same arc, with the full stride returning beyond the photo stack.
    let rise = (33 + speedUp * 8) * u;
    for (const [left, right, space] of map.room) {
      const away = Math.max(left - x, x - right, 0);
      rise = Math.min(rise, Math.max(3 * u, y - space - 6 * u) + away * 0.4);
    }
    jump = hopHeight * rise;
    if (prev > 0.001 && hopHeight <= 0.001) {
      landed = time;
      switchSound("land");
    }
    if (jump > 0) {
      bg.save();
      bg.translate(x, y);
      bg.scale(1 - 0.48 * hopHeight, 1);
      bg.globalAlpha = 0.55 - 0.24 * hopHeight;
      bg.fillStyle = nightInk() ? "#0c231b" : "#597968";
      bg.beginPath();
      bg.ellipse(0, 0, 13 * u, 1.8 * u, 0, 0, fullTurn);
      bg.fill();
      bg.restore();
    }
  }
  const signX = facing();
  const away = 1 - Math.abs(signX);
  const baseY = y - (z === "code" ? 98 : 103) * u - jump;
  if (trek.sail > 0) canopy(x, baseY, trek.sail);
  // Pivot over the planted foot. The body turns through the narrow pose
  // as the leading shoulder crosses, with a tiny bend in the knees.
  avatar.style.transform =
    shiftCSS(x - (60 + direction * away * 1.8) * u, baseY) +
    (layoutUnit === u ? "" : " scale(" + round(u / layoutUnit) + ")");
  flip.style.transform =
    "scale(" +
    round((signX < 0 ? -1 : 1) * (0.29 + 0.71 * Math.abs(signX))) +
    "," +
    round(1 - 0.042 * away) +
    ")";
  if (trek.swimming) swimPose(x, y, delta);
  else landPose(x, y);
  drawSpray();
  if (trek.place === places[pick].id) trek.last = { bottom: H - y + jump, swimmer: trek.swimming };
  dress();
  pinDrop();
  smoke();
  soundFrame();
  u = fullU;
  dt = 0;
  moving = false;
  if (awaitCross) {
    const step = awaitCross;
    awaitCross = 0;
    choosePlace(pick + step, true, step, targetX === null);
  }
}
function shiftCSS(a, b) {
  return "translate3d(" + round(a) + "px," + round(b) + "px,0)";
}
let prevTick = 0,
  inView = true;
function tick(timestamp) {
  drawId = 0;
  if (!active() || !inView || !isUp()) return;
  const delta = prevTick ? Math.min((timestamp - prevTick) / 1000, 0.065) : 0;
  // Match a 60 Hz beat on phones. Breathing and small idle gestures can
  // tick at 30 Hz until input, a change of scene, or the next stride.
  const settling =
    modest &&
    !handoff &&
    !coatSwap &&
    !pressed &&
    !interest &&
    !scouting &&
    !reel &&
    !editing &&
    kind === "travel" &&
    !trek.swimming &&
    drive < 0.02 &&
    time - turnStart > 0.32 &&
    time - focusAt > 1.6 &&
    time - startTime > 0.9 &&
    time + 0.1 < restUntil;
  const interval = settling ? 0.031 : modest ? 0.014 : 0.009;
  if (delta >= interval || !prevTick) {
    prevTick = timestamp;
    time += delta;
    runReel();
    drawFrame(delta);
  }
  if (!drawId && active()) drawId = requestAnimationFrame(tick);
}
function wake() {
  if (!drawId && active() && inView) {
    prevTick = 0;
    drawId = requestAnimationFrame(tick);
  }
}
function switchMotion(pause) {
  if (pause && reel) stopReel();
  isPaused = pause;
  articleAPI.setPaused(pause);
  syncCreditPhoto();
  root.classList.toggle("paused", pause);
  const title = pause ? "Play motion" : "Pause motion";
  halt.setAttribute("aria-label", title);
  halt.title = title;
  $("path", halt).setAttribute(
    "d",
    pause ? "M6 3L17 10L6 17Z" : "M5 4h3.5v12H5zM11.5 4H15v12h-3.5Z"
  );
  if (pause) {
    stopPageMoves();
    window.skipBoot?.();
    endChange();
    if (handoff) {
      if (trek.entering) {
        trek.entering = false;
        trek.diveAt = -10;
      }
      finishRidge();
      drawFrame(0);
    }
    hush();
    cancelAnimationFrame(drawId);
    drawId = 0;
    root.getAnimations({ subtree: true }).forEach((a) => {
      try {
        a.finish();
      } catch {
        a.cancel();
      }
    });
  } else wake();
}
