let restorePending = null,
  moving = false,
  awaitCross = 0;
function waypoints() {
  return closeup ? [0.29, 0.49, 0.695, 0.32, 0.54] : places[pick].route;
}
function edge() {
  return Math.min(
    0.3,
    Math.max(
      0.052,
      ((kind === "run" ? 56 : kind === "rest" ? 59 : kind === "rain" ? 67 : 48) * u) / W
    )
  );
}
function firstPosition(type) {
  if (type === "code") return closeup ? 0.25 : 0.164;
  if (type === "rest") return closeup ? 0.43 : 0.215;
  if (type === "photo") return closeup ? 0.245 : 0.174;
  if (type === "run") return closeup ? 0.205 : 0.092;
  return waypoints()[0];
}
function face(side) {
  if (side && side !== direction) {
    turnSign = direction;
    direction = side;
    turnStart = motionOK() ? time : -20;
    drive *= 0.28;
  }
}
function destination(fraction, manual = false) {
  goal = clamp(fraction, edge(), 1 - edge());
  const side = Math.sign(goal - progress);
  face(side);
  if (manual) {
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
function initRoute(keep = false) {
  const route = waypoints();
  if (!keep) progress = firstPosition(kind);
  progress = clamp(progress, edge(), 1 - edge());
  if (kind === "rest" || kind === "code") progress = flatSpot(progress);
  direction = 1;
  trailNo = 1;
  goal = kind === "run" ? (progress > 0.6 ? edge() + 0.037 : 1 - edge() - 0.032) : route[1];
  if (Math.abs(goal - progress) < 0.065) goal = route[2];
  if (goal < progress) direction = -1;
  restUntil = time + (kind === "run" ? 0.93 : kind === "travel" ? 0.72 : 0.22);
  if (kind === "photo" || kind === "rest") direction = 1;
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
  const low = kind === "rest" || kind === "code",
    wasLow = prev.was === "rest" || prev.was === "code";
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
  if (!options.keepCamera && cameraOpen()) closeNow(false);
  if (editing) cancelTyping(false);
  restorePending = null;
  endChange();
  hideTip();
  if (!options.first && previous !== newKind) coatSwap = snapshotBody();
  kind = newKind;
  const r = roles[fact.indexOf(kind)];
  root.dataset.kind = kind;
  voice.textContent = r[2];
  invitation.textContent = r[3];
  ctrlKeys.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === kind)));
  vista.setAttribute("aria-label", labels[kind]);
  startTime = time;
  shutter = cue = -30;
  frameAim = lift = wind = 0;
  resetWind();
  resetSky();
  typedAt = time;
  paragraphAt = 0;
  chunk = "";
  typed = 0;
  manualAt = -40;
  lookX = lookY = 0;
  focusAt = -99;
  interest = false;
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
  if (kind === "rest") restPose();
  if (kind === "rain") clearAir();
  if ((previous === "rain" || previous === "rest") && previous !== newKind && motionOK()) {
    const copy = document.createElement("canvas");
    copy.width = inkLayer.width;
    copy.height = inkLayer.height;
    copy.style.cssText =
      "position:absolute;left:0;bottom:0;z-index:3;pointer-events:none;width:100%;height:" +
      fxHeight +
      "px";
    const g = copy.getContext("2d");
    g.drawImage(inkLayer, 0, 0);
    g.drawImage(cueLayer, 0, 0);
    vista.append(copy);
    const task = artistMotion(
      copy,
      [
        { opacity: 0.82, translate: "0 0" },
        { opacity: 0, translate: previous === "rain" ? "0 " + round(20 * u) + "px" : "0 0" },
      ],
      220
    );
    if (task)
      task.finished.then(
        () => copy.remove(),
        () => copy.remove()
      );
    else copy.remove();
  }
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
  if (!options.first && !options.quiet && !options.duringPlay && !closeup && kind !== "photo")
    showTip();
  drawFrame(0);
}
function selectRole(next, quick = false) {
  if (!isUp()) return;
  if (cameraOpen() && cam.demo) stopReel();
  if (cameraOpen()) cam.queuePlay = false;
  const old = kind,
    keep = next !== old;
  if (next === "photo") {
    if (cameraOpen()) {
      if (cam.stage === "out") {
        cam.nextRole = "photo";
        return;
      }
      if (cam.viewing) {
        if (kind !== "photo") changeRole("photo", { keep: true, keepCamera: true });
        startLive();
      } else leavePhoto();
      return;
    }
    if (reel) stopReel();
    if (kind !== "photo") changeRole("photo", { keep: true });
    openView(false, false, quick ? old : null);
  } else if (cameraOpen()) {
    if (reel) stopReel();
    cam.backRole = null;
    cam.nextRole = next;
    ctrlKeys.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === next)));
    if (cam.stage !== "out") leavePhoto();
  } else changeRole(next, { keep });
}
function walkTo(point) {
  travelOut = point < 0.085 ? -1 : point > 0.915 ? 1 : 0;
  const reach = Math.min(0.21, (74 * u) / W);
  const to = travelOut
    ? travelOut > 0
      ? Math.min(point, progress + reach)
      : Math.max(point, progress - reach)
    : point;
  destination(to, true);
}
function hop() {
  if (time - jumpAt < 0.73) return;
  if (frozen()) {
    progress = clamp(progress + 0.12 * direction, edge(), 1 - edge());
    drawFrame(0);
    return;
  }
  jumpAt = time;
  if (arrive > 0 || restUntil > time + 0.22) {
    restUntil = time + 0.08;
    if (arrive > 0) restUntil = time;
  }
}
function travelStep(delta) {
  const route = waypoints(),
    run = kind === "run";
  if (isPaused || (kind === "rain" && storm.busy)) return;
  if (kind === "travel") {
    peekLevel = spring(peekLevel, pressed ? 1 : 0, pressed ? 10 : 7, delta);
    if (pressed) {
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
  if (arrive > 0 && time >= restUntil) {
    if (targetX !== null) targetX = null;
    trailNo = (trailNo + 1) % route.length;
    if (run) destination(progress > 0.5 ? edge() + 0.037 : 1 - edge() - 0.037);
    else {
      const to = route[trailNo];
      if (Math.abs(progress - to) < 0.025) trailNo = (trailNo + 1) % route.length;
      destination(route[trailNo]);
    }
    arrive = -10;
  }
  const dist = Math.abs(goal - progress) * W,
    side = goal > progress ? 1 : -1;
  const grade = clamp(
    (groundAt(progress * W + direction * 15 * u) - groundAt(progress * W)) / (15 * u),
    -0.6,
    0.6
  );
  const vmax = run ? (reel ? 143 : 168) + 96 * speedUp : kind === "rain" ? 57 : 64;
  const speed =
    vmax *
    clamp(1 + 0.55 * Math.min(grade, 0) - Math.max(grade, 0) * 0.16, 0.54, 1.06) *
    (kind === "rain" ? 1 - Math.abs(wind) * 0.42 : travelOut ? 1.38 : 1);
  const rate = clamp(Math.sqrt(dist / (u * (run ? 66 : 16))), 0.16, 1);
  drive = spring(drive, rate, run ? 6.6 : 10, delta);
  const dd = Math.min(
    dist,
    (delta * u * speed * Math.max(0.13, drive)) / Math.sqrt(1 + grade * grade)
  );
  progress += (side * dd) / W;
  footCycle += dd / (u * (run ? 116 : 63));
  if (dist - dd < 0.42) {
    progress = goal;
    arrive = time;
    restUntil = time + (targetX !== null ? 4.7 : run ? 3.15 : kind === "rain" ? 1.72 : 2.86);
  }
}
function pinDrop() {
  const age = time - cue;
  if (!targetX || age > 1.36) return;
  const x = targetX * W,
    y = groundAt(x) - 2;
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
function cameraPose(delta) {
  const pose = cam.preset || { x: 0.62, y: 0.47, fy: 0.48 };
  const targeting = liveCam() || (cam.stage === "expose" && time - shutter < 0.23);
  const angle = targeting
    ? clamp(-5 + (pose.y - 0.46) * 27 + (cam.point?.y - 0.5 || 0) * 6, -15, 12)
    : 0;
  frameAim = spring(frameAim, angle, 12, delta);
  lift = spring(lift, targeting ? 1 : 0, targeting ? 10.7 : 8.7, delta);
  if (frozen()) lift = targeting ? 1 : 0;
}
function drawFrame(delta) {
  if (!map || !rig || !pathHeights || !W || !H || moving) return;
  moving = true;
  dt = delta;
  if (cameraOpen()) moveCamera();
  if (restorePending && time >= restorePending.at) {
    const k = restorePending.kind;
    restorePending = null;
    changeRole(k, { keep: true, quiet: true });
  }
  const z = kind;
  if (z === "rain") weather(delta);
  if (["travel", "rain", "run"].includes(z)) travelStep(delta);
  const flightPose = z === "photo" && cameraOpen() ? cam.position : 0;
  const x = (flightPose ? mix(progress, cam.actor, flightPose) : progress) * W,
    y = groundAt(x);
  const k = flightPose ? mix(1, cam.scale, flightPose) : z === "rest" && !closeup ? 1.24 : 1;
  groundY = y;
  const wantsLook = interest || time - focusAt < 1.6;
  lookX = spring(lookX, wantsLook ? clamp((focusX - progress) * 4, -1, 1) : 0, 8, delta);
  lookY = spring(lookY, wantsLook ? clamp((focusY * H - y + 64 * u) / 140, -1, 1) : 0, 8, delta);
  for (const c of [fg, bg]) {
    c.clearRect(0, -ctxTop, W, fxHeight);
    c.globalAlpha = 1;
  }
  if (z === "photo") cameraPose(delta);
  let jump = 0;
  if (z === "run") {
    const n = clamp((time - jumpAt - 0.081) / 0.52);
    const prev = hopHeight;
    hopHeight = 4 * n * (1 - n);
    jump = hopHeight * (33 + speedUp * 8) * u;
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
  const turn = phase(time - turnStart, 0, 0.156),
    signX = turn === 1 ? direction : mix(turnSign, direction, turn);
  const away = 1 - Math.abs(signX);
  const tilt =
    z === "rest"
      ? (Math.atan2(groundAt(x + 44 * u) - groundAt(x - 44 * u), 88 * u) * 180) / Math.PI
      : 0;
  const baseY = y - (z === "code" ? 98 : 103) * u - jump;
  const displayU = u * k;
  avatar.style.transform = shiftCSS(
    x - 60 * displayU,
    baseY - (displayU - u) * (z === "code" ? 98 : 103)
  );
  if (k !== 1) {
    flip.style.width = round(120 * displayU) + "px";
    flip.style.transformOrigin = "50% 88.8%";
  } else if (flip.style.width) {
    flip.style.width = "";
    flip.style.transformOrigin = "";
  }
  flip.style.transform =
    "rotate(" +
    round(clamp(tilt, -14, 14)) +
    "deg) scale(" +
    round((signX < 0 ? -1 : 1) * (0.51 + 0.49 * Math.abs(signX))) +
    "," +
    round(1 - 0.039 * away) +
    ")";
  if (z === "code") typing(time, x);
  else if (z === "rest") {
    const tempU = u;
    u = displayU;
    repose(time);
    u = tempU;
  } else {
    if (z === "photo" && k !== 1) {
      const baseU = u;
      u = displayU;
      onFeet(x, time);
      u = baseU;
    } else onFeet(x, time);
    if (z === "rain") wetWeather(x, y);
  }
  dress();
  pinDrop();
  smoke();
  settleCard();
  soundFrame();
  dt = 0;
  moving = false;
  if (awaitCross) {
    const step = awaitCross;
    awaitCross = 0;
    choosePlace(pick + step, true, step);
  }
}
function shiftCSS(a, b) {
  const dpi = window.devicePixelRatio || 1;
  return "translate3d(" + Math.round(a * dpi) / dpi + "px," + Math.round(b * dpi) / dpi + "px,0)";
}
let prevTick = 0,
  inView = true;
function tick(timestamp) {
  drawId = 0;
  if (!active() || !inView || (!isUp() && !readingNow())) return;
  if (readingNow() && reader.scrollTop > reader.clientHeight) return;
  const delta = prevTick ? Math.min((timestamp - prevTick) / 1000, 0.065) : 0;
  if (delta > 0.009 || !prevTick) {
    prevTick = timestamp;
    time += delta;
    runReel();
    drawFrame(delta);
  }
  drawId = requestAnimationFrame(tick);
}
function wake() {
  if (!drawId && active() && inView) {
    prevTick = 0;
    drawId = requestAnimationFrame(tick);
  }
}
function switchMotion(pause) {
  isPaused = pause;
  root.classList.toggle("paused", pause);
  const title = pause ? "Play motion" : "Pause motion";
  halt.setAttribute("aria-label", title);
  halt.title = title;
  $("path", halt).setAttribute(
    "d",
    pause ? "M6 3L17 10L6 17Z" : "M5 4h3.5v12H5zM11.5 4H15v12h-3.5Z"
  );
  vapor.hidden = pick !== 0 || pause;
  if (pause) {
    hush();
    cancelAnimationFrame(drawId);
    drawId = 0;
    if (!reel && cam.stage === "out") closeNow();
    if (!reel && cam.stage === "expose") closeNow();
    if (!reel && cam.fireAt !== null) fireCamera();
    if (!reel && cameraOpen()) moveCamera();
    root.getAnimations({ subtree: true }).forEach((a) => {
      try {
        a.finish();
      } catch {
        a.cancel();
      }
    });
  } else wake();
}
