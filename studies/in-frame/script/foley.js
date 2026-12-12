const soundButton = $("#sound");
const Sound = window.AudioContext || window.webkitAudioContext;
soundButton.hidden = !Sound;
let ac = null,
  ear,
  air,
  airGain,
  floorGain,
  panner;
let audioType = "",
  soundStep = -1,
  audioClock = -1,
  soundKey = -1,
  soundShutter = -1,
  dropTime = 0,
  clothTime = 0,
  audioActive = false;
function prepareSound() {
  ac = new Sound();
  ear = ac.createGain();
  ear.gain.value = 0.58;
  ear.connect(ac.destination);
  panner = typeof ac.createStereoPanner === "function" ? ac.createStereoPanner() : ac.createGain();
  panner.connect(ear);
  air = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  let a = air.getChannelData(0),
    state = 1095;
  for (let i = 0; i < a.length; i++) {
    state = (state * 16807) % 2147483647;
    a[i] = state / 1073741824 - 1;
  }
  const haze = (type, f, q) => {
    const src = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      v = ac.createGain();
    src.buffer = air;
    src.loop = true;
    filter.type = type;
    filter.frequency.value = f;
    filter.Q.value = q;
    v.gain.value = 0;
    src.connect(filter);
    filter.connect(v);
    v.connect(ear);
    src.start(0, rand(f) * 2.5);
    return v.gain;
  };
  airGain = haze("bandpass", 380, 0.87);
  floorGain = haze("bandpass", 6300, 0.78);
  audioClock = -1;
  audioType = "";
}
function hush() {
  if (!ac) return;
  airGain.setTargetAtTime(0, ac.currentTime, 0.037);
  floorGain.setTargetAtTime(0, ac.currentTime, 0.037);
  audioActive = false;
}
function offSound() {
  const old = ac;
  hush();
  if (old) {
    ear.gain.setTargetAtTime(0.00001, old.currentTime, 0.018);
    setTimeout(() => old.close().catch(() => {}), 115);
  }
  ac = null;
}
function soundLabel() {
  const live = !!ac;
  soundButton.setAttribute("aria-pressed", String(live));
  soundButton.title = live ? "Mute sound" : "Turn on sound";
  soundButton.setAttribute("aria-label", soundButton.title);
  $("path", soundButton).setAttribute(
    "d",
    "M2 8H5L10 4V16L5 12H2Z " + (live ? "M13 7q3 3 0 6M16 4q6 6 0 12" : "M13 8l5 5M18 8l-5 5")
  );
}
soundButton.onclick = async () => {
  if (!Sound) return;
  if (ac) {
    offSound();
    soundLabel();
    return;
  }
  try {
    prepareSound();
    soundLabel();
    await ac.resume();
  } catch {
    offSound();
    soundLabel();
    soundButton.hidden = true;
  }
};
function noise(f, len, gain, q = 1, delay = 0, attack = 0.002) {
  const t = ac.currentTime + delay,
    src = ac.createBufferSource(),
    filter = ac.createBiquadFilter(),
    out = ac.createGain();
  src.buffer = air;
  filter.type = "bandpass";
  filter.frequency.value = f;
  filter.Q.value = q;
  out.gain.setValueAtTime(0.00001, t);
  out.gain.linearRampToValueAtTime(gain, t + attack);
  out.gain.exponentialRampToValueAtTime(0.00001, t + len);
  src.connect(filter);
  filter.connect(out);
  out.connect(panner);
  src.start(t, 0.1 + rand(962 * t + f) * 2);
  src.stop(t + len + 0.01);
}
function note(from, to, len, gain, delay = 0, attack = 0.002) {
  const t = ac.currentTime + delay,
    src = ac.createOscillator(),
    out = ac.createGain();
  src.frequency.setValueAtTime(from, t);
  src.frequency.exponentialRampToValueAtTime(to, t + len * 0.87);
  out.gain.setValueAtTime(0.00001, t);
  out.gain.linearRampToValueAtTime(gain, t + attack);
  out.gain.exponentialRampToValueAtTime(0.00001, t + len);
  src.connect(out);
  out.connect(panner);
  src.start(t);
  src.stop(t + len + 0.006);
}
function footfall(step) {
  const tone = 1 + 0.1 * wave(step * 0.44),
    fast = kind === "run";
  note((fast ? 119 : 94) * tone, 57, 0.124, fast ? 0.077 : 0.052);
  noise(312 * tone, 0.14, 0.18, 0.77);
  noise((pick === 3 ? 4100 : 2190) * tone, 0.125, fast ? 0.068 : 0.05, 0.65, 0.012, 0.006);
  if (kind === "rain") {
    noise(5340, 0.23, 0.069, 0.5, 0.005, 0.009);
    noise(1500, 0.26, 0.043, 0.6, 0.039, 0.017);
  } else if (!fast) noise(1650, 0.2, 0.043, 0.71, 0.03, 0.021);
}
function soundFrame() {
  if (!ac || ac.state !== "running") return;
  if (!isUp() || !active() || !inView) {
    if (audioActive) hush();
    return;
  }
  const first = audioType !== kind || !audioActive;
  if (first) {
    audioType = kind;
    soundStep = Math.floor(footCycle * 2);
    soundKey = keyPulse;
    soundShutter = shutter;
    dropTime = 0;
    clothTime = time + 0.35;
    audioActive = true;
  }
  const now = ac.currentTime;
  if (first || now - audioClock > 0.075) {
    const wet = kind === "rain";
    if (panner.pan) panner.pan.setTargetAtTime((progress - 0.5) * 0.8, now, 0.095);
    airGain.setTargetAtTime(
      wet
        ? (0.044 + 0.059 * Math.abs(wind)) * (1 + storm.brace * 0.27)
        : kind === "rest"
          ? 0.016 - 0.01 * sky.dusk
          : 0.002,
      now,
      0.16
    );
    floorGain.setTargetAtTime(wet ? 0.021 + 0.012 * Math.abs(wind) : 0, now, 0.13);
    audioClock = now;
  }
  const step = Math.floor(footCycle * 2);
  if (soundStep !== step && drive > 0.3 && hopHeight < 0.08) footfall(step);
  soundStep = step;
  if (kind === "travel" && time >= clothTime) {
    noise(1650, 0.29, 0.05, 0.6, 0, 0.026);
    noise(2980, 0.21, 0.036, 0.68, 0.122, 0.01);
    clothTime = Infinity;
  }
  if (kind === "travel" && time > arrive + 0.1 && time < arrive + 0.35 && clothTime === Infinity)
    clothTime = arrive + 0.38;
  if (kind === "rain" && time > dropTime) {
    const n = rand(time + 0.123);
    noise(5000 + n * 2300, 0.074, 0.042, 0.65);
    note(760 + n * 590, 1400 + n * 880, 0.038, 0.0075);
    dropTime = time + 0.062 + n * 0.16;
  }
  if (kind === "photo" && shutter !== soundShutter && shutter >= 0) {
    noise(3120, 0.042, 0.133, 0.62);
    noise(780, 0.076, 0.24, 0.92, 0.009);
    note(508, 220, 0.065, 0.044, 0.008);
    noise(2070, 0.103, 0.155, 0.75, 0.084);
    noise(6110, 0.059, 0.054, 0.83, 0.09);
    note(312, 176, 0.081, 0.05, 0.084);
  }
  if (kind === "code" && keyPulse !== soundKey && keyPulse >= 0) {
    const t = rand(typed + paragraphAt);
    noise(1550 + t * 760, 0.037, 0.119, 0.69);
    note(545 + t * 84, 345 + t * 40, 0.048, 0.041);
    noise(2820, 0.042, 0.063, 0.95, 0.037 + t * 0.011);
  }
  soundShutter = shutter;
  soundKey = keyPulse;
}
function switchSound(id) {
  if (!ac || ac.state !== "running" || !active() || !inView || !isUp()) return;
  if (id === "lock") {
    note(1190, 1190, 0.061, 0.013, 0, 0.008);
    note(1770, 1770, 0.066, 0.008, 0.063, 0.005);
  } else if (id === "ev") {
    noise(1780, 0.042, 0.08, 1.1);
    note(461, 332, 0.026, 0.015);
  } else if (id === "raise" || id === "lower") {
    noise(2280, 0.21, 0.03, 0.69, 0.01, 0.037);
    noise(774, 0.25, 0.07, 0.87, 0.02, 0.031);
  } else if (id === "paper") {
    noise(4100, 0.18, 0.05, 0.79, 0, 0.044);
    noise(1257, 0.16, 0.075, 0.65, 0.054, 0.03);
    noise(2530, 0.065, 0.044, 0.86, 0.12);
  } else if (id === "land") {
    note(112, 46, 0.177, 0.084);
    noise(425, 0.159, 0.16, 0.68);
    noise(2452, 0.14, 0.08, 0.54, 0.016);
  } else if (id === "write") {
    note(372, 242, 0.057, 0.044);
    noise(1050, 0.085, 0.131, 0.86);
    noise(1460, 0.056, 0.084, 0.78, 0.062);
  } else if (id === "splash") {
    note(107, 46, 0.24, 0.079);
    noise(480, 0.23, 0.186, 0.78);
    noise(2450, 0.3, 0.135, 0.52, 0.014, 0.028);
    noise(5050, 0.18, 0.061, 0.9, 0.097, 0.012);
  } else if (id === "gust") {
    noise(185, 0.88, 0.173, 0.72, 0, 0.21);
    noise(970, 0.79, 0.099, 0.6, 0.015, 0.29);
  } else if (id === "stretch") {
    noise(570, 0.46, 0.046, 0.8, 0, 0.106);
    noise(1550, 0.45, 0.024, 0.91, 0.08, 0.113);
  }
}
