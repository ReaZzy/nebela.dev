const frame = $("#photoFrame"),
  current = new Image(),
  select = $("#albumPicker"),
  strip = $("#photoIndex"),
  gallery = $("#photos"),
  ref = $("#postLink"),
  save = $("#savePhoto");
const pad = (n) => String(n).padStart(2, "0");
let roll = 0,
  index = 0;
const archive = $("#rolls").content;
const photoSource = (src) =>
  document.getElementById("p" + src) || archive.getElementById("p" + src);
function linkFor(src, thumbnail = false) {
  const img = photoSource(src);
  const path = (thumbnail && img.dataset.thumb) || img.dataset.full;
  return path ? new URL(path, assetRoot).href : img.getAttribute("src");
}

// Keep a single inert print in front until the next source decodes. Rapid
// stepping always goes to the last selection, even across a change of series.
function photoRatio(item) {
  if (item.crop) return item.crop;
  if (item.name) return item.src === "glacier" ? 1616 / 1080 : 2000 / 1333;
  return Number(photoSource(item.src).dataset.ratio);
}
let printRevision = 0;
let outgoing = null;
function turnPhoto(src, direction, item) {
  const request = ++printRevision;
  const previous = !gallery.hidden && current.getBoundingClientRect();
  const switching =
    previous &&
    previous.width > 0 &&
    current.complete &&
    current.naturalWidth &&
    !gallery.hidden &&
    !reduced.matches &&
    !readContext().still;
  if (switching && !outgoing && current.getAttribute("src") !== src) {
    outgoing = current.cloneNode();
    outgoing.removeAttribute("id");
    outgoing.className = "leaving-print";
    outgoing.alt = "";
    outgoing.setAttribute("aria-hidden", "true");
    outgoing.style.width = previous.width + "px";
    outgoing.style.height = previous.height + "px";
    frame.append(outgoing);
  }
  if (!gallery.hidden || outgoing) {
    for (const element of [frame, current, outgoing])
      element?.getAnimations().forEach((a) => a.cancel());
  }
  if (outgoing) current.style.visibility = "hidden";
  current.alt = item.alt;
  current.dataset.photo = item.src;
  // Reserve the selected photograph's proportions before it arrives. The
  // thumbnail in the stack can fill the frame until the original is ready.
  const source = photoSource(item.src);
  const ratio = photoRatio(item);
  if (ratio) current.style.setProperty("--crop", ratio);
  else current.style.removeProperty("--crop");
  // A phone can reuse the same pixels as the landscape. Keep src and
  // the Download link pointed at the original even on high-DPI screens.
  if (item.name && source.dataset.full) {
    const stem = src.slice(0, -4);
    current.sizes = "(max-width: 540px) 100vw, 2000px";
    current.srcset =
      stem +
      "-small.webp 912w, " +
      stem +
      ".webp 1440w, " +
      src +
      (item.src === "glacier" ? " 1616w" : " 2000w");
  } else {
    current.removeAttribute("srcset");
    current.removeAttribute("sizes");
  }
  current.src = src;
  frame.style.background = "";
  if (!outgoing) {
    const preview = item.name && $("[data-current-photo], .printPhoto img", hero);
    if (
      !current.complete &&
      source.dataset.thumb &&
      (preview?.dataset.original || preview?.dataset.photo) === item.src &&
      preview.naturalWidth
    ) {
      frame.style.background = 'center / cover no-repeat url("' + linkFor(item.src, true) + '")';
      const clear = () => {
        if (request === printRevision) frame.style.background = "";
      };
      decodeLayer(current).then(() => {
        if (request !== printRevision) return;
        const develop = animate(current, [{ opacity: 0 }, { opacity: 1 }], 126);
        if (develop) develop.finished.then(clear, clear);
        else clear();
      }, clear);
    }
    return;
  }
  const reveal = () => {
    if (request !== printRevision) return;
    current.style.visibility = "";
    const old = outgoing;
    const finish = () => {
      if (request !== printRevision) return;
      old.remove();
      outgoing = null;
    };
    if (gallery.hidden || reduced.matches || readContext().still) return finish();
    const dx = Math.sign(direction) * 9;
    animate(
      current,
      [
        { opacity: 0.18, translate: dx + "px 0" },
        { opacity: 1, translate: "0 0" },
      ],
      166
    );
    const motion = animate(
      old,
      [
        { opacity: 1, translate: "0 0" },
        { opacity: 0, translate: -dx + "px 0" },
      ],
      132
    );
    if (motion) motion.finished.then(finish, finish);
    else finish();
  };
  current.decode().then(reveal, reveal);
}
function film(n) {
  const collection = rolls[roll],
    total = collection.pics.length;
  const direction = Math.sign(n - index) || 1;
  index = (n + total) % total;
  const item = collection.pics[index];
  if (sheet.dataset.page === "photos" && roll === rolls.length - 1) {
    const scene = readContext();
    // Keep the home stack ready without animating the landscape behind Photos.
    if (scene.index !== index) scene.choosePlace?.(index, false);
  }
  const visible = !gallery.hidden && !readContext().still;
  turnPhoto(linkFor(item.src), direction, item);
  const numeral = $("#frameCurrent");
  const changed = numeral.textContent !== pad(index + 1);
  numeral.textContent = pad(index + 1);
  $("#frameTotal").textContent = pad(total);
  if (visible && changed) {
    numeral.getAnimations().forEach((a) => a.cancel());
    animate(numeral, [{ opacity: 0.7 }, { opacity: 1 }], 110);
  }
  $("#spoken").textContent = item.alt + ", photograph " + (index + 1) + " of " + total;
  const caption = $("#photoCaption");
  caption.hidden = !item.description;
  caption.textContent = item.description || "";
  if (visible && !caption.hidden) {
    caption.getAnimations().forEach((a) => a.cancel());
    animate(
      caption,
      [
        { opacity: 0.55, translate: "0 " + direction * 3 + "px" },
        { opacity: 1, translate: "0 0" },
      ],
      125
    );
  }
  save.href = current.src;
  const ext =
    current.src.startsWith("data:image/webp") || current.src.endsWith(".webp") ? "webp" : "jpg";
  save.download =
    "nebela-" +
    collection.title.toLowerCase().replaceAll(" ", "-") +
    "-" +
    pad(index + 1) +
    "." +
    ext;
  const post = item.post || (collection.id && { id: collection.id, position: index + 1 });
  ref.hidden = !post;
  if (post) {
    ref.href = "https://www.instagram.com/p/" + post.id + "/?img_index=" + post.position;
    ref.target = "_blank";
    ref.rel = "noopener noreferrer";
  } else {
    for (const attr of ["href", "target", "rel"]) ref.removeAttribute(attr);
  }
  const albums = gallery.dataset.layout === "albums";
  const active = strip.children[albums ? roll : index];
  for (const button of strip.children) {
    const pressed = String(button === active);
    if (button.getAttribute("aria-pressed") !== pressed)
      button.setAttribute("aria-pressed", pressed);
  }
  if (!gallery.hidden) centerFrame(visible);
}
function centerFrame(smooth = false) {
  const active = strip.querySelector('[aria-pressed="true"]');
  if (
    !active ||
    (strip.scrollHeight <= strip.clientHeight && strip.scrollWidth <= strip.clientWidth)
  )
    return;
  strip.scrollTo({
    left: active.offsetLeft + (active.offsetWidth - strip.clientWidth) / 2,
    top: active.offsetTop + (active.offsetHeight - strip.clientHeight) / 2,
    behavior: smooth && !reduced.matches ? "smooth" : "instant",
  });
}
function series(id, n = 0) {
  roll = id;
  select.value = String(id);
  const coll = rolls[id];
  // Size the easel once per series. Portraits and landscapes keep their own
  // proportions, with no change in the position of the controls below.
  const ratios = coll.pics.map(photoRatio);
  const framed = ratios.every(Boolean);
  gallery.toggleAttribute("data-sized", framed);
  if (framed) {
    const wide = Math.max(...ratios),
      tall = Math.min(...ratios);
    gallery.style.setProperty("--wide", wide);
    gallery.style.setProperty("--tall", tall);
    gallery.toggleAttribute("data-mixed", wide - tall > 0.15);
  } else {
    gallery.style.removeProperty("--wide");
    gallery.style.removeProperty("--tall");
    gallery.removeAttribute("data-mixed");
  }
  const heading = $("#albumName");
  heading.textContent = coll.title;
  if (!gallery.hidden) {
    heading.getAnimations().forEach((a) => a.cancel());
    animate(
      heading,
      [
        { opacity: 0.3, translate: "0 4px" },
        { opacity: 1, translate: "0 0" },
      ],
      154
    );
  }
  const layout = gallery.dataset.layout,
    albums = layout === "albums";
  strip.setAttribute("aria-label", albums ? "Photo series" : "Photographs in this series");
  strip.replaceChildren();
  (albums ? rolls : coll.pics).forEach((item, k) => {
    const button = document.createElement("button");
    const number = document.createElement("span");
    const digits = document.createElement("i");
    digits.textContent = pad(albums ? item.pics.length : k + 1);
    number.append(digits);
    number.setAttribute("aria-hidden", "true");
    if (albums || item.name) button.append(number);
    if (!albums && !item.name)
      button.setAttribute("aria-label", "Frame " + pad(k + 1) + ", " + item.alt);
    if (layout === "prints") button.append(photoThumbnail(item));
    button.append(albums ? item.title : item.name || "Frame " + pad(k + 1));
    button.onclick = () => {
      if (!albums) return film(k);
      series(k);
      strip.children[k].focus({ preventScroll: true });
    };
    strip.append(button);
  });
  if (!gallery.hidden) {
    strip.getAnimations().forEach((a) => a.cancel());
    animate(
      strip,
      [
        { opacity: 0.35, translate: "0 -4px" },
        { opacity: 1, translate: "0 0" },
      ],
      148
    );
  }
  updatePhotoFooter();
  film(n);
}
function installGallery() {
  current.id = "galleryPhoto";
  current.alt = "";
  current.draggable = false;
  current.decoding = "async";
  current.fetchPriority = "high";
  frame.append(current);
  // These homepage JPEGs also appear in a carousel, sometimes in a different crop.
  const published = {
    cottage: "04_10",
    steam: "01_01",
    water: "00_09",
    cliff: "04_05",
    sunlight: "04_00",
    evening: "05_00",
  };
  const posts = new Map();
  for (const collection of rolls)
    collection.pics.forEach(({ src }, i) => posts.set(src, { id: collection.id, position: i + 1 }));
  rolls.push({
    title: "On the ridge",
    id: null,
    pics: places.map((p) => ({
      src: p.id,
      name: p.name,
      alt: p.alt,
      description: p.description,
      post: posts.get(published[p.id]),
    })),
  });
  rolls.forEach((r, k) => select.add(new Option(r.title, String(k))));
  select.onchange = () => series(+select.value);
  $("#previousFrame").onclick = () => film(index - 1);
  $("#nextFrame").onclick = () => film(index + 1);
  const options = $$("#studies button");
  if (options.length) {
    const setLayout = (button) => {
      gallery.dataset.layout = button.dataset.layout;
      options.forEach((b) => b.setAttribute("aria-pressed", b === button));
      if (current.hasAttribute("src")) series(roll, index);
    };
    const initial = new URLSearchParams(location.search).get("layout");
    setLayout(options.find((b) => b.dataset.layout === initial) || options[0]);
    options.forEach((button) => (button.onclick = () => setLayout(button)));
  }
  let from = null,
    swiped = false;
  frame.addEventListener(
    "touchmove",
    (e) => {
      if (!from || e.touches.length !== 1 || !e.cancelable) return;
      const touch = e.touches[0],
        x = Math.abs(touch.clientX - from[0]),
        y = Math.abs(touch.clientY - from[1]);
      if (x > Math.max(6, y * 1.12)) e.preventDefault();
    },
    { passive: false }
  );
  frame.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    swiped = false;
    from = [e.clientX, e.clientY];
    frame.setPointerCapture?.(e.pointerId);
  });
  frame.addEventListener("pointerup", (e) => {
    if (!from || !e.isPrimary) return;
    const dx = e.clientX - from[0],
      dy = Math.abs(e.clientY - from[1]);
    from = null;
    if (Math.abs(dx) > Math.max(28, dy * 1.12)) {
      swiped = true;
      const d = dx < 0 ? 1 : -1;
      film(index + d);
    }
  });
  frame.addEventListener("pointercancel", () => {
    from = null;
  });
  frame.addEventListener("click", (e) => {
    if (swiped) return;
    const r = frame.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      return;
    film(index + (e.clientX > r.left + r.width * 0.5 ? 1 : -1));
  });
}
