const deskHome = $("#draft"),
  story = $("#reading"),
  sheetPane = $("#scroll"),
  hero = $("#draft .leaf");
function placeStory() {
  const base = deskHome.classList.contains("listing")
    ? $(".indexList .headline")
    : $(".pull", hero);
  const y =
    base.getBoundingClientRect().top -
    hero.getBoundingClientRect().top +
    (deskHome.classList.contains("listing") ? base.offsetHeight + 12 : 0);
  story.style.top = y + "px";
}
$("#draft .page").append(sheetPane);
sheetPane.append(hero);
hero.append(story);
deskHome.prepend($("#strip"));
deskHome.append($("#markStatus"));
sheetPane.tabIndex = -1;
new ResizeObserver(placeStory).observe(hero);
placeStory();

$(".pull", hero).textContent = $("#reading > p").textContent;
sheetPane.append($("#draft .vista"));
const offsetPair = () => {
  const paragraph = $("#reading>p:first-of-type");
  if (deskHome.classList.contains("open") && paragraph.offsetHeight) {
    const relative =
      paragraph.getBoundingClientRect().bottom -
      sheetPane.getBoundingClientRect().top +
      sheetPane.scrollTop;
    paragraph.style.marginBottom = Math.max(22, sheetPane.clientHeight - relative + 24) + "px";
  }
};
new ResizeObserver(offsetPair).observe(hero);
document.fonts.ready.then(offsetPair);
offsetPair();

const pages = $$(".view");
const topRow = $(".top"),
  reader = $("#scroll");
let homeTarget = null,
  returnTo = "writing";
function go(destination, write = true, start = false, jump = false) {
  if (destination !== "essay") reader.scrollTop = 0;
  if (!pages.some((e) => e.id === destination)) destination = "writing";
  studio.close();
  const here = sheet.dataset.page;
  const reading = destination === "essay",
    oldReading = here === "essay";
  if (here === destination && !start) {
    if (reading) reader.scrollTop = 0;
    return;
  }
  const next = $("#" + destination);
  const focusBack = oldReading && destination === returnTo;
  if (reading) {
    homeTarget = document.activeElement;
    returnTo = here === "work" ? "work" : "writing";
    $$(".goBack,.out").forEach((el) => {
      el.href = "#" + returnTo;
      el.lastChild.textContent = returnTo === "work" ? " Work" : " Writing";
    });
  }
  scene.depart();
  if (destination === "photos" && !current.hasAttribute("src")) series(0, 10);
  if (write && !inline) {
    try {
      history.pushState(
        { page: destination },
        "",
        destination === "writing" ? location.pathname + location.search : "#" + destination
      );
    } catch {}
  }
  sheet.dataset.page = destination;
  document.getElementById("draft").classList.toggle("open", destination === "essay");
  if (destination === "essay") placeStory();
  for (const el of pages) el.hidden = el !== next;
  topRow.hidden = reading;
  $$("#nav a").forEach((el) => {
    if (el.hash === "#" + (reading ? "writing" : destination))
      el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
  if (reading) {
    reader.scrollTop = 0;
    placeStory();
    offsetPair();
    bookmark.open(jump);
  }
  if (destination === "work") jobs.replay();
  if (!reading) pin(!start && !oldReading);
  scene.sync();
  const area = reading ? null : $(".copy,.desk,.lightbox,#reading", next);
  if (area && !(start && destination === "writing")) {
    area.getAnimations().forEach((a) => a.cancel());
    animate(
      area,
      [
        { opacity: 0.08, translate: "0 " + (reading ? 8 : 4) + "px" },
        { opacity: 1, translate: "0 0" },
      ],
      start ? 236 : 174
    );
  }
  update(true);
  if ((destination === "writing" && !start) || destination === "about") {
    const output = settings[destination].output;
    output.getAnimations().forEach((a) => a.cancel());
    animate(
      output,
      [
        { opacity: 0, translate: "0 5px" },
        { opacity: 1, translate: "0 0" },
      ],
      start ? 320 : 240
    );
  }
  if (!start) {
    if (reading) {
      if (!jump) $("#reading h1").focus({ preventScroll: true });
    } else if (focusBack && destination === "work") $("#workEssay").focus({ preventScroll: true });
    else if (focusBack && destination === "writing")
      (homeTarget?.isConnected && homeTarget !== document.body && homeTarget.getClientRects().length
        ? homeTarget
        : document.querySelector("#draft .headline")
      ).focus({ preventScroll: true });
    else if (destination === "writing") {
      document.querySelector("#draft .headline").focus({ preventScroll: true });
    } else if (document.activeElement !== $("[aria-current]", nav))
      $("[aria-current]", nav).focus({ preventScroll: true });
  }
  if (!inline)
    document.title = reading
      ? "I left frontend for SDET, then came back · Maksym Nebela"
      : destination === "writing"
        ? "Maksym Nebela"
        : destination[0].toUpperCase() + destination.slice(1) + " · Maksym Nebela";
}
installGallery();
const studio = installStudy();
const jobs = installWork();
const bookmark = installBookmark();
const scene = installScene();
sheet.addEventListener("click", (e) => {
  const anchor = e.target.closest('a[href^="#"]');
  if (!anchor || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  go(anchor.hash.slice(1), true, false, anchor.id === "revisit");
});
window.addEventListener("keydown", (e) => {
  if (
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
      film(index + n, n);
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
