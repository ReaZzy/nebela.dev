const frame = $("#still"),
  current = $("#photo"),
  select = $("#choose"),
  strip = $("#thumbnails"),
  ref = $("#origin");
const pad = (n) => String(n).padStart(2, "0");
let roll = 0,
  index = 10;
const linkFor = (src) => $("#p" + src).getAttribute("src");
function film(n, dir = 0) {
  const series = rolls[roll],
    total = series.pics.length;
  index = (n + total) % total;
  const item = series.pics[index];
  current.alt = item.alt;
  current.src = linkFor(item.src);
  printPhoto();
  $("#counter").textContent = pad(index + 1) + " / " + pad(total);
  ref.setAttribute("aria-label", $("#counter").textContent + ", open on Instagram");
  $("#spoken").textContent = item.alt + ", photograph " + (index + 1) + " of " + total;
  ref.querySelector("svg").hidden = !series.id;
  ref.querySelector("svg").style.display = series.id ? "" : "none";
  if (!series.id) {
    ref.removeAttribute("href");
    ref.setAttribute("aria-label", item.alt);
  } else ref.href = "https://www.instagram.com/p/" + series.id + "/?img_index=" + (index + 1);
  $$("button", strip).forEach((el, k) => el.setAttribute("aria-pressed", String(k === index)));
  current.getAnimations().forEach((a) => a.cancel());
  if (dir)
    animate(
      current,
      [
        { transform: "translateX(" + dir * 10 + "px)", opacity: 0.5 },
        { transform: "none", opacity: 1 },
      ],
      160
    );
}
function series(id, n = 0) {
  roll = id;
  select.value = String(id);
  const coll = rolls[id];
  $("#rollname").textContent = coll.title;
  strip.replaceChildren();
  coll.pics.forEach((v, k) => {
    const button = document.createElement("button"),
      im = new Image();
    im.alt = "";
    im.src = linkFor(v.src);
    im.draggable = false;
    button.append(im);
    button.setAttribute("aria-label", k + 1 + ". " + v.alt);
    button.onclick = () => film(k, Math.sign(k - index));
    strip.append(button);
  });
  film(n);
}
function showPhoto(which, pic) {
  select.value = String(which);
  series(which, pic);
  go("photos");
}
function installGallery() {
  rolls.push({
    title: "Photo archive",
    id: null,
    pics: [
      { src: "ireland", alt: "A house in long grass" },
      { src: "sheep", alt: "A sheep in the Irish hills" },
      { src: "valley", alt: "Peaks in Switzerland" },
      { src: "cars", alt: "Red gondolas over a valley" },
      { src: "rotorua", alt: "Steam over the crater" },
      { src: "birds", alt: "Birds on a grey lake" },
      { src: "2992", alt: "A peak between two walls of ice" },
      { src: "3005", alt: "Spires of ice in cloud" },
      { src: "2529", alt: "A wooden bench looking over a mountain lake" },
      { src: "2516", alt: "Mountains across the lake" },
    ],
  });
  rolls.forEach((r, k) => select.add(new Option(r.title, String(k))));
  select.onchange = () => series(+select.value);
  $("#prev").onclick = () => film(index - 1, -1);
  $("#next").onclick = () => film(index + 1, 1);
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
    if (e.target.closest("#inkPrint") || !e.isPrimary || e.button !== 0) return;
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
      film(index + d, d);
    }
  });
  frame.addEventListener("pointercancel", () => {
    from = null;
  });
  frame.addEventListener("click", (e) => {
    if (e.target.closest("#inkPrint") || swiped) return;
    const r = frame.getBoundingClientRect();
    const d = e.clientX > r.left + r.width * 0.5 ? 1 : -1;
    film(index + d, d);
  });
  coast.addEventListener("click", () => showPhoto(0, 10));
  $("#self").addEventListener("click", () => showPhoto(3, 5));
}

const printKey = $("#inkPrint"),
  photoOutput = $("#photoprint");
let printRequest = 0,
  lastPrint = null,
  printingPhoto = false;
function printPhoto() {
  const token = ++printRequest;
  if (!current.complete || !current.naturalWidth || !frame.clientWidth) {
    printKey.toggleAttribute("data-good", false);
    frame.removeAttribute("data-proof");
    return;
  }
  const factor = Math.min(
    frame.clientWidth / current.naturalWidth,
    frame.clientHeight / current.naturalHeight
  );
  const w = Math.round(current.naturalWidth * factor),
    h = Math.round(current.naturalHeight * factor);
  if (w < 2 || h < 2) return;
  frame.style.setProperty("--px", Math.max(0, (frame.clientWidth - w) * 0.5) + "px");
  frame.style.setProperty("--py", Math.max(0, (frame.clientHeight - h) * 0.5) + "px");
  printKey.toggleAttribute("data-good", true);
  if (!printingPhoto) {
    frame.removeAttribute("data-proof");
    return;
  }
  const src = rolls[roll].pics[index],
    copy = settings.writing.copy,
    pen = $("#about").hasAttribute("data-ink");
  const signature = [src.src, w, h, night.matches, pen, copy].join("|");
  if (lastPrint === signature) {
    frame.setAttribute("data-proof", "");
    return;
  }
  requestAnimationFrame(() => {
    if (token !== printRequest || !printingPhoto || !current.complete || !current.naturalWidth)
      return;
    const ink = getComputedStyle(sheet).getPropertyValue("--print").trim(),
      rect = [0, 0, current.naturalWidth, current.naturalHeight];
    const exposure = draw(60, 60);
    exposure.drawImage(current, 0, 0, 60, 60);
    const data = exposure.getImageData(0, 0, 60, 60).data,
      levels = [];
    for (let i = 0; i < data.length; i += 4)
      levels.push(data[i] * 0.24 + data[i + 1] * 0.62 + data[i + 2] * 0.14);
    levels.sort((a, b) => a - b);
    const end = levels[99],
      start = Math.max(levels[3500], end + 23);
    const range = [Math.min(255, start + 5), end];
    const size = pen ? clamp(w * 0.022, 9, 14) : clamp(w * 0.011, 4.4, 6.6);
    const image = (pen ? scriptPortrait : typeset)(current, copy, w, h, { rect, range, size, ink });
    image.style.width = w + "px";
    image.style.height = h + "px";
    photoOutput.replaceChildren(image);
    lastPrint = signature;
    frame.setAttribute("data-proof", "");
  });
}
printKey.addEventListener("click", (e) => {
  e.stopPropagation();
  printingPhoto = !printingPhoto;
  printKey.setAttribute("aria-pressed", String(printingPhoto));
  $("span", printKey).textContent = printingPhoto ? "Photo" : "Ink";
  printKey.title = printingPhoto
    ? "Show the photograph"
    : $("#revisit").hidden
      ? "Print with words from the essay"
      : "Print with your marked passage";
  printKey.setAttribute("aria-label", (printingPhoto ? "Photo. " : "Ink. ") + printKey.title);
  printPhoto();
});
current.addEventListener("load", printPhoto);
new ResizeObserver(printPhoto).observe(frame);
night.addEventListener?.("change", printPhoto);
