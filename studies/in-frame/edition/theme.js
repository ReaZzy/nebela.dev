// Run in the head so the first paint and the native controls agree.
(() => {
  const key = "nebela/theme";
  const html = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const valid = (value) => value === "dark" || value === "light";
  let choice;
  try {
    choice = localStorage.getItem(key);
  } catch {
    // Private readers can still switch for this document.
  }
  const theme = () => (valid(choice) ? choice : system.matches ? "dark" : "light");
  html.dataset.theme = theme();
  function apply() {
    const dark = theme() === "dark";
    const changed = theme() !== html.dataset.theme;
    html.dataset.theme = theme();
    document.getElementById("draft")?.classList.toggle("light", !dark);
    for (const button of document.querySelectorAll(".theme-toggle")) {
      button.title = dark ? "Switch to light theme" : "Switch to dark theme";
      button.setAttribute("aria-label", button.title);
      button.hidden = false;
    }
    if (changed) document.dispatchEvent(new Event("themechange"));
  }
  document.addEventListener("readermount", apply, { once: true });
  system.addEventListener("change", apply);
  window.addEventListener("storage", (event) => {
    if (event.key !== key && event.key !== null) return;
    choice = event.newValue;
    apply();
  });
  let transition;
  reduce.addEventListener("change", (event) => {
    if (!event.matches) return;
    transition?.skipTransition();
    // CSS can keep an already-running transition alive after its media query changes.
    for (const animation of document.getAnimations()) animation.cancel();
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".theme-toggle")) return;
    choice = theme() === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(key, choice);
    } catch {}
    transition?.skipTransition();
    if (
      reduce.matches ||
      document.querySelector("#draft.paused, #all-writing[data-still]:not([hidden])") ||
      !document.startViewTransition
    ) {
      apply();
      return;
    }
    transition = document.startViewTransition(apply);
  });
})();
