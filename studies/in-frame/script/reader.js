const lettering =
    "Have you ever been afraid to SSH into a Linux machine to retrieve some logs, or, God forbid, restart a failed service? Many of us live in the safe, local world of our IDEs and fancy, chromium-based browsers, with no need to escape from our comfort zones. I used to think that there was no point in challenging myself with CI issues when I could just wait for someone else to fix them. The code works locally. \"80% coverage\" AI-written tests pass. Whatever happens next isn't my problem, right? Now, I would argue otherwise. How & Why I switched to SDET During my React premature-optimization era, a recruiter reached out to me with a role I was skeptical about. It was an emerging test automation team, so I'd be writing deployment configs, working with CI, and building E2E tests from scratch. After a few interviews, I realized my reluctance wasn't really about the role. It was fear. Fear of not being able to catch up with so many things that were new to me. Things I'd spent years avoiding would suddenly become my responsibility. Then, there's that cliché interview question: \"Why should we hire you?\" I never had a good answer. I could talk about reusable components and cutting-edge tech, but so could everyone else. The fact is, the SDET role scared me — that's exactly why I took it. Being a SDET The first thing you notice after becoming an SDET is that nobody really cares about you or your tests. Your work is either invisible or gets a quick \"wow, great job,\" which is forgotten about the next day. Compared to highly visible frontend work, that sucks. The difference is simple: a few hours spent on a new button or dialog produces something tangible you can immediately show. Testing doesn't work that way. You can spend months writing hundreds of tests, and unless you actively make them reliable and easy to use, nobody notices they exist at all. Fighting for visibility First of all, why do test results need visibility? The answer is simple: it is so failures get fixed quickly instead of sitting in the backlog. Failed tests are an accumulating trap, like a snowball rolling downhill — the more of them there are, the harder it becomes to stay sane. Over time, excessive failures further reduce visibility: once everything is red, the tests become little more than a waste of CPU cycles. When a team reaches the point where the test results are reviewed on every run, testing stops being noise and becomes a representation of a system's state. How to achieve higher visibility Camouflage the tests This might sound silly, but I've found it surprisingly effective. The idea is simple: make the tests behave like a real QA would. Our system automatically creates bugs with screenshots and replication steps, then assigns them to the dev team lead. Once the developer fixes the bug, they can mark it as resolved, and our test runner will either close the bug or reopen it with an updated description if the issue persists. Minimize the bugs Camouflaging tests is effective, but they can quickly lose their impact if too many bugs flood the system. With a constantly changing UI, some test failures are inevitable, but there are ways to reduce noise and keep bug reports minimal: Dependency-aware execution: Every test has a list of \"parent\" tests (yes, we deliberately chose what's typically considered a bad practice in testing). For example, if the login fails, there's no point in running the remaining tests because they're guaranteed to fail. This speeds up execution and generates substantially fewer bugs. The same system applies when the site is down; we simply skip everything. Capping repeated failures: If the same error appears multiple times, we only log a limited number of bugs for it. For instance, if a random error dialog pops up, only 8 bugs are created instead of dozens. Keep moving Always find new ways to improve or replace parts of the current workflow. Do you have problems with debugging failed deploys? Maybe you could write a quick parser of the logs and attach those to your reporting system. You can even vibe-code those. Pragmatic approach to tests Once I started writing tests full-time, I had all the time in the world to make my scenarios as sophisticated as possible. Did it help? No. I found that simpler tests bring higher ROI. They're easier to write, break less often, and build trust in the suite over time. You might argue that simple tests miss edge cases. In practice, clever tests harm the reputation of the reliable tests and are eventually closed with \"By Design.\" SDET should be resilient Do you know the main enemy of reliable tests? Flaky environments. An SDET has to ensure that the deployments are stable; if current deployment pipelines are consistently failing, your tests are slowly rotting. Please make sure to write your own pipelines, or at least some wrappers, to guarantee a reliable schedule! Reduce friction Be proactive when collaborating with other devs, treat them as your \"customers\". Always try to make their lives simpler; by doing so, you are one step closer to making tests a norm in the development workflow. Have meaningful error messages Your error messages should tell you what failed and, ideally, make it obvious. Coming back The decision I'd been working as an SDET for more than a year. Even though it gave me life-changing lessons on how to approach my work, I still decided to switch back to frontend at the same company. The main reason is that the deeper you go, the more you build project-specific knowledge that doesn't transfer. The lessons got smaller. Honestly, I just missed the frontend, and now I'm no longer afraid to do some nasty CI stuff. The move Remember when I said broken pipelines should be your responsibility? It became clear to me that the resilience part applies not only to SDETs but also to all devs. The noticeable shift is that I no longer ignore failed CI. I check why something broke instead of waiting for someone else to notice. You won't always be able to fix it without proper DevOps knowledge, but it's worth learning — be the dev who actually cares! Writing a lot of tests changed how I write code. I pay more attention to edge cases and structure things so they're easy to test. For example, when using React, I now extract as much logic into plain JS functions as possible — no hooks, no components, no worrying about shallow vs. full DOM rendering. These days, good test titles might be all that's needed. AI can usually write good enough tests. But AI isn't yet great at knowing what to test. The scenarios still have to come from you. Conclusion Should every frontend dev do the same? Probably not. But find the thing that scares you. The thing you've been hoping someone else will handle. That's your version of this. It has also finally given me a real answer to that stupid interview question. Hit me up on X with the links below if you want to discuss pretty much anything.Thank you for reading!",
  inline = false,
  rolls = [
    {
      title: "Coast and city",
      id: "Dd7N9nvDGaU",
      num: 4,
      pics: [
        { src: "04_00", alt: "Sunset in the hills" },
        { src: "04_01", alt: "A sea stack" },
        { src: "04_02", alt: "Trees above rocks" },
        { src: "04_03", alt: "A small bay" },
        { src: "04_04", alt: "Cliffs falling into the sea" },
        { src: "04_05", alt: "Black cliffs in mist" },
        { src: "04_06", alt: "A view over the islands" },
        { src: "04_07", alt: "A ridge vanishing into cloud" },
        { src: "04_08", alt: "The shore from above" },
        { src: "04_09", alt: "Inlets beneath an overcast sky" },
        { src: "04_10", alt: "A house in long grass" },
        { src: "04_11", alt: "A white horse in the city at night" },
        { src: "04_12", alt: "A guitarist playing in the street" },
        { src: "04_13", alt: "A street crowd under green light" },
      ],
    },
    {
      title: "Crater and forest",
      id: "DgBdQDDDReM",
      num: 0,
      pics: [
        { src: "00_00", alt: "Mist over the red rim of a crater" },
        { src: "00_01", alt: "Sun on the far side of the crater" },
        { src: "00_02", alt: "Clouds spilling into the valley" },
        { src: "00_03", alt: "Wood carving and weaving, side by side" },
        { src: "00_04", alt: "Tall trees in pools of water" },
        { src: "00_05", alt: "A stream between ferns" },
        { src: "00_06", alt: "A pond and a building at the end of a path" },
        { src: "00_07", alt: "The canopy against the light" },
        { src: "00_08", alt: "Sunbeams through the forest" },
        { src: "00_09", alt: "Birds on a grey lake" },
        { src: "00_10", alt: "A trail and a view up a tree" },
      ],
    },
    {
      title: "Steam",
      id: "DffYjT0CZtT",
      num: 1,
      pics: [
        { src: "01_00", alt: "A path below a low branch" },
        { src: "01_01", alt: "Steam across a clearing" },
        { src: "01_02", alt: "Branches above a dark pool" },
        { src: "01_03", alt: "A tree reflected through mist" },
        { src: "01_04", alt: "A bird by the water" },
        { src: "01_05", alt: "Blue water and ochre mud" },
        { src: "01_06", alt: "Purple flowers" },
        { src: "01_07", alt: "Tracks in the mud" },
        { src: "01_08", alt: "Steam over pale rocks" },
      ],
    },
    {
      title: "Auckland",
      id: "Deayk2-kzp6",
      num: 2,
      pics: [
        { src: "02_00", alt: "A path between palms" },
        { src: "02_01", alt: "Two stacks of stones" },
        { src: "02_02", alt: "A red fruit among leaves" },
        { src: "02_03", alt: "The Sky Tower framed in stone" },
        { src: "02_04", alt: "A city square near dusk" },
        { src: "02_05", alt: "Maksym on a wooden platform above Auckland" },
        { src: "02_06", alt: "A shaded trail" },
        { src: "02_07", alt: "A pigeon flying through the branches" },
        { src: "02_08", alt: "Auckland beyond a ridge and a footpath" },
        { src: "02_09", alt: "A red building in town" },
      ],
    },
    {
      title: "Mountain light",
      id: "Dde9jA9Da2N",
      num: 5,
      pics: [
        { src: "05_00", alt: "Mountain ridges in the last light" },
        { src: "05_01", alt: "A tent at sunset" },
        { src: "05_02", alt: "Night sky, peaks and half a cable car" },
        { src: "05_03", alt: "The other half of the cable car, goats and water" },
        { src: "05_04", alt: "A quayside in three photographs" },
      ],
    },
    {
      title: "After dark",
      id: "DbMR5j2if8c",
      num: 6,
      pics: [
        { src: "06_00", alt: "A cart and a car reflected in water" },
        { src: "06_01", alt: "Blurred orange pipes" },
        { src: "06_02", alt: "A hedgehog and a motorbike" },
        { src: "06_03", alt: "A hedgehog under street lights" },
        { src: "06_04", alt: "A lamp shining on a wall" },
      ],
    },
    {
      title: "In transit",
      id: "DbB0PaODE9h",
      num: 7,
      pics: [
        { src: "07_00", alt: "A tram streaking across a bridge in Prague" },
        { src: "07_01", alt: "Bright signs above a crossing" },
        { src: "07_02", alt: "A train at dusk" },
        { src: "07_03", alt: "A green and white train between buildings" },
      ],
    },
    {
      title: "Structures",
      id: "Da83oEwDHgK",
      num: 8,
      pics: [
        { src: "08_00", alt: "An interchange seen from above" },
        { src: "08_01", alt: "A red-lit tower in fog" },
        { src: "08_02", alt: "Pipes and steam after dark" },
        { src: "08_03", alt: "Vapour rising into a blue sky" },
      ],
    },
    {
      title: "Light in Prague",
      id: "DasPbx6jJjD",
      num: 9,
      pics: [
        { src: "09_00", alt: "A lone tree against a grey sky" },
        { src: "09_01", alt: "A lamp beside the spires of a church" },
        { src: "09_02", alt: "An audience silhouetted in a beam of light" },
        { src: "09_03", alt: "A tower almost lost in fog" },
        { src: "09_04", alt: "A crane against a pink sky" },
      ],
    },
    {
      title: "Skyscrapers",
      id: "DZbGVMwjHex",
      num: 10,
      pics: [
        { src: "10_00", alt: "Looking straight up between buildings" },
        { src: "10_01", alt: "A pedestrian bridge between towers" },
        { src: "10_02", alt: "A skyline reflected in the water" },
        { src: "10_03", alt: "A bright orange tower at night" },
      ],
    },
  ];
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
function draw(internalW, internalH) {
  const el = document.createElement("canvas");
  el.width = internalW;
  el.height = internalH;
  return el.getContext("2d", { willReadFrequently: true });
}
function typeset(image, copy, width, height, options = {}) {
  const D = 2.5;
  const [sx, sy, sw, sh] = options.rect;
  const ink = options.ink || "#161d2e";
  const size = options.size || 5.3,
    tw = Math.ceil(D * size * 0.6),
    th = Math.ceil(D * size * 0.9);
  const columns = Math.ceil((width * D) / tw),
    lines = Math.ceil((height * D) / th);
  const strip = draw(columns, lines);
  strip.imageSmoothingQuality = "high";
  strip.drawImage(image, sx, sy, sw, sh, 0, 0, columns, lines);
  const light = strip.getImageData(0, 0, columns, lines);
  const fg = draw(tw * columns, th * lines),
    chars = Array.from(new Set(copy)),
    atlas = draw(tw * chars.length, th * 2);
  const table = Object.create(null);
  atlas.textBaseline = "middle";
  atlas.textAlign = "center";
  atlas.fillStyle = ink;
  chars.forEach((v, j) => {
    table[v] = j * tw;
    for (let weight = 0; weight < 2; weight++) {
      atlas.font = (weight ? "850" : "535") + " " + Math.round(size * D) + "px GMono, monospace";
      atlas.fillText(v, j * tw + 0.5 * tw, th * (weight + 0.47));
    }
  });
  const d = light.data,
    [high, low] = options.range || [145, 28],
    diff = high - low;
  for (let i = 0, u = 0; i < lines; i++) {
    for (let j = 0; j < columns; j++, u++) {
      const k = u * 4,
        v = 0.24 * d[k] + 0.62 * d[k + 1] + 0.14 * d[k + 2],
        t = clamp((high - v) / diff);
      const id = u % copy.length;
      d[k] = d[k + 1] = d[k + 2] = 0;
      d[k + 3] = 255 * Math.pow(t, 2.52) * 0.9;
      if (t < 0.025) continue;
      fg.globalAlpha = clamp(t * 1.52);
      fg.drawImage(
        atlas.canvas,
        table[copy[id]],
        t > 0.61 ? th : 0,
        tw,
        th,
        j * tw,
        i * th,
        tw,
        th
      );
    }
  }
  strip.putImageData(light, 0, 0);
  fg.globalCompositeOperation = "destination-over";
  fg.globalAlpha = 1;
  fg.imageSmoothingEnabled = false;
  fg.drawImage(strip.canvas, 0, 0, fg.canvas.width, fg.canvas.height);
  fg.globalCompositeOperation = "source-in";
  fg.fillStyle = ink;
  fg.fillRect(0, 0, fg.canvas.width, fg.canvas.height);
  return fg.canvas;
}
function colorplate(image, w, h, rect, range, home) {
  const plate = draw(Math.round(w), Math.round(h));
  plate.drawImage(image, ...rect, 0, 0, w, h);
  const colors = plate.getImageData(0, 0, w, h),
    a = colors.data;
  if (!home) {
    for (let y = 0; y < h; y++) {
      let t = clamp((y / h) * 1.85);
      for (let x = 0; x < w; x++) {
        let k = (y * w + x) * 4;
        const px = rect[0] + (x * rect[2]) / w,
          py = rect[1] + (y * rect[3]) / h;
        const person = clamp((px - 595) / 260),
          height = clamp((py - 86) / 90);
        const z = clamp(Math.max(person * height, t));
        a[k + 3] = 255 * z * z * (3 - 2 * z);
      }
    }
    plate.putImageData(colors, 0, 0);
    return plate.canvas;
  }
  const horizon = new Int32Array(w);
  const value = (i) => a[i] * 0.24 + a[i + 1] * 0.62 + a[i + 2] * 0.14;
  const limit = 136;
  for (let x = 0; x < w; x++) {
    let y = 0;
    for (; y < h - 2; y++) {
      let k = (y * w + x) * 4;
      if (value(k) < limit && value(k + w * 4) < limit && value(k + w * 8) < limit) break;
    }
    horizon[x] = y;
  }
  for (let x = 0; x < w; x++) {
    let ridge = horizon[x],
      gate = 0;
    for (let dx = -2; dx <= 2; dx++) gate += horizon[clamp(x + dx, 0, w - 1)];
    const start = Math.max(ridge - 2, gate * 0.2);
    for (let y = 0; y < h; y++) {
      const k = (y * w + x) * 4;

      const alphaByDepth = clamp((y - start) / 3);
      const byTone = clamp((range[0] - value(k)) / 34);

      const fade = clamp((y / h) * 9);
      a[k + 3] = 255 * Math.min(fade, Math.max(byTone, alphaByDepth));
    }
  }
  plate.putImageData(colors, 0, 0);
  return plate.canvas;
}

function scriptPortrait(image, copy, width, height, { ink, range, rect, size }) {
  const D = 2,
    w = Math.round(width * D),
    h = Math.round(height * D);
  const mask = draw(w, h),
    letters = draw(w, h),
    em = size * D,
    leading = em * 0.77;
  // A continuous line of joined-up text, so that a break in the image never resets the sentence.
  const text = copy + "   ",
    style = "400 " + em + "px Hand";
  letters.font = style;
  letters.textBaseline = "alphabetic";
  const span = letters.measureText(text).width;
  const tile = text.repeat(Math.ceil((w + em * 2) / span) + 2);
  const lines = [];
  for (let j = 0; j < h / leading + 7; j++) {
    const x = -((j * w * 0.997) % span) - em,
      y = (j - 2.2) * leading + Math.sin(j * 0.77) * D * 0.35;
    lines.push([x, y]);
  }
  letters.fillStyle = ink;
  letters.rotate(-0.014);
  for (const [x, y] of lines) letters.fillText(tile, x, y);
  const base = letters.getImageData(0, 0, w, h);
  letters.strokeStyle = ink;
  letters.lineJoin = "round";
  letters.lineCap = "round";
  letters.lineWidth = em * 0.088;
  for (const [x, y] of lines) letters.strokeText(tile, x, y);
  const heavy = letters.getImageData(0, 0, w, h);
  mask.drawImage(image, ...rect, 0, 0, w, h);
  const tone = mask.getImageData(0, 0, w, h);
  const t = tone.data,
    a = base.data,
    b = heavy.data,
    diff = range[0] - range[1];
  for (let i = 0; i < t.length; i += 4) {
    const k = i + 3;
    const y = clamp((range[0] - (t[i] * 0.23 + t[i + 1] * 0.65 + t[i + 2] * 0.12)) / diff);
    const v = clamp((y - 0.28) / 0.68);
    const stroke = a[k] + (b[k] - a[k]) * v * v;
    const shadow = 255 * y * y * y * 0.39;
    t[k] = shadow + (255 - shadow) * (stroke / 255) * clamp(y * 1.72);
  }
  mask.putImageData(tone, 0, 0);
  mask.globalCompositeOperation = "source-in";
  mask.fillStyle = ink;
  mask.fillRect(0, 0, w, h);
  return mask.canvas;
}

const $ = (s, x = document) => x.querySelector(s),
  $$ = (s, x = document) => [...x.querySelectorAll(s)];
const sheet = $("#paper"),
  statue = $("#cursor"),
  nav = $("#nav"),
  coast = $("#coast"),
  print = $("#print");
const reduced = matchMedia("(prefers-reduced-motion: reduce)"),
  night = matchMedia("(prefers-color-scheme: dark)");
const animate = (el, frames, duration, easing = "cubic-bezier(.15,.83,.3,1)") => {
  if (!reduced.matches && el.animate) return el.animate(frames, { duration, easing });
};
const settings = {
  writing: {
    host: coast,
    output: print,
    img: $("#p" + places[0].id),
    range: [147, 26],
    copy: lettering,
  },
  about: {
    host: $("#self"),
    output: $("#portrait"),
    img: new Image(),
    range: [156, 27],
    copy: $("#intro").textContent.trim().replace(/\s+/g, " "),
  },
};
let fontsReady = false,
  queue = 0;
function reprint() {
  const key = sheet.dataset.page,
    source = settings[key];
  if (!source || !source.host.clientWidth || !fontsReady) return;
  const { host, output, img, range, copy } = source,
    w = host.clientWidth,
    h = host.clientHeight;
  if (!w || !h || !img.complete || !img.naturalWidth) return;
  const manuscript = $("#about").hasAttribute("data-ink");
  const code = [w, h, night.matches, manuscript, copy].join("-");
  if (source.last === code) return;
  source.last = code;
  const home = key === "writing",
    base = home ? 980 : 1080;
  const width = home ? clamp((w / h) * 273, 490, 980) : clamp((w / h) * 397, 455, 1080);
  const height = home ? clamp((h * width) / w, 174, 430) : clamp((h * width) / w, 320, 622);
  const left = (base - width) * (home ? 0.91 : 0.985),
    top = home ? 221 - Math.min(60, height * 0.14) : 110 - height * 0.085;
  const scale = img.naturalWidth / base,
    rect = [left * scale, top * scale, width * scale, height * scale];
  const px = Math.min(1660, w),
    py = (h * px) / w;
  const size = manuscript
      ? clamp(Math.min(width, px) * 0.0118, 9.4, 12.6)
      : clamp(Math.min(width, px) * 0.00535, 3.7, 6.2),
    ink =
      getComputedStyle(sheet)
        .getPropertyValue(manuscript && key === "about" ? "--black" : "--print")
        .trim() || "#223cbb";
  const block = (manuscript ? scriptPortrait : typeset)(img, copy, px, py, {
    rect,
    range,
    size,
    ink,
  });
  const real = colorplate(img, Math.round(px), Math.round(py), rect, range, home);
  real.className = "real";
  output.replaceChildren(block, real);
  if (home)
    scene.mount({
      block,
      real,
      w,
      h,
      top,
      left,
      width,
      height,
      rect,
      size,
      ink,
      manuscript,
      px,
      py,
      copy,
    });
}
function update(force = false) {
  cancelAnimationFrame(queue);
  if (force) reprint();
  else queue = requestAnimationFrame(reprint);
}
function startLandscape() {
  for (const { img } of Object.values(settings)) {
    img.addEventListener("load", () => update(), { once: true });
  }
  Promise.all([document.fonts.load("550 12px GMono"), document.fonts.load("400 28px Hand")])
    .then(() => document.fonts.ready)
    .catch(() => {})
    .then(() => {
      fontsReady = true;
      pin();
      update(true);
      new ResizeObserver(() => {
        scene.resize();
        update();
      }).observe(sheet);
    });
  night.addEventListener?.("change", () => update());
}

function switchPage() {
  const area = $("#about"),
    btn = $("#penSwitch"),
    on = area.toggleAttribute("data-ink");
  btn.setAttribute("aria-pressed", String(on));
  btn.title = on ? "Read the typed version" : "Write the page by hand";
  update(true);
  const bio = $("#intro p");
  for (const a of bio.getAnimations()) a.cancel();
  animate(
    bio,
    [
      { opacity: 0.42, translate: "0 2px" },
      { opacity: 1, translate: "0 0" },
    ],
    189
  );
  if ($("#portrait canvas"))
    animate($("#portrait canvas"), [{ opacity: 0.42 }, { opacity: 1 }], 220);
}
$("#penSwitch").onclick = switchPage;

const poses = { writing: "writer", photos: "look", work: "design", about: "wave", essay: "writer" };
const markerParts = $$("svg > g", statue),
  stillHead = $("#head"),
  leg1 = $("#rear"),
  leg2 = $("#front"),
  arm1 = $("#far"),
  arm2 = $("#cursor-arm"),
  torso = $("#bodyline");
let currentX = null,
  currentPose = "writer",
  stepId = 0;
function showGuy(id) {
  if (currentPose === id && statue.hasAttribute("data-set")) return;
  currentPose = id;
  statue.setAttribute("data-set", "");
  for (const g of markerParts) g.style.display = g.id === id ? "" : "none";
}
function located(x) {
  currentX = x;
  statue.style.transform = "translate3d(" + x + "px,0,0)";
}
function feet(n) {
  const frames = [
    [0, 12, 4, 11, 12],
    [0.125, 7, 5, 0, 13],
    [0.25, 2, 6, -11, 11],
    [0.375, -3, 6, -13, 4],
    [0.5, -4, 7, -13, 1],
    [0.625, -1, 8, -9, 4],
    [0.75, 6, 6, -4, 8],
    [0.875, 11, 3, 7, 9],
    [1, 12, 4, 11, 12],
  ];
  const t = (n % 1) * 8,
    i = Math.floor(t),
    a = frames[i],
    b = frames[i + 1];
  return [1, 2, 3, 4].map((k) => +(a[k] + (b[k] - a[k]) * (t - i)).toFixed(2));
}
function run(step, dir) {
  const phase = (step + 0.015) % 1,
    s = Math.cos((phase - 0.1) * 2 * Math.PI),
    hip = 29 + 1.6 * Math.cos((phase - 0.125) * 4 * Math.PI);
  $("#dash").setAttribute(
    "transform",
    dir === 1 ? "translate(0 0)" : "translate(56 0) scale(-1 1)"
  );
  const d = (el, f) => el.setAttribute("d", f);
  function leg(el, z) {
    const [x, y, a, b] = feet(z);
    d(
      el,
      "M25 " +
        hip +
        " q" +
        x * 0.42 +
        " " +
        y * 0.44 +
        " " +
        x +
        " " +
        y +
        " L" +
        (25 + a) +
        " " +
        (hip + b)
    );
  }
  function arm(el, z) {
    d(el, "M28 " + (hip - 9) + " l" + (z * 7 - 1) + " 5 l" + (6 + z * 2) + " " + -z * 6);
  }
  leg(leg1, phase + 0.5);
  leg(leg2, phase);
  arm(arm1, s);
  arm(arm2, -s);
  d(torso, "M25 " + hip + " q2 -4 5 -11");
  stillHead.setAttribute("transform", "translate(32 " + (hip - 18) + ")");
}
function pin(move = false, where) {
  const active = where ? $('#nav a[href="#' + where + '"]') : $("[aria-current]", nav);
  if (!active || !nav.clientWidth) return;
  const a = active.getBoundingClientRect(),
    b = nav.getBoundingClientRect(),
    end = Math.round(a.x + a.width / 2 - b.x);
  const pose = poses[active.hash.slice(1)] || "writer",
    startX = currentX === null ? end : currentX;
  const dist = Math.abs(end - startX),
    dir = Math.sign(end - startX);
  cancelAnimationFrame(stepId);
  if (!move || dist < 4 || reduced.matches) {
    showGuy(pose);
    located(end);
    return;
  }
  const ms = clamp(dist * 0.71 + 145, 155, 302),
    ts = performance.now();
  showGuy("dash");
  run(0.06, dir);
  function step(now) {
    const u = clamp((now - ts) / ms),
      s = u + Math.sin((u - 0.5) * Math.PI) * 0.075 * (1 - (u * 2 - 1) ** 2);
    located(startX + (end - startX) * s);
    run((dist * s) / 60, dir);
    if (u < 1) stepId = requestAnimationFrame(step);
    else {
      showGuy(pose);
      located(end);
      animate(
        $("svg", statue),
        [{ transform: "translateY(1.8px) scale(1.03,.96)" }, { transform: "none" }],
        95
      );
      if (pose === "wave")
        animate(
          $("#hand"),
          [
            { transform: "rotate(0)" },
            { transform: "rotate(-28deg)" },
            { transform: "rotate(6deg)" },
            { transform: "rotate(0)" },
          ],
          264
        );
    }
  }
  stepId = requestAnimationFrame(step);
}
