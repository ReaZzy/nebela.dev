const frame = $("#photoFrame"),
  current = $("#galleryPhoto"),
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

function film(n) {
  const collection = rolls[roll],
    total = collection.pics.length;
  index = (n + total) % total;
  const item = collection.pics[index];
  if (sheet.dataset.page === "photos" && roll === rolls.length - 1) {
    const scene = readContext();
    // Keep the home stack ready without animating the landscape behind Photos.
    if (scene.index !== index) scene.choosePlace?.(index, false);
  }
  if (item.crop) current.style.setProperty("--crop", item.crop);
  else current.style.removeProperty("--crop");
  current.alt = item.alt;
  current.src = linkFor(item.src);
  $("#frameNumber").textContent = pad(index + 1) + " / " + pad(total);
  $("#spoken").textContent = item.alt + ", photograph " + (index + 1) + " of " + total;
  const caption = $("#photoCaption");
  caption.hidden = !item.description;
  caption.textContent = item.description || "";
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
  if (post) ref.href = "https://www.instagram.com/p/" + post.id + "/?img_index=" + post.position;
  else ref.removeAttribute("href");
  const albums = gallery.dataset.layout === "albums";
  const active = strip.children[albums ? roll : index];
  for (const button of strip.children) button.setAttribute("aria-pressed", button === active);
  if (active) {
    strip.scrollLeft = active.offsetLeft + (active.offsetWidth - strip.clientWidth) / 2;
    strip.scrollTop = active.offsetTop + (active.offsetHeight - strip.clientHeight) / 2;
  }
}
function series(id, n = 0) {
  roll = id;
  select.value = String(id);
  const coll = rolls[id];
  $("#albumName").textContent = coll.title;
  const layout = gallery.dataset.layout,
    albums = layout === "albums";
  strip.setAttribute("aria-label", albums ? "Photo series" : "Photographs in this series");
  strip.replaceChildren();
  (albums ? rolls : coll.pics).forEach((item, k) => {
    const button = document.createElement("button");
    const number = document.createElement("span");
    number.textContent = pad(albums ? item.pics.length : k + 1);
    if (albums || item.name) button.append(number);
    if (layout === "prints") button.append(photoThumbnail(item));
    button.append(albums ? item.title : item.name || "Frame " + pad(k + 1));
    button.onclick = () => {
      if (!albums) return film(k);
      series(k);
      strip.children[k].focus({ preventScroll: true });
    };
    strip.append(button);
  });
  updatePhotoFooter();
  film(n);
}
function showPhoto(which, pic) {
  series(which, pic);
  go("photos");
}
function installGallery() {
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
    const d = e.clientX > r.left + r.width * 0.5 ? 1 : -1;
    film(index + d);
  });
  coast.addEventListener("click", () => showPhoto(rolls.length - 1, 0));
}
