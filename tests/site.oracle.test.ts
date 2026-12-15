// @vitest-environment jsdom
import { vi } from "vitest";
import { places } from "../src/content/terrain.ts";
import { preparePage, loadScene } from "../src/scripts/first-paint.ts";
import { oracleProperty, differs, pass, type Observation } from "@tanstack/oracles";
import * as fc from "fast-check";
import { AlbumCursor } from "../src/scripts/album.ts";
import { readingPosition } from "../src/scripts/reading-position.ts";
import { project } from "../src/scripts/scene/frame.ts";

const campaigns = { runs: 100, fixedSeeds: [1701] };
const ids = ["sea", "hill", "sky"];
const actions = [
  "#sea",
  "#hill",
  "#h%69ll",
  "#sky",
  "#main",
  "#%",
  "",
  "ready",
  "fail",
  "late",
] as const;
type Action = (typeof actions)[number];
const race: Action[] = ["#sky", "#hill", "late", "fail", "#sky", "#main", "ready", ""];
oracleProperty({
  id: "album-navigation",
  owns: ["src/scripts/album.ts"],
  law: {
    statement:
      "Only the requested photo may replace the visible one. Escaped fragments select the same ID. Failure restores the pager, unrelated or malformed anchors preserve selection, and both ends wrap.",
    authority: "Album hash navigation, decode and retry behavior in gallery.ts",
    limits: "Does not test actual decoding, transitions or browser history events.",
  },
  histories: {
    ...campaigns,
    arbitrary: fc.array(fc.constantFrom(...actions), { minLength: 1, maxLength: 40 }),
    states: ["superseded", "retry"],
    constructed: [
      {
        name: "pending change",
        enters: ["superseded", "retry"],
        build: (steps) => [...race, ...steps],
      },
    ],
    fixed: [
      { name: "superseded decode", history: race },
      { name: "escaped name", history: ["#h%69ll", "ready", "#%", "#main"] },
    ],
  },
  reached(steps, trace) {
    const states = new Set<string>();
    for (const [i, step] of steps.entries()) {
      if (i === 0) continue;
      const [visible, previous, next] = trace[i - 1].value as string[];
      const waiting = visible === previous || visible === next;
      if (waiting && step === "late") states.add("superseded");
      if (waiting && step === "fail") states.add("retry");
    }
    return states;
  },
  model(steps) {
    let visible = "sea",
      target = "sea";
    const ring = ["sky", "sea", "hill", "sky", "sea"];
    return steps.map((step) => {
      const waiting = visible !== target;
      let response: number | boolean | undefined;
      if (step === "late") response = false;
      else if (step === "ready" || step === "fail") {
        response = waiting;
        if (step === "ready") visible = target;
        else target = visible;
      } else if (step !== "#main" && step !== "#%") {
        const requested = step === "" ? "sea" : step === "#h%69ll" ? "hill" : step.slice(1);
        if (!waiting || requested !== target) response = ring.indexOf(requested, 1) - 1;
        target = requested;
      }
      const at = ring.indexOf(target, 1);
      return [visible, ring[at - 1], ring[at + 1], response];
    });
  },
  driver(steps, observe) {
    const cursor = new AlbumCursor(ids);
    cursor.request("#sea");
    cursor.settle(0, true);
    for (const step of steps) {
      const index = cursor.pending ?? cursor.current;
      let response;
      if (step === "late") response = cursor.settle((index + 1) % ids.length, true);
      else if (step === "ready" || step === "fail")
        response = cursor.settle(index, step === "ready");
      else response = cursor.request(step);
      const neighbors = cursor.neighbors(cursor.pending ?? cursor.current);
      observe(step, [
        ids[cursor.current],
        neighbors?.length === 2 ? ids[neighbors[0]] : null,
        neighbors?.length === 2 ? ids[neighbors[1]] : null,
        response,
      ]);
    }
  },
  check: (_, trace, expected) =>
    differs(
      "pager",
      "selection",
      trace.map((o) => o.value),
      expected
    ) ?? pass,
  calibrations: [
    {
      name: "late photo wins",
      law: "selection",
      history: { fixed: "superseded decode" },
      corrupt: (trace) =>
        trace.map((o, i) => (i === 2 ? { ...o, value: ["sky", "sea", "sky", false] } : o)),
    },
  ],
});

const positions = fc.record({
  tops: fc.uniqueArray(fc.integer({ min: 0, max: 3000 }), { minLength: 1, maxLength: 12 }).map(
    (values) => values.sort((a, b) => a - b),
    (values) => values as number[]
  ),
  distance: fc.integer({ min: 0, max: 3000 }),
  position: fc.integer({ min: -40, max: 3100 }),
  inset: fc.integer({ min: 0, max: 60 }),
});
oracleProperty({
  id: "reading-position",
  owns: ["src/scripts/reading-position.ts"],
  law: {
    statement:
      "Choose the last chapter at or above the bar, clamp overscroll and finish on the final chapter within two pixels of the bottom.",
    authority: "Reader outline and progress behavior in reader.ts",
    limits: "Uses measured heading positions, excludes layout and animation.",
  },
  histories: {
    ...campaigns,
    arbitrary: positions,
    states: ["overscroll", "finished"],
    constructed: [
      { name: "pull down", enters: ["overscroll"], build: (base) => ({ ...base, position: -5 }) },
      {
        name: "end of article",
        enters: ["finished"],
        build: (base) => ({ ...base, position: base.distance }),
      },
    ],
    fixed: [
      {
        name: "exact threshold",
        history: { tops: [0, 150, 151], position: 100, inset: 6, distance: 102 },
      },
      {
        name: "last short chapter",
        history: { tops: [0, 340], position: 99, inset: 0, distance: 100 },
      },
      { name: "no scrolling", history: { tops: [0], position: 0, inset: 0, distance: 0 } },
    ],
  },
  reached({ position }, trace) {
    const [, progress] = trace[0].value as number[];
    if (position < 0 && progress === 0) return ["overscroll"];
    return progress === 1 ? ["finished"] : [];
  },
  model({ tops, position, distance, inset }) {
    if (position > distance - 2) return [tops.at(-1), 1];
    const passed = tops.filter((y) => y - position - inset <= 44);
    return [passed.at(-1) ?? tops[0], position <= 0 ? 0 : position / distance];
  },
  driver({ tops, position, distance, inset }, observe) {
    const result = readingPosition(
      tops.map((top) => ({ top })),
      position,
      distance,
      inset
    );
    observe("outline", [result?.current?.top, result?.fraction]);
  },
  check: (_, trace, expected) => differs("outline", "chapter", trace[0].value, expected) ?? pass,
  calibrations: [
    {
      name: "skip exact heading",
      law: "chapter",
      history: { fixed: "exact threshold" },
      corrupt: () => [{ checkpoint: "outline", value: [0, 100 / 102] }],
    },
  ],
});

const crop = fc.record({
  width: fc.integer({ min: 320, max: 2560 }),
  height: fc.integer({ min: 100, max: 1200 }),
  left: fc.integer({ min: 0, max: 500 }),
  span: fc.integer({ min: 600, max: 1500 }),
  bottom: fc.integer({ min: 700, max: 1333 }),
  glacier: fc.boolean(),
});

oracleProperty({
  id: "landscape-projection",
  owns: ["src/scripts/scene/frame.ts#project"],
  law: {
    statement:
      "The crop fills the frame without stretching native pixels and the walker and photo agree at the bottom and center.",
    authority: "Landscape reference coordinates in terrain.ts and frame.ts",
    limits: "Tests projection geometry, not mask sampling or pixel colors.",
  },
  histories: {
    ...campaigns,
    arbitrary: crop,
    states: ["native", "glacier"],
    constructed: [
      {
        name: "reference size",
        enters: ["native"],
        build: (base) => ({ ...base, glacier: false }),
      },
      {
        name: "smaller negative",
        enters: ["glacier"],
        build: (base) => ({ ...base, glacier: true }),
      },
    ],
    fixed: [
      {
        name: "phone glacier",
        history: { width: 390, height: 410, left: 100, span: 1400, bottom: 810, glacier: true },
      },
    ],
  },
  reached: ({ glacier }) => [glacier ? "glacier" : "native"],
  model({ width, height, left, span, bottom, glacier }) {
    const nativeWidth = glacier ? 1616 : 2000,
      nativeHeight = glacier ? 1080 : 1333;
    const scale = (nativeWidth * span) / 2000 / width;
    return [
      (left * nativeWidth) / 2000,
      (bottom * nativeHeight) / 1333 - height * scale,
      width * scale,
      height * scale,
      0,
      width,
      height,
      left + span / 2,
      bottom - (height * scale * 1333) / nativeHeight / 2,
    ];
  },
  driver({ width, height, left, span, bottom, glacier }, observe) {
    const p = project(
      glacier ? { width: 1616, height: 1080 } : { width: 2000, height: 1333 },
      width,
      { x: left, H: height, span, bottom }
    );
    observe("frame", [
      p.sx,
      p.sy,
      p.sw,
      p.sh,
      p.toX(left),
      p.toX(left + span),
      p.toY(bottom),
      p.fromX(width / 2),
      p.fromY(height / 2),
    ]);
  },
  check(_, trace, expected) {
    const actual = trace[0].value as number[];
    if (
      actual.length === expected.length &&
      expected.every((value, i) => Math.abs(value - actual[i]) < 1e-7)
    )
      return pass;
    return differs("frame", "geometry", actual, expected) ?? pass;
  },
  calibrations: [
    {
      name: "stretch by one row",
      law: "geometry",
      history: { fixed: "phone glacier" },
      corrupt: ([frame]: readonly Observation[]) => {
        const values = [...(frame.value as number[])];
        values[3]++;
        return [{ ...frame, value: values }];
      },
    },
  ],
});

const sceneNames = [
  "cottage",
  "saxer",
  "steam",
  "evening",
  "water",
  "cliff",
  "sunlight",
  "glacier",
];
const scene = fc.constantFrom(null, ...sceneNames, "", "unknown", "__proto__", "constructor");
oracleProperty({
  id: "first-paint",
  owns: ["src/scripts/first-paint.ts#loadScene", "src/scripts/first-paint.ts#preparePage"],
  law: {
    statement:
      "Home prefers the URL, then history, then storage. Other pages use storage. Invalid scenes fall back to the cottage, and only explicit light or dark preferences override the system.",
    authority: "Home deep links, reading scene persistence and theme controls in Layout.astro",
    limits: "Does not test network priority, storage exceptions or Safari viewport behavior.",
  },
  histories: {
    ...campaigns,
    arbitrary: fc.record({
      cover: fc.boolean(),
      query: scene,
      prior: scene,
      stored: scene,
      theme: fc.constantFrom(null, "light", "dark", "auto"),
      dark: fc.boolean(),
    }),
    states: ["history", "stored"],
    constructed: [
      {
        name: "back to home",
        enters: ["history"],
        build: (base) => ({ ...base, cover: true, query: null, prior: "steam", stored: "water" }),
      },
      {
        name: "reading page",
        enters: ["stored"],
        build: (base) => ({ ...base, cover: false, query: "steam", stored: "water" }),
      },
    ],
    fixed: [
      {
        name: "shared link",
        history: {
          cover: true,
          query: "steam",
          prior: "cliff",
          stored: "water",
          theme: "light",
          dark: true,
        },
      },
      {
        name: "invalid link",
        history: {
          cover: true,
          query: "constructor",
          prior: "steam",
          stored: null,
          theme: "auto",
          dark: true,
        },
      },
    ],
  },
  reached({ cover, query, prior, stored }, trace) {
    const [selected] = trace[0].value as string[];
    if (cover && query === null && prior === selected && prior !== stored) return ["history"];
    if (!cover && selected === stored && query !== stored) return ["stored"];
    return [];
  },
  model({ cover, query, prior, stored, theme, dark }) {
    const candidates = cover ? [query, prior, stored] : [stored];
    const first = candidates.find((v) => v !== null);
    const selected = sceneNames.find((name) => name === first) ?? "cottage";
    const appearance = theme === "dark" || theme === "light" ? theme : dark ? "dark" : "light";
    return [selected, appearance];
  },
  driver({ cover, query, prior, stored, theme, dark }, observe) {
    const root = document.documentElement;
    const url = new URL("/", location.origin);
    if (query !== null) url.searchParams.set("scene", query);
    history.replaceState({ scene: prior }, "", url);
    sessionStorage.clear();
    localStorage.clear();
    if (stored !== null) sessionStorage.setItem("reading-scene", stored);
    if (theme !== null) localStorage.setItem("theme", theme);
    vi.stubGlobal("CSS", { supports: () => false });
    vi.stubGlobal("matchMedia", (media: string) => ({
      matches: media.includes("forced-colors") || dark,
    }));
    const listeners = vi.spyOn(window, "addEventListener").mockImplementation(() => {});
    try {
      delete root.dataset.scene;
      delete root.dataset.theme;
      preparePage();
      loadScene(Object.fromEntries(places.map(({ id }) => [id, ["green", "key"]])), cover);
      observe("paint", [root.dataset.scene, root.dataset.theme]);
    } finally {
      listeners.mockRestore();
      vi.unstubAllGlobals();
    }
  },
  check: (_, trace, expected) => differs("paint", "preferences", trace[0].value, expected) ?? pass,
  calibrations: [
    {
      name: "storage overrides shared URL",
      law: "preferences",
      history: { fixed: "shared link" },
      corrupt: () => [{ checkpoint: "paint", value: ["water", "light"] }],
    },
  ],
});
