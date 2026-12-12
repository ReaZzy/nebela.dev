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
const pages = $$(".view");
const topRow = $(".top"),
  reader = $("#scroll");
let homeTarget = null,
  returnTo = "writing";
// Keep a position for each visit while this tab is open. An explicit
// Revisit still goes to the saved passage, and a fresh title starts at the top.
const positions = new Map();
let visit = 0,
  visitCount = 0;
const primaryTitle = $(".lead h1", hero),
  homeLink = $(".headline", primaryTitle);
// The title and date already sit above the page. A standalone reader still
// has a complete article header without running the interactive sketch.
primaryTitle.id = "essayTitle";
story.setAttribute("aria-labelledby", primaryTitle.id);
$("header h1", story).hidden = true;
$("header time", story).hidden = true;
function go(destination, write = true, start = false, jump = false) {
  if (!inline && sheet.dataset.page === "essay") positions.set(visit, reader.scrollTop);
  if (destination !== "essay") reader.scrollTop = 0;
  if (!pages.some((e) => e.id === destination)) destination = "writing";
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
    returnTo =
      here === "work" || (!inline && !write && history.state?.origin === "work")
        ? "work"
        : "writing";
    $$(".goBack,.out").forEach((el) => {
      el.href = "#" + returnTo;
      el.lastChild.textContent = returnTo === "work" ? " Work" : " Writing";
    });
  }
  scene.depart();
  if (destination === "about" && !settings.about.img.src) settings.about.img.src = linkFor("02_05");
  if (destination === "photos" && !current.hasAttribute("src")) series(rolls.length - 1, 0);
  if (write && !inline) {
    try {
      history.pushState(
        { page: destination, visit: ++visitCount, origin: returnTo },
        "",
        destination === "writing" ? location.pathname + location.search : "#" + destination
      );
    } catch {}
  }
  if (!inline) {
    visit = history.state?.visit || 0;
    visitCount = Math.max(visitCount, visit);
  }
  sheet.dataset.page = destination;
  homeLink.tabIndex = reading ? -1 : 0;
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
    bookmark.open(jump);
    if (!write && !start && !jump && positions.has(visit)) reader.scrollTop = positions.get(visit);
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
      if (!jump) primaryTitle.focus({ preventScroll: true });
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
    e.target.matches("input:not(#readPosition), textarea, select")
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
