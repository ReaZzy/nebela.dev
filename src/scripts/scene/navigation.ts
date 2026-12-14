import { swapFunctions, type TransitionBeforeSwapEvent } from "astro:transitions/client";

// Shadow roots cannot use the page's stylesheets. Copy the loaded rules
// before Astro swaps the head, preserving cascade order without a fetch.
function outgoingStyles() {
  const styles = document.createDocumentFragment();
  for (const sheet of document.styleSheets) {
    if (sheet.disabled) continue;
    if (sheet.ownerNode instanceof HTMLStyleElement) {
      styles.append(sheet.ownerNode.cloneNode(true));
      continue;
    }
    const style = document.createElement("style");
    style.media = sheet.media.mediaText;
    try {
      style.textContent = Array.from(sheet.cssRules, (rule) => rule.cssText).join("\n");
    } catch {
      // Skip the fade if a restricted stylesheet cannot be copied.
      return;
    }
    styles.append(style);
  }
  return styles;
}

// Safari samples the scrolling document under its toolbar. Astro normally lifts
// persisted elements out of the body and replaces it during a viewport snapshot.
// Keep the scroll surface and the live landscape in their original positions.
export function keepPhoneLandscape(event: TransitionBeforeSwapEvent, field: HTMLElement) {
  const doc = event.newDocument;
  const next = doc.querySelector<HTMLElement>("body > .field");
  if (
    !next ||
    !CSS.supports("-webkit-touch-callout", "none") ||
    !matchMedia("(pointer: coarse)").matches
  )
    return;

  const transition = event.viewTransition;
  transition?.ready?.catch(() => {});
  transition?.skipTransition?.();
  event.swap = () => {
    const body = document.body;
    body.querySelector(":scope > .leaving-page")?.remove();
    const outgoing = body.className;
    const styles = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? undefined
      : outgoingStyles();
    const offset = scrollY;
    const rail = field.querySelector(".rail")?.scrollLeft;
    const { deselectScripts, swapRootAttributes, swapHeadElements, swapBodyElement } =
      swapFunctions;
    deselectScripts(doc);
    swapRootAttributes(doc);
    swapHeadElements(doc);
    // These pages share the skip link, landscape and boot scripts. About
    // also supplies the book used by the persistent character.
    body.className = doc.body.className;
    body.querySelector(":scope > #reading-prop")?.remove();
    const book = doc.getElementById("reading-prop");
    if (book) field.after(book);
    swapBodyElement(next, field);
    if (styles) animatePage(field, next, outgoing, styles, offset, rail);
  };
}

function animatePage(
  old: HTMLElement,
  next: HTMLElement,
  page: string,
  styles: DocumentFragment,
  offset: number,
  rail?: number
) {
  const layer = document.createElement("div");
  layer.className = "leaving-page";
  layer.inert = true;
  layer.style.top = -offset + "px";
  // Isolate outgoing IDs and controls from the incoming page.
  const shadow = layer.attachShadow({ mode: "closed" });
  shadow.append(styles);
  const palette = document.createElement("div");
  palette.dataset.theme = document.documentElement.dataset.theme;
  const layout = document.createElement("div");
  layout.className = page + " leaving-content";
  old.querySelectorAll("script").forEach((el) => el.remove());
  layout.append(old);
  palette.append(layout);
  shadow.append(palette);
  document.body.append(layer);
  if (rail) old.querySelector(".rail")!.scrollLeft = rail;

  const settle = "cubic-bezier(0.18, 0.75, 0.22, 1)";
  // Match the native headline and introduction move without capturing the sky.
  for (const selector of [
    ".read h1, .posts li:first-child h2",
    ".read p, .posts li:first-child > p",
  ]) {
    const from = old.querySelector(selector);
    const to = next.querySelector(selector);
    if (!from || !to) continue;
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const x = a.left - b.left;
    const y = a.top - b.top - scrollY;
    const timing = { duration: 240, easing: "cubic-bezier(0.15, 0.83, 0.3, 1)" };
    from.animate([{ translate: "0 0" }, { translate: `${-x}px ${-y}px` }], timing);
    to.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], timing);
  }
  const exit = old.animate(
    [
      { opacity: 1, transform: "translateY(0)" },
      { opacity: 0, transform: "translateY(-6px)" },
    ],
    { duration: 130, easing: "ease-in", fill: "forwards" }
  );
  const remove = () => layer.remove();
  exit.finished.then(remove, remove);
  next.querySelector("main")?.animate(
    [
      { opacity: 0, transform: "translateY(10px)" },
      { opacity: 1, transform: "translateY(0)" },
    ],
    { duration: 260, delay: 40, easing: settle, fill: "backwards" }
  );
}
