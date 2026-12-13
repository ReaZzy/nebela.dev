// Pick a layout before the study router saves references to the headline.
const params = new URLSearchParams(location.search);
const reviewing = params.has("review") && window.parent !== window;
const html = document.documentElement;
const draft = document.getElementById("draft");
const page = draft.querySelector(".page");
const leaf = page.querySelector(".leaf");
const intro = leaf.querySelector("#writing");
const onLanding = () =>
  !intro.hidden && intro.offsetWidth && !draft.matches(".closeup,.browsing,.profile");
choices.push({ id: "original", html: intro.innerHTML });
const find = (id) => choices.find((d) => d.id === id);
const choice = find(params.get("design")) || choices[0];

// Project the reference layout into an inert, unpainted measuring surface.
// It uses the original container queries and fonts, even on rotation or zoom.
// The live footer stays in normal flow for the terrain and walking path.
const gauge = document.createElement("div");
gauge.inert = true;
gauge.style.cssText =
  "position:absolute;inset:0;visibility:hidden;pointer-events:none;contain:strict";
const measure = gauge.attachShadow({ mode: "closed" });
const css = document.createElement("style");
css.textContent =
  document.head.querySelector("style").textContent.replace(/@font-face\s*\{[^}]*\}/g, "") +
  "\n*{animation:none!important;transition:none!important}";
const original = document.createElement("div");
original.id = "draft";
original.innerHTML = '<div class="page"><div id="scroll"><div class="leaf"></div></div></div>';
const reference = original.querySelector(".leaf");
for (const el of [leaf.querySelector(".mast"), intro, leaf.querySelector("footer")])
  reference.append(el.cloneNode(true));
reference.querySelector(".theme-toggle").hidden = false;
reference.querySelector("#contacts")?.remove();
measure.append(css, original);
page.append(gauge);

const styles = document.createElement("style");
document.head.append(styles);
function setStyle(next) {
  html.dataset.design = next.id;
  html.dataset.lettering = next.references ? "paired" : "pixel";
  styles.textContent = next.css ? commonCSS.replace("/* design */", () => next.css) : "";
}
setStyle(choice);
intro.innerHTML = choice.html;

function align() {
  if (!onLanding() || html.dataset.design === "original") return;
  const bottom = reference.getBoundingClientRect().bottom - gauge.getBoundingClientRect().top;
  const top = bottom - leaf.getBoundingClientRect().height;
  const width = leaf.parentElement.clientWidth;
  for (const [key, value] of [
    ["height", bottom],
    ["start", top],
    ["width", width],
  ]) {
    const property = "--landing-" + key;
    if (leaf.style.getPropertyValue(property) !== value + "px")
      leaf.style.setProperty(property, value + "px");
  }
}
const sizing = new ResizeObserver(align);
for (const el of [page, leaf, reference]) sizing.observe(el);
document.fonts.ready.then(align);
document.addEventListener("readermount", align, { once: true });
align();

document.addEventListener(
  "DOMContentLoaded",
  () => {
    /* photos */
    let controller,
      previewTitle = "",
      publishedTitle;
    function paintTitle() {
      if (html.dataset.design === "original") return;
      const link = intro.querySelector(".headline");
      link.textContent = previewTitle || publishedTitle;
      intro.dispatchEvent(new Event("titlechange"));
    }
    function mount(next) {
      controller = new AbortController();
      const toggle = intro.querySelector(".theme-toggle");
      if (toggle) {
        toggle.hidden = false;
        toggle.title = "Switch to " + (html.dataset.theme === "dark" ? "light" : "dark") + " theme";
        toggle.setAttribute("aria-label", toggle.title);
      }
      const identity = intro.querySelector("[data-character]");
      if (identity) {
        identity.title ||= "Next character";
        if (!identity.hasAttribute("aria-label"))
          identity.setAttribute("aria-label", "Maksym Nebela · next character");
      }
      publishedTitle = intro.querySelector(".headline").textContent;
      if (previewTitle) paintTitle();
      syncPhotos();
      align();
      enhance(next.id, intro, controller.signal);
    }
    mount(choice);
    if (!reviewing) return;
    const tell = (action, value) => parent.postMessage({ from: "in-frame", action, value }, "*");

    // Keep the article and title nodes which already have router listeners.
    // The live landscape, character, photograph and theme stay put between looks.
    function change(next) {
      if (!onLanding()) {
        params.set("design", next.id);
        params.set("mode", html.dataset.theme);
        location.replace(location.pathname + "?" + params);
        return;
      }
      if (html.dataset.design === next.id) return;
      controller.abort();
      const fragment = document.createElement("template");
      fragment.innerHTML = next.html;
      for (const selector of [".headline", "#writingTitle"]) {
        const live = intro.querySelector(selector);
        const fresh = fragment.content.querySelector(selector);
        for (const attribute of live.getAttributeNames()) live.removeAttribute(attribute);
        for (const { name, value } of fresh.attributes) live.setAttribute(name, value);
        live.replaceChildren(...fresh.childNodes);
        fresh.replaceWith(live);
      }
      setStyle(next);
      intro.replaceChildren(fragment.content);
      mount(next);
      if (canMove())
        intro.animate(
          [
            { opacity: 0.4, translate: "0 3px" },
            { opacity: 1, translate: "0 0" },
          ],
          { duration: 165, easing: "cubic-bezier(.22,.75,.32,1)" }
        );
    }
    window.addEventListener("message", (event) => {
      if (event.source !== parent || event.data?.from !== "covers") return;
      if (event.data.action === "title" && typeof event.data.value === "string") {
        previewTitle = event.data.value.slice(0, 120).trim();
        paintTitle();
      }
      if (event.data.action === "choose") {
        const next = find(event.data.value);
        if (next) change(next);
      }
    });
    window.addEventListener(
      "keydown",
      (event) => {
        if (
          !onLanding() ||
          event.defaultPrevented ||
          event.isComposing ||
          event.altKey ||
          event.shiftKey ||
          event.metaKey ||
          event.ctrlKey ||
          event.target.matches("input,textarea,select,[contenteditable]")
        )
          return;
        const action = { "[": "previous", "]": "next", Escape: "close" }[event.key];
        if (action) {
          event.preventDefault();
          tell(action);
        }
      },
      true
    );
    document.addEventListener("themechange", () => tell("theme", html.dataset.theme));
    intro.addEventListener("photochange", () => tell("scene", draft.dataset.place));
    if (["light", "dark"].includes(params.get("mode")) && html.dataset.theme !== params.get("mode"))
      document.querySelector(".mast .theme-toggle").click();
    tell("ready", choice.id);
  },
  { once: true }
);
