import { theme, arrow } from "../../kit.mjs";

const dots = Array.from({ length: 8 }, (_, i) => {
  const num = String(i + 1).padStart(2, "0");
  return `<button type="button" class="n3-dot" data-pick="${i}">
    <span aria-hidden="true">${num}</span>
  </button>`;
}).join("");

export default {
  id: "n3",
  name: "Proof stack",
  description: "Swipe the stack or pick a number. The front print opens full size.",
  references: false,
  html: (post) => `
    <div class="n3">
      <section class="n3-deck-col" aria-label="Selected photographs">
        <div class="n3-deck-head">
          <span class="n3-ghost-num" data-number aria-hidden="true">01</span>
          <div class="n3-place-row">
            <span class="n3-place-pin" aria-hidden="true"></span>
            <span class="n3-place" data-place-name>Ireland</span>
          </div>
        </div>

        <div class="n3-stack" data-swipe>
          <span class="n3-card n3-back-prev">
            <img data-photo="-1" alt="" />
          </span>
          <span class="n3-card n3-back-next">
            <img data-photo="1" alt="" />
          </span>
          <a class="n3-card n3-front" href="#photos">
            <img data-photo="0" data-alt alt="" />
            <span class="n3-staple" aria-hidden="true"></span>
          </a>
          <button type="button" class="n3-edge" data-step="-1" aria-label="Previous photograph">${arrow}</button>
          <button type="button" class="n3-edge" data-step="1" aria-label="Next photograph">${arrow}</button>
        </div>

        <div class="n3-matrix" role="group" aria-label="Choose a photograph">
          ${dots}
        </div>
      </section>

      <section class="n3-copy-col" aria-label="Latest writing and navigation">
        <div class="n3-top">
          <div class="n3-who">
            <span class="n3-given">Maksym</span>
            <button type="button" class="n3-char" data-character aria-label="Maksym Nebela · next character" title="Next character">
              <span class="n3-tri" aria-hidden="true"></span>
              <span>Nebela</span>
            </button>
          </div>
          <nav class="n3-nav" aria-label="Primary">
            <a href="#photos">Photos</a>
            <a href="#about">About</a>
            ${theme}
          </nav>
        </div>

        <div class="n3-essay">
          <div class="n3-meta">
            <time datetime="${post.date}">${post.prettyDate}</time>
            <span class="n3-sep" aria-hidden="true">//</span>
            <span>${post.minutes} min</span>
          </div>
          <h1 id="writingTitle" tabindex="-1"><a class="headline" href="${post.href}">${post.title}</a></h1>
          <p class="n3-desc">${post.description}</p>
        </div>

        <div class="n3-portal-row">
          <span class="n3-lead-line" aria-hidden="true"></span>
          <a class="n3-all" href="blog.html" data-route="all-writing">
            <span class="n3-all-txt">All writing</span>
            <span class="n3-all-arr" aria-hidden="true">${arrow}</span>
          </a>
        </div>
      </section>
    </div>
  `,
  css: `
    & > .n3 {
      width: 100%;
      height: 100%;
      display: grid;
      grid-template-columns: minmax(0, 0.88fr) minmax(0, 1.15fr);
      gap: clamp(20px, 4.4cqw, 64px);
      padding: clamp(14px, 3cqh, 28px) clamp(16px, 3.8cqw, 56px) clamp(10px, 2.2cqh, 22px);
      color: var(--text);
      font-family: GSans, Arial, sans-serif;
      overflow-wrap: anywhere;
      box-sizing: border-box;
      overflow: hidden;
    }

    & .n3-deck-col {
      position: relative;
      display: grid;
      grid-template-rows: auto minmax(0, 1fr) auto;
      gap: clamp(8px, 2cqh, 16px);
      min-width: 0;
      min-height: 0;
    }
    & .n3-deck-head {
      position: relative;
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      min-height: 0;
    }
    & .n3-ghost-num {
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 80;
      font-size: clamp(34px, min(5.4cqw, 12cqh), 74px);
      line-height: 0.82;
      color: color-mix(in srgb, var(--text) 26%, transparent);
      letter-spacing: -0.02em;
      user-select: none;
    }
    & .n3-place-row {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }
    & .n3-place-pin {
      width: 6px;
      height: 6px;
      background: var(--fresh);
      border-radius: 50%;
      flex: none;
    }
    & .n3-place {
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 1;
      font-size: clamp(12.5px, 1.3cqw, 16px);
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--fresh);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    & .n3-stack {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 0;
      display: grid;
      place-items: center;
      padding: clamp(6px, 2cqh, 16px) clamp(12px, 2.6cqw, 28px);
      touch-action: pan-y;
      pointer-events: auto;
    }
    & .n3-card {
      position: absolute;
      width: min(82%, calc(100% - 36px));
      height: min(88%, calc(100% - 16px));
      aspect-ratio: 3 / 2;
      max-height: 100%;
      overflow: hidden;
      box-shadow: 0 10px 28px -12px #050a0760;
      transition: transform 220ms cubic-bezier(0.2, 0.84, 0.24, 1), filter 180ms ease, opacity 180ms ease;
    }
    & .n3-card img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
    }
    & .n3-back-prev {
      z-index: 1;
      transform: translate(-9%, -5%) rotate(-6.5deg) scale(0.92);
      filter: saturate(0.62) brightness(0.76);
      opacity: 0.86;
    }
    & .n3-back-next {
      z-index: 2;
      transform: translate(9%, 5%) rotate(5.8deg) scale(0.93);
      filter: saturate(0.68) brightness(0.8);
      opacity: 0.9;
    }
    & .n3-stack:has([data-step="-1"]:is(:hover, :focus-visible)) .n3-back-prev {
      transform: translate(-14%, -7%) rotate(-8.5deg) scale(0.96);
      filter: none;
      opacity: 1;
    }
    & .n3-stack:has([data-step="1"]:is(:hover, :focus-visible)) .n3-back-next {
      transform: translate(14%, 7%) rotate(7.5deg) scale(0.96);
      filter: none;
      opacity: 1;
    }
    & .n3-front {
      position: relative;
      z-index: 3;
      transform: rotate(-1.1deg);
      cursor: zoom-in;
    }
    & .n3-edge {
      position:absolute;
      z-index:4;
      display:grid;
      place-items:center;
      inset:18% auto;
      width:clamp(30px,12%,72px);
      color:var(--text);
    }
    & .n3-edge svg {box-sizing:content-box; padding:6px; background:var(--sheet); border-radius:50%;box-shadow:0 2px 6px #1318141f}
    & .n3-edge[data-step="-1"] {left:0;rotate:180deg}
    & .n3-edge[data-step="1"] {right:0}
    & .n3-edge:is(:hover,:focus-visible) svg {color:var(--sheet);background:var(--fresh)}
    & .n3-edge:active svg {scale:.92}
    & .n3-stack:hover .n3-front {
      transform: rotate(0deg) scale(1.015);
    }
    & .n3-staple {
      position: absolute;
      top: 0;
      left: 0;
      width: 24px;
      height: 4px;
      background: var(--fresh);
    }

    & .n3-matrix {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
      gap: 4px;
    }
    & .n3-dot {
      min-height: 28px;
      display: grid;
      place-items: center;
      font: 500 10.5px/1 GMono, monospace;
      color: var(--dull);
      border-top: 2px solid color-mix(in srgb, var(--text) 16%, transparent);
      transition: color 140ms ease, border-color 140ms ease;
    }
    & .n3-dot:is(:hover, :focus-visible) {
      color: var(--text);
      border-color: var(--text);
    }
    & .n3-dot[aria-pressed="true"] {
      color: var(--fresh);
      border-top-width: 3px;
      border-color: var(--fresh);
      font-weight: 700;
    }

    & .n3-copy-col {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr) auto;
      gap: clamp(10px, 2.4cqh, 24px);
      min-width: 0;
      min-height: 0;
    }
    & .n3-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-bottom: clamp(6px, 1.5cqh, 12px);
      border-bottom: 1px solid color-mix(in srgb, var(--text) 14%, transparent);
    }
    & .n3-who {
      display: flex;
      align-items: center;
      gap: 5px;
      min-width: 0;
    }
    & .n3-given {
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 1;
      font-size: clamp(16px, 2.2cqw, 34px);
      letter-spacing: -.055em;
      color: var(--text);
      white-space: nowrap;
    }
    & .n3-char {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 32px;
      padding: 4px 0;
      font: 400 clamp(16px, 2.2cqw, 34px)/1 "Geist Pixel",GMono,monospace;
      letter-spacing:-.055em;
      color: var(--dull);
      white-space: nowrap;
      flex: none;
      transition: color 140ms ease;
    }
    & .n3-char:is(:hover, :focus-visible) {
      color: var(--fresh);
    }
    & .n3-tri {
      width: 0;
      height: 0;
      border-left: 5px solid transparent;
      border-right: 5px solid transparent;
      border-bottom: 8px solid var(--fresh);
      transition: transform 180ms cubic-bezier(0.2, 0.85, 0.25, 1);
    }
    & .n3-char:is(:hover, :active) .n3-tri {
      transform: rotate(180deg);
    }
    & .n3-nav {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      width: auto;
      gap: clamp(12px, 1.8cqw, 22px);
      font: 450 clamp(12px, 1.1cqw, 13.5px)/1 GMono, monospace;
      color: var(--dull);
      flex: none;
    }
    & .n3-nav a {
      min-height: 34px;
      display: inline-flex;
      align-items: center;
      white-space: nowrap;
      transition: color 140ms ease;
    }
    & .n3-nav a:is(:hover, :focus-visible) {
      color: var(--fresh);
    }
    & .n3-nav .theme-toggle {
      width: 34px;
      height: 34px;
      display: grid;
      place-items: center;
      color: var(--dull);
      transition: color 140ms ease;
    }
    & .n3-nav .theme-toggle:is(:hover, :focus-visible) {
      color: var(--fresh);
    }

    & .n3-essay {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: clamp(8px, 2.4cqh, 20px);
      min-height: 0;
    }
    & .n3-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      font: 450 clamp(11px, 1cqw, 12.5px)/1 GMono, monospace;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--dull);
    }
    & .n3-sep {
      color: var(--fresh);
    }
    & #writingTitle {
      margin: 0;
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 20;
      font-weight: 400;
      font-size: clamp(1.48rem, min(5.65cqw, 14.5cqh), 6.5rem);
      line-height: 1.05;
      letter-spacing: -0.02em;
      text-wrap: balance;
      color: var(--text);
    }
    & #writingTitle .headline {
      display: block;
      width: fit-content;
      transition: color 150ms ease, font-variation-settings 200ms ease;
    }
    & #writingTitle .headline:is(:hover, :focus-visible) {
      color: var(--fresh);
      font-variation-settings: "ELSH" 1;
    }
    & .n3-desc {
      margin: 0;
      max-width: 44ch;
      font: 420 clamp(13px, min(1.25cqw, 3cqh), 16px)/1.44 GSans, Arial, sans-serif;
      color: var(--dull);
      text-wrap: pretty;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    & .n3-portal-row {
      display: flex;
      align-items: center;
      gap: clamp(12px, 2cqw, 24px);
    }
    & .n3-lead-line {
      flex: 1;
      height: 1px;
      background: color-mix(in srgb, var(--text) 18%, transparent);
    }
    & .n3-all {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-height: 40px;
      font-family: "Geist Pixel", GMono, monospace;
      font-variation-settings: "ELSH" 1;
      font-size: clamp(14px, min(1.8cqw, 4.6cqh), 25px);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--text);
      transition: color 150ms ease;
    }
    & .n3-all-arr {
      display: inline-flex;
      color: var(--fresh);
      transition: transform 180ms cubic-bezier(0.2, 0.85, 0.25, 1);
    }
    & .n3-all:is(:hover, :focus-visible) {
      color: var(--fresh);
    }
    & .n3-all:is(:hover, :focus-visible) .n3-all-arr {
      transform: translateX(5px);
    }

    @container (max-width: 760px) {
      & > .n3 {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: clamp(10px, 2.2cqh, 18px);
        padding: 10px 14px 8px;
      }
      & .n3-copy-col {
        order: -1;
        grid-template-rows: auto auto auto;
        gap: clamp(8px, 1.8cqh, 14px);
      }
      & .n3-nav {
        width: auto;
        justify-content: flex-end;
        gap: 12px;
      }
      & .n3-essay {
        gap: 6px;
      }
      & #writingTitle {
        font-size: clamp(1.22rem, min(8.5cqw, 8cqh), 2.5rem);
      }
      & .n3-desc {
        font-size: 12.5px;
      }
      & .n3-portal-row {
        gap: 10px;
      }
      & .n3-all {
        min-height: 30px;
        font-size: 12.5px;
      }
      & .n3-deck-col {
        grid-template-rows: auto minmax(0, 1fr) auto;
        gap: 6px;
      }
      & .n3-ghost-num {
        font-size: clamp(24px, 7cqw, 34px);
      }
      & .n3-stack {
        padding: 6px 22px;
      }
      & .n3-card {
        width: min(74%, 250px);
        height: min(88%, calc(100% - 8px));
      }
      & .n3-dot {
        min-height: 24px;
        font-size: 10px;
      }
    }

    @container (max-width: 760px) and (max-height: 410px) {
      & .n3-desc {
        display: none;
      }
      & .n3-nav {gap:8px;font-size:11px}
      & .n3-nav .theme-toggle {width:32px;min-width:32px}
      & #writingTitle {
        font-size: clamp(1.1rem, 6cqw, 1.5rem);
      }
      & .n3-deck-head {
        align-items: center;
      }
      & .n3-ghost-num {
        font-size: 20px;
      }
      & .n3-dot span {
        display: none;
      }
      & .n3-dot {
        min-height: 24px;
        border-top-width: 3px;
      }
    }

    @container (max-height: 330px) {
      & > .n3 {
        grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr);
        grid-template-rows: minmax(0, 1fr);
        gap: 18px;
        padding: 8px clamp(14px, 3cqw, 26px) 6px;
      }
      & .n3-copy-col {
        order: 0;
        grid-template-rows: auto minmax(0, 1fr) auto;
        gap: 6px;
      }
      & .n3-top {
        padding-bottom: 4px;
      }
      & .n3-desc {
        display: none;
      }
      & #writingTitle {
        font-size: clamp(1.1rem, min(3.3cqw, 10cqh), 1.8rem);
      }
      & .n3-all {
        min-height: 28px;
        font-size: 12px;
      }
      & .n3-deck-col {
        gap: 4px;
      }
      & .n3-ghost-num {
        font-size: 20px;
      }
      & .n3-place {
        font-size: 11px;
      }
      & .n3-stack {
        padding: 4px 16px;
      }
      & .n3-card {
        width: min(76%, 220px);
        height: min(88%, calc(100% - 6px));
      }
      & .n3-dot {
        min-height: 18px;
        font-size: 9.5px;
      }
    }

    @container (max-height: 330px) and (max-width: 640px) {
      & .n3-nav {gap:8px;font-size:11px}
      & .n3-nav .theme-toggle {width:32px;min-width:32px}
      & .n3-nav {
        gap: 10px;
        font-size: 11px;
      }
      & .n3-dot span {
        display: none;
      }
    }

  `,
  js: `
    const front = writing.querySelector(".n3-front");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (front) {
      writing.addEventListener("photochange", (e) => {
        if (reduced.matches || writing.closest("#draft")?.classList.contains("paused")) return;
        const dir = e.detail?.direction || 1;
        front.animate(
          [
            { transform: "translate(" + (dir * 16) + "px, 4px) rotate(" + (dir * 3.5) + "deg) scale(0.96)", opacity: 0.72 },
            { transform: "rotate(-1.1deg) scale(1)", opacity: 1 }
          ],
          { duration: 220, easing: "cubic-bezier(0.2, 0.85, 0.25, 1)" }
        );
      }, { signal });
    }
  `,
};
