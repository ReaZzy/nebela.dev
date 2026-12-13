const deskHome = $("#draft"),
  space = sheet,
  edition = $("#edition"),
  writingIndex = $("#all-writing"),
  articleAPI = window.nebelaArticle;
const hero = $(".leaf", deskHome),
  reader = $("#scroll"),
  skip = $(".skip-main", deskHome);
const backdrop = $(".vista", deskHome),
  pause = $("#halt"),
  cover = $(".cover", reader);
const stage = document.createElement("div");
stage.className = "artboard";
stage.append(backdrop);
reader.append(stage, pause);
// Each format has its own layout. Move the live controls and the already
// painted scene together. No duplicate headings, links or canvas bitmaps.
function pageLayout(page) {
  if (!cover || page === "essay" || page === "all-writing") return;
  if (page === "writing") {
    if (hero.parentNode !== cover) {
      cover.append(hero);
      reader.append(stage, pause);
    }
    return;
  }
  let slot = $("." + page + "-layout", reader);
  if (!slot) {
    slot = document.createElement("div");
    slot.className = "cover " + page + "-layout";
    reader.append(slot);
  }
  slot.append(hero, stage, pause);
}
const homeTitle = $(".lead h1", hero),
  homeLink = $(".headline", homeTitle);
const initialFrame = new URLSearchParams(location.search).get("scene");
const firstPlace = Math.max(
  0,
  places.findIndex((place) => place.id === initialFrame)
);
let returnTo = "writing",
  homeTarget = null,
  entryTarget = null,
  indexScroll = 0,
  readContext = () => ({ index: firstPlace });
// Publishable links identify the page even when opened by a crawler. The
// standalone file keeps its existing hash routes and works without hosting.
const entryPage = document.documentElement.dataset.entry || "writing";
const hosted = !!document.currentScript?.src && /^https?:$/.test(location.protocol);
function addressOf(view, sub = "") {
  if (!hosted)
    return view === entryPage && !sub ? location.pathname + location.search : "#" + (sub || view);
  const target = new URL(pageInfo[view].path, assetRoot);
  target.search = location.search;
  target.hash = sub;
  return target.href;
}
function routeLink(link, view) {
  link.href = hosted ? addressOf(view) : "#" + view;
  if (hosted) link.dataset.route = view;
}
if (hosted) {
  // Resolve these once against the original document before pushState can
  // change the base directory for downloads and machine-readable links.
  for (const link of $$("a[download][href],link[rel=alternate]")) {
    link.setAttribute("href", link.href);
  }
  for (const link of $$("a[data-route]")) routeLink(link, link.dataset.route);
  homeLink.href = addressOf("essay");
  routeLink($("#profileLink"), "about");
}
// Direct visits already include these tags. Keep them in sync for share
// sheets and other readers of the live document after an in-place turn.
function updatePageHead(view) {
  const { url, type, shared } = pageInfo[view];
  const canonical = $('link[rel="canonical"]');
  if (canonical?.href === url) return;
  document.title = shared.title;
  if (!canonical) return;
  canonical.href = url;
  $('meta[name="description"]').content = shared.description;
  $('meta[property="og:url"]').content = url;
  $('meta[property="og:type"]').content = type;
  for (const [field, content] of Object.entries(shared)) {
    $('meta[property="og:' + field + '"]').content = content;
    $('meta[name="twitter:' + field + '"]').content = content;
  }
}
// Read both ends of a transition once. The browser keeps real text, links,
// selection and focus in the destination throughout the movement.
const bookPages = {
  writing: ["#writingTitle", "#writing time"],
  "all-writing": ["#all-writing h2", "#all-writing .when time"],
  essay: ["#essay-heading", "#edition .meta time"],
};
// A matching line count alone misses different breaks. Measure the printed
// width of each line in em, omitting the archive's decorative arrow.
function lineWidths(heading, size) {
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const widths = [];
  let top = -Infinity;
  for (let node; (node = walker.nextNode());) {
    if (!node.data.trim() || node.parentElement.closest("svg")) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (rect.top - top > size * 0.5) {
        top = rect.top;
        widths.push(0);
      }
      widths[widths.length - 1] += rect.width / size;
    }
  }
  return widths;
}
function measurePage(page) {
  const anchors = bookPages[page] || [];
  const labels =
    page === "essay"
      ? "#edition .by"
      : page === "all-writing"
        ? "#all-writing .by"
        : "#draft .mast .sign";
  const name = $$(labels).find((el) => el.offsetWidth);
  return [name, ...anchors.map((selector) => $(selector))].map((el, i) => {
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const font = getComputedStyle(el);
    const size = parseFloat(font.fontSize);
    return rect.width && rect.bottom > 0 && rect.top < innerHeight
      ? { rect, el, size, lines: i === 1 ? lineWidths(el, size) : null }
      : null;
  });
}
const pageMoves = new Set();
function stopPageMoves() {
  for (const motion of pageMoves) motion.cancel();
  pageMoves.clear();
}
reduced.addEventListener("change", stopPageMoves);
function pageMotion(el, frames, duration, delay = 0) {
  if (reduced.matches || readContext().still || !el.animate) return;
  const motion = el.animate(frames, {
    id: "page-turn",
    duration,
    delay,
    fill: "backwards",
    easing: "cubic-bezier(.15,.83,.3,1)",
  });
  pageMoves.add(motion);
  const release = () => pageMoves.delete(motion);
  motion.finished.then(release, release);
  return motion;
}
function bringIn(el, dy = 6, wait = 0, opacity = 0.14) {
  if (!el) return;
  pageMotion(
    el,
    [
      { opacity, translate: "0 " + dy + "px" },
      { opacity: 1, translate: "0 0" },
    ],
    181,
    wait
  );
}
function settle(from, destination, origin) {
  if (!from) return;
  const to = measurePage(destination);
  const lines = from[1]?.lines;
  const rewrap =
    lines &&
    (lines.length !== to[1]?.lines.length ||
      lines.some((width, n) => Math.abs(width - to[1].lines[n]) > 0.55));
  let clearance = 0;
  for (const [i, next] of to.entries()) {
    if (!next) continue;
    const prev = from[i];
    const { el, rect: b } = next;
    if (!prev) {
      bringIn(el, 4, 0, 0.52);
      continue;
    }
    const a = prev.rect;
    const x = a.left - b.left,
      y = a.top - b.top;
    // Keep an identical title or byline on its baseline. If the lines
    // wrap differently, use a short local movement instead of tumbling text.
    const reflow = i === 0 ? origin === "writing" || destination === "writing" : rewrap;
    if (reflow || Math.abs(x) > innerWidth * 0.28 || Math.abs(y) > innerHeight * 0.42) {
      // Keep the new heading readable on the first frame even if it wraps.
      bringIn(el, Math.sign(y || 1) * (i === 1 ? 7 : 4), 0, i === 1 ? 0.74 : 0.55);
      continue;
    }
    const scale = i === 0 ? a.height / b.height : prev.size / next.size;
    if (i === 1) clearance = Math.max(0, y + b.height * (scale - 1));
    if (Math.abs(x) + Math.abs(y) < 1 && Math.abs(1 - scale) < 0.01) continue;
    pageMotion(
      el,
      [
        { transformOrigin: "0 0", transform: `translate(${x}px,${y}px) scale(${scale})` },
        { transformOrigin: "0 0", transform: "none" },
      ],
      224
    );
  }
  const [following, parts] = {
    essay: [".prose > :nth-child(-n+7)", ".front .meta span, .outline, .downloads, .cut"],
    "all-writing": [".summary p, .formats", "h1, .when span, .folio-mast nav"],
    writing: ["#writing .n5-excerpt, .n5-links", ".n5-meta > span, .n5-roll"],
    about: ["#bio, #experience", "#contacts"],
    photos: [".photoBar, #photoIndex", ".photoLinks, #photoCaption, #photoEnd"],
  }[destination];
  const scope =
    destination === "essay" ? edition : destination === "all-writing" ? writingIndex : hero;
  // Share the title's timing and lower edge so the first lines never slide
  // under the moving type. Keep long, offscreen passages out of these layers.
  for (const el of $$(following, scope)) {
    if (el.getBoundingClientRect().top > innerHeight) continue;
    if (clearance < 7) bringIn(el, 7, 0, 0.25);
    else
      pageMotion(
        el,
        [
          { opacity: 0.14, translate: "0 " + clearance + "px" },
          { opacity: 1, translate: "0 0" },
        ],
        224
      );
  }
  for (const el of $$(parts, scope)) bringIn(el, 4, 24);
  if (destination === "writing" || destination === "about") {
    if (origin !== "writing" && origin !== "about") bringIn(stage, 0);
  }
}
// Interpolate the optical centre using one scale for both axes. The small
// rail crop and the full negative can differ slightly in aspect ratio.
function carryPrint(opening, source, thumb) {
  const end = (opening ? frame : thumb)?.getBoundingClientRect();
  if (!source?.width || !end?.width || !end.height) return;
  const large = opening ? end : source,
    small = opening ? source : end;
  const dx = small.left + small.width / 2 - large.left - large.width / 2;
  const dy = small.top + small.height / 2 - large.top - large.height / 2;
  const scale = Math.max(small.width / large.width, small.height / large.height);
  const tilt = thumb?.hasAttribute("data-original") ? 0 : -7;
  const docked = { transform: `translate(${dx}px,${dy}px) scale(${scale}) rotate(${tilt}deg)` };
  const full = { transform: "none" };
  if (opening) return pageMotion(frame, [docked, full], 252);
  const photo = document.createElement("img");
  photo.src = current.currentSrc || thumb.currentSrc;
  photo.alt = "";
  photo.setAttribute("aria-hidden", "true");
  Object.assign(photo.style, {
    position: "fixed",
    pointerEvents: "none",
    zIndex: 12,
    objectFit: "cover",
    left: large.left + "px",
    top: large.top + "px",
    width: large.width + "px",
    height: large.height + "px",
  });
  document.body.append(photo);
  const move = pageMotion(photo, [full, { ...docked, opacity: 0.65 }], 224);
  if (!move) return photo.remove();
  const discard = () => photo.remove();
  move.finished.then(discard, discard);
}
function go(address, write = true, start = false, invoker = document.activeElement) {
  if (address === "work") address = "about";
  if (address === "archive-title") address = "all-writing";
  let [destination, sub] = address.split("/");
  // Native chapter and footnote fragments also work when opened directly.
  const target = document.getElementById(destination);
  if (target && edition.contains(target)) {
    sub = destination;
    destination = "essay";
  }
  if (!["essay", "about", "photos", "all-writing"].includes(destination)) destination = "writing";
  const here = sheet.dataset.page,
    reading = destination === "essay",
    oldReading = here === "essay",
    listing = destination === "all-writing",
    wasListing = here === "all-writing";
  // Let the browser resolve real fragments and restore the previous scroll
  // position when returning from a chapter or footnote in this same article.
  if (!start && here === destination) return;
  const context = readContext();
  const photo = destination === "photos",
    wasBrowsing = here === "photos";
  if (here === "writing" && !start) homeTarget = invoker;
  if (wasListing && reading) {
    entryTarget = invoker;
    indexScroll = window.scrollY;
  }
  const moving = !start && !sub && !reduced.matches && !context.still;
  const scrollY = oldReading
    ? articleAPI.scrollTop()
    : wasListing
      ? window.scrollY
      : reader.scrollTop;
  const from = moving ? (scrollY < 2 ? measurePage(here) : []) : null;
  const sharedPrint =
    moving && ((photo && here === "writing") || (wasBrowsing && destination === "writing"));
  const thumb =
    sharedPrint && $('[data-current-photo], #writing img[data-photo="0"], .printPhoto img', hero);
  const source = sharedPrint && (photo ? thumb : current)?.getBoundingClientRect();
  stopPageMoves();
  if (reading && !oldReading) {
    const origin = (!write && history.state?.origin) || here;
    returnTo = ["about", "all-writing"].includes(origin) ? origin : "writing";
  }
  if (write)
    try {
      history.pushState({ page: destination, origin: returnTo }, "", addressOf(destination, sub));
    } catch {}
  if (oldReading && !reading) articleAPI.exit();
  if (!reading) window.scrollTo(0, 0);
  // Finish all reads of the outgoing page before populating the new one.
  // History can restore a different album. A fresh click opens the current place.
  if (photo && (write || !current.hasAttribute("src"))) {
    const ridge = rolls.length - 1;
    const pick = context.index;
    if (roll !== ridge || !current.hasAttribute("src")) series(ridge, pick);
    else if (index !== pick) film(pick);
  }
  space.hidden = reading || listing;
  writingIndex.hidden = $("main", writingIndex).hidden = !listing;
  if (listing)
    writingIndex.toggleAttribute("data-from-cover", !!moving && here === "writing" && scrollY < 2);
  pageLayout(destination);
  profile.show(destination === "about");
  deskHome.classList.toggle("browsing", photo);
  const take = $("#take");
  routeLink(take, photo ? "writing" : "photos");
  take.textContent = photo ? "writing" : "photos";
  if (photo || wasBrowsing) {
    const sign = $(".sign", hero);
    sign.title = photo || destination === "about" ? "Back to writing" : "Next character";
    sign.setAttribute("aria-label", "Maksym Nebela · " + sign.title);
  }
  sheet.dataset.page = destination;
  for (const el of $$(".view, #writing, #about", hero)) el.hidden = el.id !== destination;
  skip.href = "#" + destination + "Title";
  if (photo) {
    reader.scrollTop = 0;
    centerFrame();
  }
  if (reading) articleAPI.enter({ ...context, hash: sub, focus: !start });
  if (destination === "writing" && wasBrowsing) context.refreshPrints?.();
  if (!start && !reading) {
    if (destination === "about") $("#aboutTitle").focus({ preventScroll: true });
    else if (destination === "writing") {
      // The selected thumbnail may have changed inside Photos. Keep roving
      // keyboard focus on the same row that now has the tab stop.
      const focusTarget = homeTarget?.matches?.(".n5-row")
        ? $(".n5-row[aria-pressed=true]", hero)
        : homeTarget;
      (focusTarget?.isConnected &&
      focusTarget !== document.body &&
      focusTarget.getClientRects().length
        ? focusTarget
        : homeLink
      ).focus({ preventScroll: true });
    } else if (photo) $("#take").focus({ preventScroll: true });
    else if (listing) {
      const returning =
        oldReading && returnTo === "all-writing" && writingIndex.contains(entryTarget);
      const focus = returning ? entryTarget : $("#archive-title");
      const scroll = returning ? indexScroll : 0;
      const restore = () => {
        if (writingIndex.hidden) return;
        window.scrollTo(0, scroll);
        focus.focus({ preventScroll: true });
        if (returning) focus.scrollIntoView({ block: "nearest" });
      };
      // Browsers finish native fragment restoration after popstate.
      if (write) restore();
      else requestAnimationFrame(restore);
    }
  }
  settle(from, destination, here);
  if (sharedPrint) {
    const target = photo ? thumb : $("[data-current-photo], .printPhoto img", hero);
    if (target && (target.dataset.original || target.dataset.photo) === current.dataset.photo)
      carryPrint(photo, source, target);
    else if (photo) bringIn(frame);
  } else if (photo && moving) bringIn(frame);
  updatePageHead(destination);
}
installGallery();
const profile = installProfile();
skip.addEventListener("click", (event) => {
  event.preventDefault();
  const heading = deskHome.matches(".closeup:not(.profile, .browsing)")
    ? $("#sceneName")
    : document.getElementById(skip.hash.slice(1));
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: "nearest" });
});
// Preserve native links to the standalone documents for new tabs and no-script readers.
document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-route]");
  if (
    !link ||
    event.defaultPrevented ||
    event.button ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  go(link.dataset.route, true, false, link);
});
$(".skip-read", writingIndex).addEventListener("click", (event) => {
  event.preventDefault();
  $("#archive-title").focus();
});
homeLink.addEventListener("click", (event) => {
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  go("essay", true, false, homeLink);
});
edition.addEventListener("click", (e) => {
  if (e.target.closest(".by") && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
    e.preventDefault();
    go("writing");
  }
});
window.addEventListener("keydown", (e) => {
  if (
    e.defaultPrevented ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.shiftKey ||
    e.isComposing ||
    e.target.matches?.("input,textarea,select")
  )
    return;
  const view = sheet.dataset.page;
  if (e.key === "Escape" && view !== "writing") {
    e.preventDefault();
    go(view === "essay" ? returnTo : "writing");
    return;
  }
  if (view === "photos" && (e.key.startsWith("Arrow") || gallery.contains(e.target))) {
    const n = { ArrowLeft: -1, ArrowRight: 1, j: 1, k: -1, h: -1, l: 1 }[e.key];
    if (n) {
      e.preventDefault();
      film(index + n);
    }
  }
});
const currentPage = () => location.hash.slice(1) || history.state?.page || entryPage;
window.addEventListener("popstate", () => go(currentPage(), false));
go(currentPage(), false, true);
// A hash can be resolved a second time after the last embedded image loads.
// Section routes start at the mast. Leave real article fragments to the browser.
if (["#about", "#photos", "#writing"].includes(location.hash)) {
  window.addEventListener(
    "load",
    () =>
      requestAnimationFrame(() => {
        reader.scrollTop = 0;
      }),
    { once: true }
  );
}
