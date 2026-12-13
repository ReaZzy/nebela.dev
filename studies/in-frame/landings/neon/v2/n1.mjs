import { theme, arrow } from "../../kit.mjs";

const frames = Array.from({ length: 8 }, (_, i) => {
  const num = String(i + 1).padStart(2, "0");
  return `<button type="button" class="n1-slit" data-open data-pick="${i}">
    <img data-frame="${i}" alt="" />
    <span class="n1-idx" aria-hidden="true">${num}</span>
  </button>`;
}).join("");

export default {
  id: "n1",
  name: "Horizon",
  description: "Choose a narrow slice of a photograph to open it beside the latest post.",
  references: true,
  html: (post) => `
    <div class="n1">
      <div class="n1-bar">
        <button type="button" class="n1-id" data-character aria-label="Maksym Nebela · next character">
          <span class="n1-handle">Maksym</span> <span class="n1-name">Nebela</span>
        </button>
        <nav class="n1-nav" aria-label="Primary">
          <a href="#photos">Photos</a>
          <a href="#about">About</a>
          ${theme}
        </nav>
      </div>

      <div class="n1-stage">
        <section class="n1-essay" aria-label="Latest writing">
          <div class="n1-meta">
            <span class="n1-pip" aria-hidden="true"></span>
            <time datetime="${post.date}">${post.prettyDate}</time>
            <span class="n1-sep" aria-hidden="true">·</span>
            <span class="n1-min">${post.minutes} min read</span>
          </div>
          <h1 id="writingTitle" tabindex="-1"><a class="headline" href="${post.href}">${post.title}</a></h1>
          <p class="n1-desc">${post.description}</p>
          <div class="n1-foot">
            <a class="n1-all" href="blog.html" data-route="all-writing">
              <span>All writing</span>
              <span class="n1-rule" aria-hidden="true"></span>
              <span class="n1-arr" aria-hidden="true">${arrow}</span>
            </a>
          </div>
        </section>

        <section class="n1-optical" aria-label="Selected photographs">
          <div class="n1-opt-head">
            <span class="n1-num" data-number>01</span>
            <span class="n1-place" data-place-name>Ireland</span>
            <div class="n1-steps">
              <button type="button" class="n1-step" data-step="-1" aria-label="Previous photograph">
                <span class="n1-flip" aria-hidden="true">${arrow}</span>
              </button>
              <button type="button" class="n1-step" data-step="1" aria-label="Next photograph">
                <span aria-hidden="true">${arrow}</span>
              </button>
            </div>
          </div>
          <div class="n1-slits" data-swipe role="group" aria-label="Choose a photograph">
            ${frames}
          </div>
        </section>
      </div>
    </div>
  `,
  css: `
    & > .n1 {
      width: 100%;
      height: 100%;
      display: grid;
      grid-template-rows: auto minmax(0, 1fr);
      gap: clamp(12px, 3cqh, 28px);
      padding: clamp(12px, 2.8cqh, 26px) clamp(16px, 3.6cqw, 52px) clamp(10px, 2.2cqh, 22px);
      color: var(--text);
      font-family: GSans, Arial, sans-serif;
      overflow-wrap: anywhere;
      box-sizing: border-box;
      overflow: hidden;
    }

    & .n1-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: clamp(8px, 1.8cqh, 14px);
      border-bottom: 1px solid color-mix(in srgb, var(--text) 15%, transparent);
      min-height: 0;
    }
    & .n1-id {
      display: inline-flex;
      align-items: baseline;
      gap: .22em;
      min-height: 36px;
      font: 400 clamp(18px, 2.45cqw, 38px)/1 "Geist Pixel", GMono, monospace;
      letter-spacing: -.05em;
      white-space: nowrap;
    }
    & .n1-name {
      font: italic 400 1.15em/1 Michelangelus, GSans, sans-serif;
      color: var(--fresh);
      letter-spacing: -.04em;
      padding-right: .18em;
      transition: translate .18s ease;
    }
    & .n1-id:is(:hover, :focus-visible) .n1-name { translate: 4px 0 }
    & .n1-nav {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      width: auto;
      gap: clamp(12px, 2cqw, 26px);
      font: 450 clamp(12px, 1.1cqw, 13.5px)/1 GMono, monospace;
      letter-spacing: -0.02em;
      color: var(--dull);
      flex: none;
    }
    & .n1-nav a {
      min-height: 36px;
      display: inline-flex;
      align-items: center;
      white-space: nowrap;
      position: relative;
      transition: color 140ms ease;
    }
    & .n1-nav a::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: 6px;
      height: 1px;
      background: var(--fresh);
      transform: scaleX(0);
      transform-origin: left;
      transition: transform 170ms cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    & .n1-nav a:is(:hover, :focus-visible) {
      color: var(--text);
    }
    & .n1-nav a:is(:hover, :focus-visible)::after {
      transform: scaleX(1);
    }
    & .n1-nav .theme-toggle {
      min-width: 36px;
      min-height: 36px;
      display: inline-grid;
      place-items: center;
      color: var(--dull);
      transition: color 140ms ease;
    }
    & .n1-nav .theme-toggle:is(:hover, :focus-visible) {
      color: var(--fresh);
    }

    & .n1-stage {
      display: grid;
      grid-template-columns: minmax(0, 1.24fr) minmax(0, 1fr);
      gap: clamp(18px, 3.8cqw, 56px);
      align-items: stretch;
      min-height: 0;
    }

    & .n1-essay {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: clamp(10px, 2.6cqh, 22px);
      min-width: 0;
      min-height: 0;
      padding-left: clamp(12px, 1.6cqw, 22px);
      border-left: 2px solid color-mix(in srgb, var(--fresh) 45%, transparent);
    }
    & .n1-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 1;
      font-size: clamp(11px, 1.05cqw, 13px);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--dull);
    }
    & .n1-pip {
      width: 6px;
      height: 6px;
      background: var(--fresh);
      flex: none;
    }
    & .n1-sep {
      color: var(--fresh);
    }

    & #writingTitle {
      margin: 0;
      font-family: Michelangelus, GSans, sans-serif;
      font-weight: 400;
      font-size: clamp(1.85rem, min(6.25cqw, 15.75cqh), 7.5rem);
      line-height: 1.02;
      letter-spacing: -0.025em;
      text-wrap: balance;
      color: var(--text);
    }
    & #writingTitle .headline {
      display: block;
      width: fit-content;
      transition: color 150ms ease;
    }
    & #writingTitle .headline:is(:hover, :focus-visible) {
      color: var(--fresh);
    }

    & .n1-desc {
      margin: 0;
      max-width: 46ch;
      font: 420 clamp(13.5px, min(1.3cqw, 3.1cqh), 17px)/1.44 GSans, Arial, sans-serif;
      letter-spacing: -0.015em;
      color: var(--dull);
      text-wrap: pretty;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    & .n1-foot {
      margin-top: clamp(2px, 1cqh, 10px);
    }
    & .n1-all {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      width: min(100%, 340px);
      min-height: 40px;
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 1;
      font-size: clamp(12px, 1.45cqw, 20px);
      letter-spacing: -.005em;
      text-transform: uppercase;
      color: var(--text);
      transition: color 140ms ease;
    }
    & .n1-rule {
      flex: 1;
      height: 1px;
      background: color-mix(in srgb, var(--text) 24%, transparent);
      position: relative;
      overflow: hidden;
    }
    & .n1-rule::after {
      content: "";
      position: absolute;
      inset: 0;
      background: var(--fresh);
      transform: scaleX(0.22);
      transform-origin: left;
      transition: transform 200ms cubic-bezier(0.2, 0.85, 0.25, 1);
    }
    & .n1-arr {
      display: inline-flex;
      color: var(--fresh);
      transition: transform 180ms cubic-bezier(0.2, 0.85, 0.25, 1);
    }
    & .n1-all:is(:hover, :focus-visible) {
      color: var(--fresh);
    }
    & .n1-all:is(:hover, :focus-visible) .n1-rule::after {
      transform: scaleX(1);
    }
    & .n1-all:is(:hover, :focus-visible) .n1-arr {
      transform: translateX(4px);
    }

    & .n1-optical {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr);
      gap: clamp(8px, 1.8cqh, 14px);
      min-width: 0;
      min-height: 0;
      padding-block: clamp(4px, 1.4cqh, 14px);
    }
    & .n1-opt-head {
      display: flex;
      align-items: baseline;
      gap: 10px;
      min-width: 0;
    }
    & .n1-num {
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 40;
      font-size: clamp(24px, min(3cqw, 7cqh), 42px);
      line-height: 0.9;
      color: var(--fresh);
      flex: none;
    }
    & .n1-place {
      font-family: Michelangelus, GSans, sans-serif;
      font-style: italic;
      font-size: clamp(16px, min(1.8cqw, 4.2cqh), 24px);
      line-height: 1;
      color: var(--text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      padding-right: 0.16em;
      margin-right: auto;
    }
    & .n1-steps {
      display: flex;
      align-items: center;
      gap: 4px;
      flex: none;
    }
    & .n1-step {
      width: 34px;
      height: 34px;
      display: inline-grid;
      place-items: center;
      color: var(--dull);
      border-bottom: 1px solid color-mix(in srgb, var(--text) 18%, transparent);
      transition: color 140ms ease, border-color 140ms ease, transform 140ms ease;
    }
    & .n1-step:is(:hover, :focus-visible) {
      color: var(--fresh);
      border-color: var(--fresh);
    }
    & .n1-step:active {
      transform: scale(0.92);
    }
    & .n1-flip {
      display: inline-flex;
      transform: rotate(180deg);
    }

    & .n1-slits {
      display: flex;
      align-items: stretch;
      gap: clamp(3px, 0.45cqw, 6px);
      min-height: 0;
      height: 100%;
      width: 100%;
      touch-action: pan-y;
      pointer-events: auto;
    }
    & .n1-slit {
      position: relative;
      flex: 0.44 1 0;
      min-width: 0;
      height: 100%;
      overflow: hidden;
      background: color-mix(in srgb, var(--text) 8%, transparent);
      transition: flex-grow 230ms cubic-bezier(0.2, 0.82, 0.22, 1), filter 180ms ease;
      filter: saturate(0.65) brightness(0.8);
    }
    & .n1-slit::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 3px;
      background: var(--fresh);
      transform: scaleX(0);
      transform-origin: left;
      transition: transform 200ms cubic-bezier(0.2, 0.85, 0.25, 1);
    }
    & .n1-slit img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: calc(50% + var(--px, 0px)) 50%;
      transition: transform 240ms cubic-bezier(0.2, 0.82, 0.22, 1);
      pointer-events: none;
    }
    & .n1-idx {
      position: absolute;
      left: 5px;
      bottom: 6px;
      font: 500 10px/1 GMono, monospace;
      color: #f4f6f0;
      text-shadow: 0 1px 4px #060a08d0;
      opacity: 0;
      transition: opacity 160ms ease;
      pointer-events: none;
    }
    & .n1-slit:is(:hover, :focus-visible) {
      flex-grow: 1.08;
      filter: saturate(1) brightness(0.96);
    }
    & .n1-slit[aria-pressed="true"] {
      flex-grow: 5.8;
      filter: none;
    }
    & .n1-slit[aria-pressed="true"]::after {
      transform: scaleX(1);
    }
    & .n1-slit[aria-pressed="true"] .n1-idx {
      opacity: 1;
    }

    @container (max-width: 760px) {
      & > .n1 {
        gap: clamp(10px, 2.2cqh, 18px);
        padding: clamp(10px, 2cqh, 16px) clamp(14px, 4cqw, 20px) 8px;
      }
      & .n1-id {font-size:clamp(17px,5.25cqw,27px);min-height:32px}
      & .n1-nav {
        font-size:clamp(12px,3.35cqw,15px);
        width: auto;
        justify-content: flex-end;
        gap: 12px;
      }
      & .n1-stage {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: clamp(12px, 2.6cqh, 22px);
      }
      & .n1-essay {
        padding-left: 12px;
        gap: clamp(6px, 1.5cqh, 12px);
      }
      & #writingTitle {
        font-size: clamp(1.55rem, min(10.1cqw, 9.5cqh), 3rem);
      }
      & .n1-desc {
        font-size: clamp(12.5px, 3.6cqw, 14.5px);
      }
      & .n1-all {
        width: 100%;
        min-height: 34px;
      }
      & .n1-optical {
        padding-block: 0;
        gap: 6px;
      }
      & .n1-slit[aria-pressed="true"] {
        flex-grow: 5.2;
      }
    }

    @container (max-width: 760px) and (max-height: 410px) {
      & .n1-bar {gap:5px}
      & .n1-nav {gap:8px}
      & .n1-id {font-size:clamp(16px,4.9cqw,24px)}
      & .n1-desc {
        display: none;
      }
      & #writingTitle {
        font-size: clamp(1.38rem, 7.4cqw, 1.85rem);
      }
      & .n1-num {
        font-size: 20px;
      }
      & .n1-place {
        font-size: 15px;
      }
    }

    @container (max-height: 330px) {
      & > .n1 {
        gap: 8px;
        padding: 8px clamp(14px, 3cqw, 28px) 6px;
      }
      & .n1-bar {
        padding-bottom: 5px;
      }
      & .n1-desc {
        display: none;
      }
      & .n1-stage {
        grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr);
        gap: 18px;
      }
      & .n1-essay {
        gap: 6px;
        padding-left: 10px;
      }
      & #writingTitle {
        font-size: clamp(1.25rem, min(3.8cqw, 11.5cqh), 2rem);
      }
      & .n1-all {
        min-height: 28px;
        font-size: 11px;
      }
      & .n1-optical {
        padding-block: 0;
        gap: 4px;
      }
      & .n1-num {
        font-size: clamp(18px, 8cqh, 26px);
      }
      & .n1-place {
        font-size: 14px;
      }
      & .n1-step {
        width: 28px;
        height: 28px;
      }
    }

    @container (max-height: 330px) and (max-width: 640px) {
      & .n1-nav {
        gap: 10px;
        font-size: 11.5px;
      }
      & .n1-meta {
        font-size: 10px;
      }
    }

  `,
  js: `
    const slits = writing.querySelector(".n1-slits");
    if (slits && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      slits.addEventListener("pointermove", (e) => {
        if (writing.closest("#draft")?.classList.contains("paused")) return;
        const active = slits.querySelector('.n1-slit[aria-pressed="true"]');
        if (!active) return;
        const rect = active.getBoundingClientRect();
        if (!rect.width) return;
        const ratio = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
        active.style.setProperty("--px", (ratio * -12).toFixed(1) + "px");
      }, { signal });
      slits.addEventListener("pointerleave", () => {
        for (const el of slits.querySelectorAll(".n1-slit")) el.style.removeProperty("--px");
      }, { signal });
    }
  `,
};
