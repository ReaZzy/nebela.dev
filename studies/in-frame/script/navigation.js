const deskHome = $("#draft"),
  space = sheet,
  edition = $("#edition"),
  articleAPI = window.nebelaArticle;
const hero = $(".leaf", deskHome),
  reader = $("#scroll"),
  skip = $(".skip-main", deskHome);
reader.append($(".vista", deskHome), $("#halt"));
const homeTitle = $(".lead h1", hero),
  homeLink = $(".headline", homeTitle);
let returnTo = "writing",
  homeTarget = null,
  readContext = () => ({});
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
    sub = destination;
    destination = "essay";
  }
  if (!["essay", "about", "photos"].includes(destination)) destination = "writing";
  const here = sheet.dataset.page,
    reading = destination === "essay",
    oldReading = here === "essay";
  // Let the browser resolve real fragments and restore the previous scroll
  // position when returning from a chapter or footnote in this same article.
  if (!start && here === destination) return;
  const context = readContext();
  const photo = destination === "photos",
    wasBrowsing = here === "photos";
  if (here === "writing" && !start) homeTarget = document.activeElement;
  const sharedPrint =
    !start &&
    !reduced.matches &&
    !context.still &&
    ((photo && here === "writing") || (here === "photos" && destination === "writing"));
  const thumb = $(".printPhoto img", hero);
  const source = sharedPrint && (photo ? thumb : current).getBoundingClientRect();
  const mast = sharedPrint && $$(".mast > *", hero).map((el) => [el, el.getBoundingClientRect()]);
  const y = oldReading ? articleAPI.scrollTop() : 0;
  const move =
    !start &&
    !sub &&
    !context.still &&
    !reduced.matches &&
    y < 1 &&
    ((here === "writing" && reading) || (oldReading && destination === "writing"));
  const from = move ? prepareMove(reading) : null;
  if (reading && !oldReading) {
    returnTo =
      here === "about" || (!write && history.state?.origin === "about") ? "about" : "writing";
  }
  if (photo && !current.hasAttribute("src")) series(rolls.length - 1, 0);
  if (write)
    try {
      history.pushState(
        { page: destination, origin: returnTo },
        "",
        destination === "writing" ? location.pathname + location.search : "#" + destination
      );
    } catch {}
  if (oldReading && !reading) articleAPI.exit();
  if (!reading) window.scrollTo(0, 0);
  space.hidden = reading;
  profile.show(
    destination === "about",
    !start &&
      !context.still &&
      [here, destination].every((id) => id === "writing" || id === "about")
  );
  deskHome.classList.toggle("browsing", photo);
  const take = $("#take");
  take.href = photo ? "#writing" : "#photos";
  take.textContent = photo ? "writing" : "photos";
  if (photo || wasBrowsing) {
    const sign = $(".sign", hero);
    sign.title = photo || destination === "about" ? "Back to writing" : "Next character";
    sign.setAttribute("aria-label", "Maksym Nebela · " + sign.title);
  }
  sheet.dataset.page = destination;
  for (const el of $$(".view, #writing, #about", hero)) el.hidden = el.id !== destination;
  skip.href = "#" + destination + "Title";
  if (photo) reader.scrollTop = 0;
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
      if (photo) settleElement(current, source, -7);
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
        motion?.finished.then(
          () => echo.remove(),
          () => echo.remove()
        );
      }
    }
  }
  if (reading) {
    articleAPI.enter({
      ...context,
      hash: sub,
      focus: !start,
    });
  } else if (!start && !sharedPrint && (photo || wasBrowsing || oldReading)) {
    const content = $("#" + destination);
    animate(
      content,
      [
        { opacity: 0.25, translate: "0 5px" },
        { opacity: 1, translate: "0 0" },
      ],
      158
    );
  }
  if (!start && !reading) {
    if (destination === "about") $("#aboutTitle").focus({ preventScroll: true });
    else if (destination === "writing") {
      const focusTarget = homeTarget;
      (focusTarget?.isConnected &&
      focusTarget !== document.body &&
      focusTarget.getClientRects().length
        ? focusTarget
        : homeLink
      ).focus({ preventScroll: true });
    } else if (photo) $("#take").focus({ preventScroll: true });
  }
  settle(from, reading);
  document.title = reading
    ? "I left frontend for SDET, then came back · Maksym Nebela"
    : destination === "writing"
      ? "Maksym Nebela"
      : destination[0].toUpperCase() + destination.slice(1) + " · Maksym Nebela";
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
homeLink.addEventListener("click", (event) => {
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  go("essay");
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
    e.target.matches("input,textarea,select")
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
window.addEventListener("popstate", () => go(location.hash.slice(1), false));
go(location.hash.slice(1), false, true);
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
