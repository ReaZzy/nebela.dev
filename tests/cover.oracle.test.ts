// @vitest-environment jsdom
import { afterAll, beforeAll, vi } from "vitest";
import { differs, oracleProperty, pass } from "@tanstack/oracles";
import * as fc from "fast-check";
import { places } from "../src/content/places.ts";
import { initCover } from "../src/scripts/cover.ts";

// A shared scene must survive reload and Back after changing the selection.
// Real controls, with a three-frame viewport in place of a layout engine.
let resizeRail: (() => void) | undefined;
beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private update: () => void;
      constructor(update: () => void) {
        this.update = update;
      }
      observe() {
        resizeRail = this.update;
      }
      disconnect() {
        resizeRail = undefined;
      }
    }
  );
});
afterAll(() => vi.unstubAllGlobals());

const actions = [
  "previous",
  "next",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "Tab",
  "choose",
  "space",
  "repeat space",
  "repeat click",
  "new tab",
  "modified key",
  "travel",
  "busy",
] as const;
const scenes = places.map(({ id }) => id);
const keyboard = (step: string) =>
  step.startsWith("Arrow") ||
  ["Home", "End", "Tab", "space", "repeat space", "modified key"].includes(step);
const historyInput = fc.record({
  shared: fc.boolean(),
  small: fc.boolean(),
  reduced: fc.boolean(),
  fromNavigation: fc.boolean(),
  start: fc.integer({ min: 0, max: scenes.length - 1 }),
  steps: fc.array(fc.constantFrom(...actions), { minLength: 1, maxLength: 20 }),
});

function measureRail(rail: HTMLElement, frames: HTMLAnchorElement[]) {
  const width = 80;
  const max = (frames.length - 3) * width;
  let behavior: ScrollBehavior | undefined;
  Object.defineProperties(rail, {
    clientWidth: { value: width * 3 },
    scrollWidth: { value: width * frames.length },
  });
  frames.forEach((frame, i) => {
    Object.defineProperties(frame, {
      offsetLeft: { value: width * i },
      offsetWidth: { value: width },
    });
  });
  Object.assign(rail, {
    scrollTo(options: ScrollToOptions) {
      rail.scrollLeft = Math.min(max, Math.max(0, options.left ?? 0));
      behavior = options.behavior;
    },
  });
  return () => [
    rail.scrollLeft / width,
    behavior,
    rail.hasAttribute("data-before"),
    rail.hasAttribute("data-after"),
  ];
}

// On a phone the selected frame sits between its neighbors where possible.
function centered(index: number, behavior: string) {
  const first = Math.min(Math.max(0, index - 1), scenes.length - 3);
  return [first, behavior, index > 1, index < scenes.length - 2];
}

oracleProperty({
  id: "cover-selection",
  owns: ["src/scripts/cover.ts#initCover"],
  law: {
    statement:
      "The selected landscape stays in view, with one active tab stop, a matching photo link, and matching stored and shared scenes. Repeating a selection never opens the photo. Entry and swipes preserve focus. Busy turns and modified shortcuts leave selection alone. Only page entry requests a morph and reduced motion avoids smooth scrolling. A resize recenters the strip until the page is left.",
    authority: "The cover toolbar and the URL-first restoration order in loadScene and sceneFor.",
    limits: "Uses fixed-width frames. Does not judge gesture physics, timing or rendered ink.",
  },
  histories: {
    arbitrary: historyInput,
    runs: 40,
    fixedSeeds: [1701],
    states: ["wrapped", "shared"],
    constructed: [
      {
        name: "shared last frame",
        enters: ["wrapped", "shared"],
        build: (base) => ({
          ...base,
          shared: true,
          start: scenes.length - 1,
          steps: ["next", ...base.steps],
        }),
      },
    ],
    fixed: [
      {
        name: "shared first frame",
        history: {
          shared: true,
          small: true,
          reduced: true,
          fromNavigation: true,
          start: 0,
          steps: [
            "next",
            "busy",
            "End",
            "travel",
            "choose",
            "repeat space",
            "repeat click",
            "new tab",
            "Tab",
            "travel",
            "space",
          ],
        },
      },
    ],
  },
  reached({ shared, start, steps }, trace) {
    const states = [];
    if (shared) states.push("shared");
    if (
      start === scenes.length - 1 &&
      steps[0] === "next" &&
      (trace[1].value as { paint: string }).paint === scenes[0]
    )
      states.push("wrapped");
    return states;
  },
  model({ shared, small, reduced, fromNavigation, start, steps }) {
    // Follow the ordered photo list, using its other end when we run out.
    let index = start;
    let status = "";
    let focus: string | null = null;
    let behavior = "instant";
    const sequence = steps.map((step) => {
      const before = index;
      if (step === "Home") index = 0;
      else if (step === "End") index = scenes.length - 1;
      else if (step === "previous" || step === "ArrowLeft" || step === "ArrowUp")
        index = index === 0 ? scenes.length - 1 : index - 1;
      else if (
        step === "next" ||
        step === "ArrowRight" ||
        step === "ArrowDown" ||
        step === "travel"
      )
        index = index === scenes.length - 1 ? 0 : index + 1;
      else if (step === "choose" || step === "space") index = 2;
      const id = scenes[index];
      const name = places[index].name;
      if (keyboard(step) || step === "choose" || step === "repeat click") focus = id;
      if (step === "previous" || step === "next" || step === "busy") focus = null;
      if (before !== index) {
        status = places[index].name;
        behavior = reduced ? "instant" : "smooth";
      } else if (["Home", "End", "choose", "space", "repeat space", "repeat click"].includes(step))
        behavior = "instant";
      return {
        paint: id,
        morphs: fromNavigation ? [scenes[start]] : [],
        pressed: [id],
        tab: [id],
        focus,
        consumed: keyboard(step) && step !== "modified key" && step !== "Tab",
        photo: ["#" + id, name, "Open photo: " + name],
        opened: step === "new tab" ? scenes[0] : "",
        status,
        orientation: small ? "horizontal" : "vertical",
        rail: small ? centered(index, behavior) : [0, undefined, false, false],
        stored: id,
        state: id,
        scene: shared ? id : null,
        context: ["keep", "#main", 17],
      };
    });
    return [
      { paint: scenes[start], focus: null, href: "#" + scenes[start] },
      ...sequence,
      {
        role: "toolbar",
        orientation: "horizontal",
        nearStart: [false, true],
        nearEnd: [true, false],
        resized: centered(index, "instant"),
      },
      {
        paint: scenes[index],
        left: 1,
        orientation: "horizontal",
        edges: centered(index, "instant").slice(2),
      },
    ];
  },
  driver({ shared, small, reduced, fromNavigation, start, steps }, observe) {
    const phone = Object.assign(new EventTarget(), { matches: small });
    vi.stubGlobal("matchMedia", (query: string) =>
      query.includes("max-width") ? phone : { matches: reduced }
    );
    const initial = scenes[start];
    history.replaceState(
      { index: 17 },
      "",
      "/?ref=keep" + (shared ? "&scene=" + initial : "") + "#main"
    );
    sessionStorage.clear();
    document.body.innerHTML =
      '<div class="rail">' +
      places
        .map(({ id, name }) => `<a href="#${id}" data-place="${id}" data-label="${name}"></a>`)
        .join("") +
      '</div><div class="arrows"><span role="status"></span><button disabled></button><button disabled></button></div>' +
      '<a class="landscape-photo"><span></span></a><div class="land"></div>';
    const photo = document.querySelector(".landscape-photo")!;
    const rail = document.querySelector<HTMLElement>(".rail")!;
    const travel = () =>
      document.querySelector(".land")!.dispatchEvent(new CustomEvent("travel", { detail: 1 }));
    const frames = [...rail.querySelectorAll("a")];
    const measure = measureRail(rail, frames);
    const status = document.querySelector('[role="status"]')!;
    let opened = "";
    rail.addEventListener("click", (event) => {
      // Capture the link the browser would follow after the frame handler.
      if (!event.defaultPrevented) opened = (event.target as HTMLAnchorElement).dataset.place!;
      event.preventDefault();
    });
    const [prev, next] = document.querySelectorAll("button");
    const controller = new AbortController();
    const morphs: string[] = [];
    let paint = "",
      busy = false;
    const selected = (selector: string) =>
      [...rail.querySelectorAll<HTMLElement>(selector)].map((link) => link.dataset.place);
    const focused = () => (document.activeElement as HTMLElement).dataset.place ?? null;
    try {
      initCover(
        rail,
        initial,
        (id, morph) => {
          paint = id;
          if (morph) morphs.push(id);
        },
        () => busy,
        controller.signal,
        fromNavigation
      );
      observe("entry", { paint, focus: focused(), href: photo.getAttribute("href") });
      for (const step of steps) {
        opened = "";
        let consumed = false;
        busy = step === "busy";
        if (step === "previous" || step === "next" || busy) {
          const button = step === "previous" ? prev : next;
          button.focus();
          button.click();
        } else if (step === "choose") frames[2].click();
        else if (step === "repeat click") frames.find((link) => link.tabIndex === 0)!.click();
        else if (step === "new tab")
          frames[0].dispatchEvent(
            new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true })
          );
        else if (step === "travel") travel();
        else {
          const altKey = step === "modified key";
          const key = altKey
            ? "ArrowLeft"
            : step === "repeat space" || step === "space"
              ? " "
              : step;
          // A swipe can leave focus on a frame that is no longer selected.
          const current =
            step === "space" ? frames[2] : frames.find((link) => link.tabIndex === 0)!;
          current.focus();
          consumed = !current.dispatchEvent(
            new KeyboardEvent("keydown", { key, altKey, cancelable: true })
          );
        }
        const query = new URLSearchParams(location.search);
        observe(step, {
          paint,
          morphs: [...morphs],
          pressed: selected('[role="button"][aria-pressed="true"]'),
          tab: selected('[tabindex="0"]'),
          focus: focused(),
          consumed,
          photo: [photo.getAttribute("href"), photo.textContent, photo.getAttribute("aria-label")],
          opened,
          status: status.textContent,
          orientation: rail.getAttribute("aria-orientation"),
          rail: measure(),
          stored: sessionStorage.getItem("reading-scene"),
          state: history.state.scene,
          scene: query.get("scene"),
          context: [query.get("ref"), location.hash, history.state.index],
        });
      }
      // Scroll up to either edge, allowing a pixel of rounding, then resize.
      phone.matches = true;
      phone.dispatchEvent(new Event("change"));
      const pan = (left: number) => {
        rail.scrollLeft = left;
        rail.dispatchEvent(new Event("scroll"));
        return measure().slice(2);
      };
      const nearStart = pan(1);
      const nearEnd = pan(rail.scrollWidth - rail.clientWidth - 1);
      resizeRail?.();
      observe("resize", {
        role: rail.getAttribute("role"),
        orientation: rail.getAttribute("aria-orientation"),
        nearStart,
        nearEnd,
        resized: measure(),
      });
    } finally {
      controller.abort();
    }
    // The landscape survives an Astro page swap. Its old controls must stop.
    busy = false;
    next.click();
    travel();
    frames[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    frames.find((link) => link.dataset.place !== paint)!.click();
    rail.scrollLeft = 1;
    rail.dispatchEvent(new Event("scroll"));
    resizeRail?.();
    phone.matches = false;
    phone.dispatchEvent(new Event("change"));
    observe("left home", {
      paint,
      left: rail.scrollLeft,
      orientation: rail.getAttribute("aria-orientation"),
      edges: measure().slice(2),
    });
  },
  check: (_, trace, expected) =>
    differs(
      "cover",
      "selection",
      trace.map((entry) => entry.value),
      expected
    ) ?? pass,
  calibrations: [
    {
      name: "reload still opens the old link",
      law: "selection",
      history: { fixed: "shared first frame" },
      corrupt: (trace) =>
        trace.map((entry, i) =>
          i === 1 ? { ...entry, value: { ...(entry.value as object), scene: "cottage" } } : entry
        ),
    },
  ],
});
