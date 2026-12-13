import { places } from "../places.mjs";

// A small print of a different place is a destination. The current place
// gets a two-ink illustration instead. Each drawing uses a 48 × 28 pixel grid.
const drawings = {
  cottage: [
    "M0 19h4v-2h3v-1h5v-1h6v1h4v1h6v3h20v8H0Z M4 8h4V6h6v1h3v2H4Z M18 10h6v1h-6Z",
    "M0 24h7v-1h5v-2h9v-1h4v-6h-2v-2h2v-2h2V7h3v3h8v-2h2v2h1v2h2v2h-2v6h3v-1h4v9H0Z",
    "M27 15h12v5H27Z M27 12h3v1h-3Z M6 26h6v1H6Z M16 24h6v1h-6Z M39 23h6v1h-6Z",
    "M28 16h2v2h-2Z M32 16h3v5h-3Z M36 16h2v2h-2Z",
  ],
  saxer: [
    "M0 10h4v1h3v3h2v2h4v2h22v-4h5v-3h2V9h3V8h3v20H0Z M3 5h4V4h4v1h3v1H3Z",
    "M0 23h5v-2h3v-4h3v-4h2v-3h2V8h2V6h3v2h2v5h2v2h2v-5h2V8h2V5h3v2h1v4h2V9h2v2h2v6h2v4h6v7H0Z",
    "M15 10h2V8h2v2h-2v4h-2v2h-2v-3h2Z M28 11h2V8h2v3h-2v4h-2v3h-2v-2h1v-3h1Z M34 12h2v3h-2Z M0 23h8v-1h6v-2h5v1h-3v2h-5v2H0Z M19 26h6v-2h5v-2h4v-1h3v2h-4v2h-6v2h-8Z",
  ],
  steam: [
    "M0 13h8v-2h10v1h3v-2h4V9h4V7h3V5h4v1h3V4h5V3h4v25H0Z",
    "M0 23h4v-3h2v-2h6v1h3v3h4v2h7v-2h5v-2h5v-2h4v2h4v-3h4v11H0Z M37 14v-2h-2v-2h2V8h1V6h1v2h1v2h2v2h-2v2Z",
    "M9 16v-3H7v-3h2V9h4v1h-2v3h2v3Z M19 21v-3h-3v-4h3v-3h2V8h-3V6h6v2h2v4h-3v3h-2v3h3v3Z M28 19v-3h-2v-2h2v-2h4v2h-2v2h2v3Z M3 25h5v1H3Z M34 23h6v1h-6Z",
  ],
  evening: [
    "M0 15h10v-2h4v1h2v-2h4v1h2v2h4v-1h3v1h4v-2h3v1h4v-2h8v16H0Z M12 8h11v1H12Z M33 6h10v1H33Z",
    "M0 5h3v2h5v2h3v3h3v2h2v3h3v2h4v3h3v2h4v-2h3v-2h4v-2h3v-2h4v-3h4v15H0Z M26 5h5v1h1v1h1v4H23V7h1V6h2Z",
    "M1 10h3v1h2v2h2v3h2v2H8v-2H6v-2H4v-2H1Z M35 24h3v-2h3v-2h4v1h-3v2h-3v2h-4Z",
  ],
  water: [
    "M0 12h30v-1h3v-1h3V9h6v1h3v1h3v17H0Z",
    "M2 5h4v1h3v2h2V7h2V6h4v1h-3v2h-2v2h-2V9H8V8H6V7H2Z M17 14h4v1h1v3h6v2h-2v1h-6v-6h-3Z M29 16h4v1h1v4h6v1h-1v2h-6v-1h-1v-5h-3Z M2 22h7v1H2Z M8 18h5v1H8Z M39 15h5v1h-5Z",
    "M2 15h8v1H2Z M12 24h9v1h-9Z M23 22h5v1h-5Z M32 25h10v1H32Z M38 18h6v1h-6Z",
  ],
  cliff: [
    "M0 12h5v1h4v1h4v1h6v1h10v-2h7v-1h12v15H0Z M13 5h6v1h4v1H11V6h2Z",
    "M0 26h14v1H0Z M11 20h3v-3h1v-2h1v2h2v3h3v1h-2v1h-6v-1h-2Z M21 27h3v-3h2v-3h2v-4h3v-3h2v-2h3V9h3V6h2V4h2V2h3v1h2v25H21Z",
    "M31 19h2v-3h2v-2h2v-2h2V9h2V8h2v2h-1v2h-2v2h-2v2h-2v2h-3v2h-2Z M13 23h8v1h-8Z M3 19h4v1H3Z",
  ],
  sunlight: [
    "M0 10h8v2h7v-2h4V8h6v2h5v1h4v2h5v1h9v14H0Z M4 4h7v1h4v1H2V5h2Z M41 4h5v1h-5Z",
    "M0 12h5v1h6v2h6v2h6v2h9v1h5v-2h6v-1h5v11H0Z M33 6h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1V8h1V7h1Z",
    "M0 17h7v2h6v1h4v1h4v1h-7v-1H9v-1H5v-1H0Z M18 27v-1h4v-1h5v-1h4v-1h5v-1h5v1h-4v1h-4v1h-4v1h-4v1Z",
  ],
  glacier: [
    "M0 17h10v-3h4v-2h3v-2h3V8h2V6h3v2h4V7h3v2h2v3h5v2h9v14H0Z",
    "M0 0h8v3h2v6h1v7h2v4h4v2h2v3h5v1h2v-3h3v-3h3v-3h3v-4h2V9h2V5h2V2h4v2h3v24H0Z",
    "M2 2h3v4h2v4h1v5H6v-4H5V8H3V5H2Z M2 14h2v4h3v3h4v2H6v-2H4v-2H2Z M34 24h2v-4h2v-3h2v-5h2V8h2V5h1v5h-1v4h-2v4h-2v4h-2v3h-4Z M18 12h3V9h2v2h2v2h-3v-1h-1v2h-3Z",
  ],
};

export const smallPrints = (render) =>
  places
    .map((scene, i) => {
      const [far, near, light, detail] = drawings[scene.id];
      const crop =
        Math.round(scene.subject[0] / 20) + "% " + Math.round(scene.subject[1] / 13.33) + "%";
      const print = `<span class="miniature" aria-hidden="true">
      <img data-frame="${i}" style="object-position:${crop}" alt="">
      <svg viewBox="0 0 48 28" shape-rendering="crispEdges" preserveAspectRatio="none" fill="currentColor">
        <path opacity=".36" d="${far}"/><path d="${near}"/>
        <path fill="var(--print-paper)" d="${light}"/>
        ${detail ? `<path d="${detail}"/>` : ""}
      </svg></span>`;
      return render(i, String(i + 1).padStart(2, "0"), print, scene);
    })
    .join("");
