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
const linkFor = (src) =>
  (document.getElementById("p" + src) || archive.getElementById("p" + src)).getAttribute("src");

// Keep a single inert print in front until the next source decodes. Rapid
// stepping always goes to the last selection, even across a change of series.
let printRevision = 0;
let outgoing = null;
function turnPhoto(src, direction, item) {
  const request = ++printRevision;
  const previous = frame.getBoundingClientRect();
  const switching =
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
  for (const element of [frame, current, outgoing])
    element?.getAnimations().forEach((a) => a.cancel());
  if (outgoing) {
    frame.style.width = outgoing.style.width;
    frame.style.height = outgoing.style.height;
    current.style.visibility = "hidden";
  }
  if (item.crop) current.style.setProperty("--crop", item.crop);
  else current.style.removeProperty("--crop");
  current.alt = item.alt;
  current.src = src;
  if (!outgoing) return;
  const reveal = () => {
    if (request !== printRevision) return;
    frame.style.height = frame.style.width = current.style.visibility = "";
    const old = outgoing;
    const finish = () => {
      if (request !== printRevision) return;
      old.remove();
      outgoing = null;
    };
    if (gallery.hidden || reduced.matches || readContext().still) return finish();
    const next = frame.getBoundingClientRect();
    const dx = Math.sign(direction) * 9;
    if (Math.abs(previous.height - next.height) > 1)
      animate(frame, [{ height: previous.height + "px" }, { height: next.height + "px" }], 178);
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
  $("#frameNumber").textContent = pad(index + 1) + " / " + pad(total);
  $("#spoken").textContent = item.alt + ", photograph " + (index + 1) + " of " + total;
  const caption = $("#photoCaption");
  caption.hidden = !item.description;
  caption.textContent = item.description || "";
  if (visible) {
    for (const element of [$("#frameNumber"), caption]) {
      element.getAnimations().forEach((a) => a.cancel());
      animate(
        element,
        [
          { opacity: 0.4, translate: "0 " + direction * 3 + "px" },
          { opacity: 1, translate: "0 0" },
        ],
        125
      );
    }
  }
  save.href = current.src;
  const ext = current.src.startsWith("data:image/webp") ? "webp" : "jpg";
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
  for (const button of strip.children) button.setAttribute("aria-pressed", button === active);
  if (active) {
    strip.scrollTo({
      left: active.offsetLeft + (active.offsetWidth - strip.clientWidth) / 2,
      top: active.offsetTop + (active.offsetHeight - strip.clientHeight) / 2,
      behavior: visible && !reduced.matches ? "smooth" : "instant",
    });
  }
}
function series(id, n = 0) {
  roll = id;
  select.value = String(id);
  const coll = rolls[id];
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
function showPhoto(which, pic) {
  series(which, pic);
  go("photos");
}
function installGallery() {
  current.id = "galleryPhoto";
  current.alt = "";
  current.draggable = false;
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
