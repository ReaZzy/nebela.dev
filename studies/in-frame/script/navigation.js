const deskHome = $("#draft"),
  space = $("#space"),
  edition = $("#edition"),
  articleAPI = window.nebelaArticle;
const hero = $(".leaf", deskHome),
  reader = $("#scroll"),
  topRow = $(".top"),
  pages = $$(".view");
reader.append($(".vista", deskHome));
const homeTitle = $(".lead h1", hero),
  homeLink = $(".headline", homeTitle);
let returnTo = "writing",
  homeTarget = null,
  readContext = () => ({});
let visit = history.state?.visit || 0,
  nextVisit = visit;
const positions = new Map();
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
function prepareMove(into) {
  const nodes = into
    ? [homeTitle, $(".pull", hero), $(".mast .sign", hero), $(".lead time", hero)]
    : [
        $(".front h1", edition),
        $(".prose p", edition),
        $(".by.large", edition),
        $(".meta time", edition),
      ];
  return nodes.map((el) => ({
    el,
    box: el.getBoundingClientRect(),
    size: parseFloat(getComputedStyle(el).fontSize),
  }));
}
// Follow the same four printed elements when the page shifts up to make room
// for the rest of the text. No ghost copy and no effect on the reading order.
function settle(from, into) {
  if (!from || reduced.matches) return;
  const easing = "cubic-bezier(.15,.83,.3,1)";
  prepareMove(!into).forEach(({ el, box, size }, i) => {
    const a = from[i].box;
    if (!a.width || !box.width) return;
    const x = a.left - box.left,
      y = a.top - box.top,
      scale = i === 2 ? a.width / box.width : from[i].size / size;
    el.animate(
      [
        {
          transformOrigin: "0 0",
          transform: "translate(" + x + "px," + y + "px) scale(" + scale + ")",
        },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration: 224, easing }
    );
  });
  const rest = into
    ? $$(
        ".prose > :nth-child(2),.prose > :nth-child(3),.prose > h2:first-of-type,.outline,.downloads,.cut",
        edition
      )
    : $$(".mast nav,.leaf>footer,.vista", deskHome);
  for (const el of rest)
    el.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 163,
      delay: 74,
      fill: "backwards",
      easing,
    });
}
function go(address, write = true, start = false) {
  if (address === "work") address = "about";
  let [destination, sub] = address.split("/");
  // Native chapter and footnote fragments also work when opened directly.
  const target = document.getElementById(destination);
  if (target && edition.contains(target)) {
    if (!edition.hidden) {
      // The landing page uses manual history restoration.
      target.scrollIntoView();
      return;
    }
    sub = destination;
    destination = "essay";
  }
  if (destination !== "about" && !pages.some((e) => e.id === destination)) destination = "writing";
  const here = sheet.dataset.page,
    reading = destination === "essay",
    oldReading = here === "essay";
  if (!start && here === destination && !reading) return;
  const context = readContext();
  const browsing = destination === "photos";
  if (browsing && here === "writing") homeTarget = document.activeElement;
  const sharedPrint =
    !start &&
    !reduced.matches &&
    !context.still &&
    ((browsing && here === "writing") || (here === "photos" && destination === "writing"));
  const thumb = $(".printPhoto img", hero);
  const source = sharedPrint && (browsing ? thumb : current).getBoundingClientRect();
  const mast = sharedPrint && $$(".mast > *", hero).map((el) => [el, el.getBoundingClientRect()]);
  const y = oldReading ? articleAPI.scrollTop() : 0;
  if (oldReading) positions.set(visit, y);
  const move =
    !start &&
    !sub &&
    !context.still &&
    !reduced.matches &&
    y < 1 &&
    ((here === "writing" && reading) || (oldReading && destination === "writing"));
  const from = move ? prepareMove(reading) : null;
  if (reading && !oldReading) {
    homeTarget = document.activeElement;
    returnTo =
      here === "about" || (!write && history.state?.origin === "about") ? "about" : "writing";
  }
  if ($("#landOptions").matches(":popover-open")) $("#landOptions").hidePopover();
  scene.depart();

  if (destination === "photos" && !current.hasAttribute("src")) series(rolls.length - 1, 0);
  if (write && !inline)
    try {
      history.pushState(
        { page: destination, visit: ++nextVisit, origin: returnTo },
        "",
        destination === "writing" ? location.pathname + location.search : "#" + destination
      );
    } catch {}
  if (!inline) {
    visit = history.state?.visit || 0;
    nextVisit = Math.max(visit, nextVisit);
  }
  if (oldReading && !reading) articleAPI.exit();
  if (!reading) window.scrollTo(0, 0);
  space.hidden = reading;
  profile.show(
    destination === "about",
    !start &&
      !context.still &&
      [here, destination].every((id) => id === "writing" || id === "about")
  );
  deskHome.classList.toggle("browsing", browsing);
  const take = $("#take");
  take.href = browsing ? "#writing" : "#photos";
  take.textContent = browsing ? "writing" : "photos";
  if (browsing || here === "photos") {
    // Only the theme applies here. Reuse its button and return it to the settings menu on exit.
    if (browsing) $(".mast nav", hero).append($("#tone"));
    else $("#halt").before($("#tone"));
    const sign = $(".sign", hero);
    sign.title = browsing || destination === "about" ? "Back to writing" : "Next character";
    sign.setAttribute("aria-label", "Maksym Nebela · " + sign.title);
    reader.scrollTop = 0;
  }
  sheet.dataset.page = destination;
  for (const el of pages) el.hidden = el.id !== destination;
  topRow.hidden = reading;
  // The chosen print expands out of the stack and folds back into the same slot.
  if (sharedPrint) {
    const settleElement = (el, from, rotation = 0) => {
      const to = el.getBoundingClientRect();
      if (!from.width || !to.width) return;
      const transform =
        "translate(" +
        (from.left - to.left) +
        "px," +
        (from.top - to.top) +
        "px) scale(" +
        from.width / to.width +
        ") rotate(" +
        rotation +
        "deg)";
      animate(
        el,
        [
          { transformOrigin: "0 0", transform },
          { transformOrigin: "0 0", transform: "none" },
        ],
        310
      );
    };
    for (const [el, rect] of mast) settleElement(el, rect);
    if (thumb.src === current.src && source.width) {
      if (browsing) settleElement(current, source, -7);
      else {
        // The small card is rotated, so move a temporary copy in viewport coordinates.
        const end = thumb.getBoundingClientRect();
        const echo = current.cloneNode();
        echo.removeAttribute("id");
        echo.alt = "";
        Object.assign(echo.style, {
          position: "fixed",
          pointerEvents: "none",
          zIndex: 10,
          left: end.left + "px",
          top: end.top + "px",
          width: end.width + "px",
          height: end.height + "px",
          objectFit: "cover",
          rotate: "-7deg",
        });
        document.body.append(echo);
        const motion = animate(
          echo,
          [
            {
              transformOrigin: "0 0",
              rotate: "0deg",
              transform:
                "translate(" +
                (source.left - end.left) +
                "px," +
                (source.top - end.top) +
                "px) scale(" +
                source.width / end.width +
                "," +
                source.height / end.height +
                ")",
            },
            { transformOrigin: "0 0", rotate: "-7deg", transform: "none" },
          ],
          270
        );
        motion.finished.then(
          () => echo.remove(),
          () => echo.remove()
        );
      }
    }
  }
  for (const el of $$("#nav a")) {
    if (el.hash === "#" + (reading ? "writing" : destination))
      el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  }
  if (reading) {
    articleAPI.enter({
      ...context,
      hash: sub,
      y: write || start || oldReading ? 0 : positions.get(visit) || 0,
      focus: !start,
    });
  } else {
    pin(!start && !oldReading);
  }
  scene.sync();
  const area = reading || browsing ? null : $(".copy,.desk", $("#" + destination));
  if (area && !(start && destination === "writing")) {
    area.getAnimations().forEach((a) => a.cancel());
    animate(
      area,
      [
        { opacity: 0.08, translate: "0 4px" },
        { opacity: 1, translate: "0 0" },
      ],
      start ? 236 : 174
    );
  }
  update(true);
  if (destination === "writing" && !start) {
    const output = settings[destination].output;
    output.getAnimations().forEach((a) => a.cancel());
    animate(
      output,
      [
        { opacity: 0.06, translate: "0 5px" },
        { opacity: 1, translate: "0 0" },
      ],
      start ? 320 : 240
    );
  }
  if (!start && !reading) {
    if (destination === "about") $("#aboutTitle").focus({ preventScroll: true });
    else if (destination === "writing")
      (homeTarget?.isConnected && homeTarget !== document.body && homeTarget.getClientRects().length
        ? homeTarget
        : homeLink
      ).focus({ preventScroll: true });
    else if (destination === "photos") $("#take").focus({ preventScroll: true });
    else $("[aria-current]", nav)?.focus({ preventScroll: true });
  }
  settle(from, reading);
  if (!inline)
    document.title = reading
      ? "I left frontend for SDET, then came back · Maksym Nebela"
      : destination === "writing"
        ? "Maksym Nebela"
        : destination[0].toUpperCase() + destination.slice(1) + " · Maksym Nebela";
}
installGallery();
const profile = installProfile();
const scene = installScene();
sheet.addEventListener("click", (e) => {
  const anchor = e.target.closest('a[href^="#"]');
  if (!anchor || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  go(anchor.hash.slice(1));
});
edition.addEventListener("click", (e) => {
  if (e.target.closest(".by") && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
    e.preventDefault();
    go("writing");
  }
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#landOptions").matches(":popover-open")) return;
  if (
    e.defaultPrevented ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.shiftKey ||
    e.isComposing ||
    e.target.matches("input,textarea,select")
  )
    return;
  const view = sheet.dataset.page;
  if (e.key === "Escape" && view !== "writing") {
    e.preventDefault();
    go(view === "essay" ? returnTo : "writing");
    return;
  }
  if (view === "photos") {
    const n = { ArrowLeft: -1, ArrowRight: 1, j: 1, k: -1, h: -1, l: 1 }[e.key];
    if (n) {
      e.preventDefault();
      film(index + n);
    }
  }
});
if (!inline) window.addEventListener("popstate", () => go(location.hash.slice(1), false));
startLandscape();
go(inline ? "writing" : location.hash.slice(1), false, true);
reduced.addEventListener?.("change", () => {
  if (!reduced.matches) return;
  cancelAnimationFrame(stepId);
  for (const a of sheet.getAnimations({ subtree: true })) a.cancel();
  pin(false);
});
