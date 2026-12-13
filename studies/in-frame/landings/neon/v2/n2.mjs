import { theme, arrow } from "../../kit.mjs";

const ticks = Array.from(
  { length: 8 },
  (_, i) => `<button type="button" class="n2-tick" data-pick="${i}"></button>`
).join("");

export default {
  id: "n2",
  name: "Panorama",
  description: "Drag the scale to move between photographs, or tap either side of the panorama.",
  references: false,
  html: (post) => `
    <div class="n2">
      <aside class="n2-spine" aria-label="Identity and controls">
        <button type="button" class="n2-char" data-character aria-label="Maksym Nebela · next character" title="Next character">
          <span class="n2-glyph" aria-hidden="true"></span>
        </button>
        <div class="n2-brand">
          <span class="n2-mark">MAKSYM</span>
          <span class="n2-dot" aria-hidden="true"></span>
          <span class="n2-sub">NEBELA</span>
        </div>
        <div class="n2-theme">${theme}</div>
      </aside>

      <div class="n2-main">
        <div class="n2-top">
          <div class="n2-stamp">
            <time datetime="${post.date}">${post.prettyDate}</time>
            <span class="n2-bar" aria-hidden="true">/</span>
            <span>${post.minutes} MIN</span>
          </div>
          <nav class="n2-nav" aria-label="Primary">
            <a class="n2-all" href="blog.html" data-route="all-writing">All writing <span aria-hidden="true">${arrow}</span></a>
            <a href="#photos">Photos</a>
            <a href="#about">About</a>
          </nav>
        </div>

        <section class="n2-writing" aria-label="Latest writing">
          <h1 id="writingTitle" tabindex="-1"><a class="headline" href="${post.href}">${post.title}</a></h1>
          <p class="n2-excerpt">${post.excerpt}</p>
        </section>

        <section class="n2-film" aria-label="Selected photographs">
          <div class="n2-vernier">
            <div class="n2-readout">
              <span class="n2-num" data-number>01</span>
              <span class="n2-of" aria-hidden="true">/08</span>
              <span class="n2-place" data-place-name>Ireland</span>
            </div>
            <div class="n2-scrubber">
              <div class="n2-track" aria-hidden="true">
                <span class="n2-fill"></span>
              </div>
              <input type="range" class="n2-range" data-slide min="0" max="7" step="1" value="0" aria-label="Scrub photographs" />
              <div class="n2-ticks" role="group" aria-label="Select photograph">
                ${ticks}
              </div>
            </div>
          </div>

          <div class="n2-gate" data-swipe>
            <button type="button" class="n2-wing n2-prev" data-step="-1" aria-label="Previous photograph">
              <img data-photo="-1" alt="" />
              <span class="n2-wing-arr" aria-hidden="true">${arrow}</span>
            </button>
            <a class="n2-center" href="#photos">
              <img data-photo="0" data-alt alt="" />
              <span class="n2-reticle" aria-hidden="true"></span>
            </a>
            <button type="button" class="n2-wing n2-next" data-step="1" aria-label="Next photograph">
              <img data-photo="1" alt="" />
              <span class="n2-wing-arr" aria-hidden="true">${arrow}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  `,
  css: `
    & > .n2 {
      width: 100%;
      height: 100%;
      display: grid;
      grid-template-columns: clamp(46px, 5cqw, 64px) minmax(0, 1fr);
      color: var(--text);
      font-family: GSans, Arial, sans-serif;
      overflow-wrap: anywhere;
      box-sizing: border-box;
      overflow: hidden;
    }

    & .n2-spine {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: clamp(12px, 2.5cqh, 22px) 4px;
      --ink: var(--sheet);
      background-color: var(--fresh);
      min-height: 0;
    }
    & .n2-char {
      width: 36px;
      height: 36px;
      display: grid;
      place-items: center;
      color: var(--fresh);
    }
    & .n2-glyph {
      width: 10px;
      height: 10px;
      background: currentColor;
      box-shadow:
        6px 0 0 -2px color-mix(in srgb, var(--fresh) 45%, transparent),
        -6px 0 0 -2px color-mix(in srgb, var(--fresh) 45%, transparent),
        0 6px 0 -2px color-mix(in srgb, var(--fresh) 45%, transparent),
        0 -6px 0 -2px color-mix(in srgb, var(--fresh) 45%, transparent);
      transition: transform 190ms cubic-bezier(0.2, 0.85, 0.25, 1);
    }
    & .n2-char:is(:hover, :focus-visible) .n2-glyph {
      transform: rotate(45deg) scale(1.1);
    }
    & .n2-brand {
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      display: flex;
      align-items: center;
      gap: 10px;
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 1;
      font-size: clamp(13px, 1.4cqw, 20px);
      letter-spacing: 0.14em;
      color: var(--dull);
      user-select: none;
    }
    & .n2-mark {
      color: var(--text);
      font-variation-settings: "ELSH" 1;
    }
    & .n2-dot {
      width: 5px;
      height: 5px;
      background: var(--fresh);
      flex: none;
    }
    & .n2-theme .theme-toggle {
      width: 36px;
      height: 36px;
      display: grid;
      place-items: center;
      color: var(--dull);
      transition: color 140ms ease;
    }
    & .n2-spine :is(.n2-char,.n2-brand,.n2-mark,.theme-toggle) {color:var(--ink)}
    & .n2-spine .n2-dot {background:var(--ink)}
    & .n2-spine .n2-glyph {box-shadow:4px 0 0 -2px, -4px 0 0 -2px, 0 4px 0 -2px, 0 -4px 0 -2px}
    & .n2-spine .theme-toggle:is(:hover, :focus-visible) {
      background-color:color-mix(in srgb,var(--ink) 15%,transparent);
    }

    & .n2-main {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr) minmax(0, 0.92fr);
      gap: clamp(10px, 2.4cqh, 22px);
      padding: clamp(12px, 2.6cqh, 24px) clamp(16px, 3.6cqw, 48px) clamp(10px, 2cqh, 18px);
      min-width: 0;
      min-height: 0;
    }

    & .n2-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font: 450 clamp(11.5px, 1.05cqw, 13px)/1 GMono, monospace;
      letter-spacing: 0.02em;
      color: var(--dull);
    }
    & .n2-stamp {
      display: flex;
      align-items: center;
      gap: 8px;
      text-transform: uppercase;
      white-space: nowrap;
    }
    & .n2-bar {
      color: var(--fresh);
    }
    & .n2-nav {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      width: auto;
      gap: clamp(12px, 2.2cqw, 28px);
      flex: none;
    }
    & .n2-nav a {
      min-height: 34px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      transition: color 140ms ease;
    }
    & .n2-nav a:is(:hover, :focus-visible) {
      color: var(--text);
    }
    & .n2-nav .n2-all {
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 1;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--fresh);
      padding-bottom: 2px;
      border-bottom: 1px solid color-mix(in srgb, var(--fresh) 55%, transparent);
    }
    & .n2-nav .n2-all span {
      display: inline-flex;
      transition: transform 160ms cubic-bezier(0.2, 0.85, 0.25, 1);
    }
    & .n2-nav .n2-all:is(:hover, :focus-visible) span {
      transform: translateX(4px);
    }

    & .n2-writing {
      display: grid;
      grid-template-columns: minmax(0, 1.7fr) minmax(0, 0.85fr);
      gap: clamp(16px, 3cqw, 44px);
      align-items: center;
      padding-bottom: clamp(8px, 2cqh, 16px);
      border-bottom: 1px solid color-mix(in srgb, var(--text) 14%, transparent);
      min-height: 0;
    }
    & #writingTitle {
      margin: 0;
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 1;
      font-weight: 400;
      font-size: clamp(1.5rem, min(6.4cqw, 16cqh), 7rem);
      line-height: 1.03;
      letter-spacing: -0.02em;
      text-wrap: balance;
      color: var(--text);
      transition: font-variation-settings 200ms ease, color 150ms ease;
    }
    & #writingTitle .headline {
      display: block;
      width: fit-content;
      transition: color 150ms ease, font-variation-settings 200ms ease;
    }
    & #writingTitle .headline:is(:hover, :focus-visible) {
      color: var(--fresh);
      font-variation-settings: "ELSH" 20;
    }
    & .n2-excerpt {
      margin: 0;
      font: 420 clamp(12.5px, min(1.15cqw, 2.8cqh), 15px)/1.45 GSans, Arial, sans-serif;
      color: var(--dull);
      text-wrap: pretty;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
      padding-left: 14px;
      border-left: 1px solid color-mix(in srgb, var(--fresh) 45%, transparent);
    }

    & .n2-film {
      display: grid;
      grid-template-columns: minmax(190px, 0.72fr) minmax(0, 1.45fr);
      gap: clamp(16px, 3cqw, 40px);
      align-items: stretch;
      min-height: 0;
    }

    & .n2-vernier {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 10px;
      min-width: 0;
      padding-block: 2px;
    }
    & .n2-readout {
      display: flex;
      align-items: baseline;
      gap: 8px;
      flex-wrap: wrap;
    }
    & .n2-num {
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 80;
      font-size: clamp(26px, min(6.4cqw, 12cqh), 84px);
      line-height: 0.88;
      color: var(--fresh);
    }
    & .n2-of {
      font: 450 12px/1 GMono, monospace;
      color: var(--dull);
    }
    & .n2-place {
      flex-basis: 100%;
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 1;
      font-size: clamp(14px, min(2.3cqw, 5.2cqh), 32px);
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    & .n2-scrubber {
      position: relative;
      display: grid;
      gap: 6px;
      padding-top: 8px;
    }
    & .n2-track {
      position: relative;
      height: 2px;
      background: color-mix(in srgb, var(--text) 20%, transparent);
    }
    & .n2-fill {
      position: absolute;
      inset: 0 auto 0 0;
      width: calc(var(--progress, 0) * 100%);
      background: var(--fresh);
      transition: width 160ms cubic-bezier(0.2, 0.85, 0.25, 1);
    }
    & .n2-range {
      position: absolute;
      inset: 0 0 auto 0;
      width: 100%;
      height: 22px;
      margin: -2px 0 0;
      appearance: none;
      -webkit-appearance: none;
      background: transparent;
      cursor: ew-resize;
      pointer-events: auto;
      z-index: 2;
    }
    & .n2-range::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 10px;
      height: 16px;
      background: var(--fresh);
      border: 0;
      border-radius: 0;
      cursor: ew-resize;
    }
    & .n2-range::-moz-range-thumb {
      width: 10px;
      height: 16px;
      background: var(--fresh);
      border: 0;
      border-radius: 0;
      cursor: ew-resize;
    }
    & .n2-ticks {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
      gap: 4px;
      padding-top: 4px;
    }
    & .n2-tick {
      height: 24px;
      position: relative;
      display: grid;
      place-items: center;
    }
    & .n2-tick::before {
      content: "";
      width: 100%;
      height: 3px;
      background: color-mix(in srgb, var(--text) 22%, transparent);
      transition: background-color 140ms ease, height 140ms ease;
    }
    & .n2-tick:is(:hover, :focus-visible)::before {
      background: var(--text);
      height: 5px;
    }
    & .n2-tick[aria-pressed="true"]::before {
      background: var(--fresh);
      height: 6px;
    }

    & .n2-gate {
      display: grid;
      grid-template-columns: minmax(36px, 0.34fr) minmax(0, 1.9fr) minmax(36px, 0.34fr);
      gap: clamp(6px, 0.9cqw, 12px);
      align-items: stretch;
      min-height: 0;
      height: 100%;
      touch-action: pan-y;
      pointer-events: auto;
    }
    & .n2-wing {
      position: relative;
      overflow: hidden;
      min-width: 0;
      height: 100%;
      opacity: 0.42;
      filter: saturate(0.5);
      transition: opacity 160ms ease, filter 160ms ease;
    }
    & .n2-wing:is(:hover, :focus-visible) {
      opacity: 0.92;
      filter: none;
    }
    & .n2-wing img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
    }
    & .n2-wing-arr {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: #f4f6f0;
      filter: drop-shadow(0 1px 4px #060908d0);
      opacity: 0;
      transition: opacity 140ms ease, transform 160ms ease;
    }
    & .n2-prev .n2-wing-arr {
      transform: rotate(180deg);
    }
    & .n2-wing:is(:hover, :focus-visible) .n2-wing-arr {
      opacity: 1;
    }

    & .n2-center {
      position: relative;
      overflow: hidden;
      min-width: 0;
      height: 100%;
      padding: 6px;
    }
    & .n2-center img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
      transition: transform 240ms cubic-bezier(0.2, 0.85, 0.25, 1);
    }
    & .n2-reticle {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background:
        linear-gradient(var(--fresh), var(--fresh)) 0 0 / 12px 2px no-repeat,
        linear-gradient(var(--fresh), var(--fresh)) 0 0 / 2px 12px no-repeat,
        linear-gradient(var(--fresh), var(--fresh)) 100% 0 / 12px 2px no-repeat,
        linear-gradient(var(--fresh), var(--fresh)) 100% 0 / 2px 12px no-repeat,
        linear-gradient(var(--fresh), var(--fresh)) 0 100% / 12px 2px no-repeat,
        linear-gradient(var(--fresh), var(--fresh)) 0 100% / 2px 12px no-repeat,
        linear-gradient(var(--fresh), var(--fresh)) 100% 100% / 12px 2px no-repeat,
        linear-gradient(var(--fresh), var(--fresh)) 100% 100% / 2px 12px no-repeat;
    }

    @container (max-width: 760px) {
      & > .n2 {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
      }
      & .n2-spine {
        flex-direction: row;
        border-right: 0;
        border-bottom: 1px solid color-mix(in srgb, var(--text) 16%, transparent);
        padding: 8px 14px;
        gap: 10px;
      }
      & .n2-brand {
        writing-mode: horizontal-tb;
        transform: none;
        order: -1;
        margin-right: auto;
        font-size: 12px;
      }
      & .n2-main {
        grid-template-rows: auto auto minmax(0, 1fr);
        gap: clamp(10px, 2.2cqh, 16px);
        padding: 10px 14px 8px;
      }
      & .n2-writing {
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
        padding-bottom: 10px;
      }
      & #writingTitle {
        font-size: clamp(1.28rem, min(8.6cqw, 8.6cqh), 2.7rem);
      }
      & .n2-excerpt {
        padding-left: 10px;
        -webkit-line-clamp: 2;
        font-size: 12.5px;
      }
      & .n2-film {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: 8px;
      }
      & .n2-vernier {
        gap: 4px;
      }
      & .n2-readout {
        flex-wrap: nowrap;
        align-items: baseline;
      }
      & .n2-num {
        font-size: 24px;
      }
      & .n2-place {
        flex-basis: auto;
        margin-left: auto;
        font-size: 13px;
      }
      & .n2-gate {
        grid-template-columns: 32px minmax(0, 1fr) 32px;
        gap: 6px;
      }
    }

    @container (max-width: 760px) and (max-height: 410px) {
      & .n2-excerpt {
        display: none;
      }
      & .n2-top {
        flex-wrap: wrap;
        row-gap: 4px;
        font-size: 10.5px;
      }
      & .n2-nav {
        width: 100%;
        justify-content: space-between;
        gap: 10px;
      }
      & .n2-nav a {
        min-height: 24px;
      }
      & #writingTitle {
        font-size: clamp(1.12rem, 6.2cqw, 1.55rem);
      }
      & .n2-ticks {
        display: none;
      }
      & .n2-scrubber {
        padding-bottom: 6px;
      }
    }

    @container (max-height: 330px) {
      & > .n2 {
        grid-template-columns: 42px minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr);
      }
      & .n2-spine {
        flex-direction: column;
        border-bottom: 0;
        border-right: 1px solid color-mix(in srgb, var(--text) 16%, transparent);
        padding: 6px 2px;
      }
      & .n2-brand {
        writing-mode: vertical-rl;
        transform: rotate(180deg);
        order: 0;
        margin: 0;
        font-size: 10px;
        gap: 5px;
      }
      & .n2-sub,
      & .n2-dot {
        display: none;
      }
      & .n2-main {
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: 8px 18px;
        padding: 8px 16px 6px;
      }
      & .n2-top {
        grid-column: 1 / -1;
        font-size: 11px;
      }
      & .n2-writing {
        grid-template-columns: minmax(0, 1fr);
        align-items: center;
        border-bottom: 0;
        padding-bottom: 0;
      }
      & .n2-excerpt {
        display: none;
      }
      & #writingTitle {
        font-size: clamp(1.12rem, min(3.3cqw, 10cqh), 1.8rem);
      }
      & .n2-film {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr) auto;
        gap: 6px;
      }
      & .n2-gate {
        order: -1;
        grid-template-columns: 26px minmax(0, 1fr) 26px;
        gap: 5px;
      }
      & .n2-vernier {
        gap: 4px;
      }
      & .n2-readout {
        flex-wrap: nowrap;
      }
      & .n2-num {
        font-size: 18px;
      }
      & .n2-place {
        flex-basis: auto;
        margin-left: auto;
        font-size: 11.5px;
      }
      & .n2-ticks {
        display: none;
      }
      & .n2-scrubber {
        padding: 5px 0 6px;
      }
      & .n2-range {
        height: 18px;
        margin-top: -1px;
      }
      & .n2-range::-webkit-slider-thumb {
        height: 12px;
      }
      & .n2-range::-moz-range-thumb {
        height: 12px;
      }
      & .n2-center {
        padding: 4px;
      }
    }

    @container (max-height: 330px) and (max-width: 640px) {
      & .n2-nav {
        gap: 10px;
      }
      & .n2-stamp {
        font-size: 10px;
      }
    }

  `,
  js: `
    const center = writing.querySelector(".n2-center img");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (center) {
      writing.addEventListener("photochange", () => {
        if (reduced.matches || writing.closest("#draft")?.classList.contains("paused")) return;
        center.animate(
          [{ opacity: 0.68, transform: "scale(1.03)" }, { opacity: 1, transform: "scale(1)" }],
          { duration: 200, easing: "cubic-bezier(0.2, 0.85, 0.25, 1)" }
        );
      }, { signal });
    }
  `,
};
