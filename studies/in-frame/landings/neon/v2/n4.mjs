import { theme, arrow } from "../../kit.mjs";
import { smallPrints } from "../../miniatures.mjs";

const strip = smallPrints(
  (i, number, print) => `
  <button type="button" class="n4-frame" data-open data-pick="${i}">
    ${print}<span class="n4-code">${number}</span>
  </button>`
);

export default {
  id: "n4",
  name: "Contact sheet",
  description: "Swipe the pocket-sized contact sheet below the headline to move between places.",
  references: true,
  html: (post) => `
    <div class="n4">
      <div class="n4-head">
        <button type="button" class="n4-author" data-character>
          Maksym Nebela<span class="n4-orb" aria-hidden="true"></span>
        </button>
        <div class="n4-mid">
          <time datetime="${post.date}">${post.prettyDate}</time>
          <span class="n4-min">${post.minutes} min read</span>
        </div>
        <nav class="n4-nav" aria-label="Primary">
          <a class="n4-all" href="blog.html" data-route="all-writing">All writing ${arrow}</a>
          <a href="#photos">Photos</a>
          <a href="#about">About</a>
          ${theme}
        </nav>
      </div>
      <section class="n4-broadsheet" aria-label="Latest writing">
        <h1 id="writingTitle" tabindex="-1"><a class="headline" href="${post.href}">${post.title}</a></h1>
        <p class="n4-desc">${post.description}</p>
      </section>
      <section class="n4-sheet" aria-label="Contact sheet">
        <div class="n4-strip" data-swipe role="group" aria-label="Choose a landscape">
          ${strip}
          <span class="n4-cursor" aria-hidden="true"></span>
        </div>
        <div class="n4-caption">
          <button data-step="-1" aria-label="Previous landscape">${arrow}</button>
          <span class="n4-place" data-place-name aria-live="polite">Ireland</span>
          <button data-step="1" aria-label="Next landscape">${arrow}</button>
        </div>
      </section>
    </div>`,
  css: `
    & > .n4 {
      --pixel:"Geist Pixel",GMono,monospace;
      --display:Michelangelus,GSans,sans-serif;
      --rule:1px solid color-mix(in srgb,var(--text) 19%,transparent);
      width:min(82cqw,1380px);
      margin:auto;
      height:100%;
      box-sizing:border-box;
      display:grid;
      grid-template-rows:auto minmax(0,1fr) auto;
      padding-block:6.5cqh 8.5cqh;
      row-gap:clamp(12px,3.8cqh,29px);
    }
    & .n4-head {
      display:grid;
      grid-template-columns: 1fr auto 1fr;
      gap:12px;
      align-items:center;
      padding-bottom:2.6cqh;
      border-bottom:var(--rule);
    }
    & .n4-author {
      display:flex;align-items:baseline;gap:.45em;justify-self:start;
      font:700 clamp(19px,2.38cqw,38px)/1 var(--display);
      letter-spacing:-.042em;
      min-height:32px;white-space:nowrap;
      padding-top:.12em;
    }
    & .n4-orb {
      width:.205em;aspect-ratio:1;
      color:var(--fresh);
      border:1.5px solid currentColor;
      rotate:45deg;transition:rotate .2s,background-color .2s;
    }
    & .n4-author:is(:hover,:focus-visible) .n4-orb {rotate:135deg;background:currentColor}
    & .n4-mid {
      display:flex;align-items:center;
      gap:1.05em;color:var(--dull);
      font:400 clamp(12px,1.18cqw,18px)/1.2 var(--pixel);
      letter-spacing:.005em;white-space:nowrap;
    }
    & .n4-mid time {color:var(--fresh)}
    & .n4-nav {
      display:flex;align-items:center;justify-self:end;
      gap:clamp(12px,1.72cqw,30px);width:max-content;
      font:465 clamp(13px,1.12cqw,18px)/1 GSans,sans-serif;
      letter-spacing:-.015em;white-space:nowrap;
    }
    & .n4-nav a {display:inline-flex;align-items:center;min-height:34px}
    & .n4-nav .n4-all {
      gap:.28em;color:var(--fresh);
      font:italic 400 clamp(19px,2.1cqw,32px)/1.08 var(--display);
      letter-spacing:-.034em;
    }
    & .n4-all svg {width:.72em;transition:translate .17s}
    & .n4-all:hover svg {translate:4px 0}
    & .n4-nav .theme-toggle {width:32px;height:34px}
    & .n4-broadsheet {
      display:grid;
      grid-template-columns:minmax(0,3.05fr) minmax(0,1fr);
      align-items:center;
      gap:3cqw;
      min-height:0;
    }
    & #writingTitle {
      min-width:0;
      font:700 min(7.85cqw,20.5cqh,136px)/.99 var(--display);
      letter-spacing:-.05em;text-wrap:balance;
    }
    & #writingTitle .headline {
      display:block;width:fit-content;
      transition:color .16s ease;
    }
    & .n4-desc {
      font:420 clamp(14px,min(1.48cqw,3.95cqh),22px)/1.43 GSans,Arial,sans-serif;
      letter-spacing:-.024em;text-wrap:pretty;
      color:var(--dull);
      display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;
      border-left:var(--rule);padding-left:clamp(14px,1.8cqw,28px);
    }
    & .n4-sheet {
      --pitch:clamp(43px,min(6.32cqw,16cqh),91px);
      --gap:clamp(5px,.72cqw,12px);
      display:flex;
      justify-content:center;
      align-items:center;
      gap:clamp(18px,3.1cqw,48px);
    }
    & .n4-strip {
      position:relative;
      display:grid;
      grid-template-columns:repeat(8,var(--pitch));
    }
    & .n4-frame {
      min-width:0;
      display:grid;
      justify-items:center;
      align-items:center;
      align-content:start;
      padding-top:7px;
      row-gap:clamp(4px,1.2cqh,9px);
      color:var(--dull);
    }
    & .n4-frame .miniature {
      width:calc(100% - var(--gap));
      aspect-ratio:48/28;
      transition:translate .2s cubic-bezier(.15,.83,.3,1);
    }
    & .n4-code {
      font:400 clamp(11px,.99cqw,15px)/1 var(--pixel);
      letter-spacing:-.02em;
    }
    & .n4-cursor {
      position:absolute;
      width:var(--pitch);
      top:0;left:0;height:2px;
      background:linear-gradient(var(--fresh),var(--fresh)) center / calc(100% - var(--gap)) 100% no-repeat;
      pointer-events:none;
      transform:translateX(calc(var(--index,0) * 100%));
      transition:transform .28s cubic-bezier(.15,.83,.3,1);
    }
    & .n4-frame:is(:hover,:focus-visible) .miniature {translate:0 -3px}
    & .n4-frame[aria-pressed=true] {color:var(--fresh)}
    & .n4-frame[aria-pressed=true] .miniature {translate:0 -2px}
    & .n4-caption {
      display:flex;align-items:center;justify-content:space-between;
      width:clamp(166px,17.4cqw,285px);
      color:var(--fresh);
      padding-bottom:1.4cqh;
    }
    & .n4-place {
      font:italic 400 clamp(20px,2.22cqw,35px)/1.15 var(--display);
      letter-spacing:-.035em;white-space:nowrap;
    }
    & .n4-caption button {
      display:grid;place-items:center;
      width:clamp(32px,3.1cqw,44px);
      height:40px;
      color:var(--text);font-size:clamp(17px,1.5cqw,22px);
    }
    & .n4-caption button:hover {color:var(--fresh)}
    & .n4-caption [data-step="-1"] svg {rotate:180deg}
    @container (min-width:1050px) and (aspect-ratio>3.1) {
      & > .n4 {width:min(68cqw,1360px)}
    }
    @container (max-width:1070px) {
      & > .n4 {width:86cqw}
      & .n4-head {grid-template-columns:1fr auto auto;gap:4.5cqw;}
      & .n4-mid {font-size:12px}
      & .n4-nav {gap:1.65cqw}
      & .n4-broadsheet { grid-template-columns:minmax(0,2.7fr) minmax(0,1fr);gap:2.6cqw }
      & .n4-sheet {--pitch:6.05cqw;gap:2.5cqw}
    }
    @container ((max-width:760px) and (height>340px)) or (max-width:530px) {
      & > .n4 {width:89%;padding-block:5.7cqh 7cqh;row-gap:2cqh}
      & .n4-head {
        grid-template-columns: minmax(0,1fr) auto;
        padding-bottom:0;border-bottom:0;column-gap:4px;row-gap:3.2cqh;
      }
      & .n4-author {font-size:clamp(17px,5.25cqw,27px);min-height:26px}
      & .n4-orb {display:none}
      & .n4-nav {font-size:clamp(12px,3.2cqw,15px);gap:clamp(9px,2.6cqw,18px)}
      & .n4-nav .n4-all {font-size:clamp(16px,4.35cqw,22px)}
      & .n4-nav .theme-toggle {width:24px}
      & .n4-nav svg {width:17px}
      & .n4-mid {grid-column:1/-1;order:2;border-top:var(--rule);padding-top:3.2cqh;font-size:clamp(12px,3.35cqw,16px)}
      & .n4-broadsheet {grid-template-columns:minmax(0,1fr);align-content:center;gap:3.1cqh}
      & #writingTitle {font-size:min(12.4cqw,11.4cqh)}
      & .n4-desc {
        border:0;padding:0;
        font-size:clamp(14px,3.92cqw,18px);
        line-height:1.36;-webkit-line-clamp:2;
      }
      & .n4-sheet {
        flex-direction:column;gap:1.45cqh;
        --pitch:min(11.45cqw,14cqh,66px);--gap:clamp(4px,1.3cqw,7px);
      }
      & .n4-caption {padding:0;width:clamp(181px,50cqw,240px)}
      & .n4-place {font-size:clamp(21px,5.8cqw,29px)}
      & .n4-caption button {height:36px;width:40px}
      & .n4-code {font-size:11px}
    }
    @container (max-width:467px) and (max-height:426px) {
      & .n4-desc {display:none}
      & .n4-head {row-gap:2cqh}
      & .n4-mid {padding-top:2.6cqh}
    }
    @container (max-width:370px) {
      & .n4-head {column-gap:3px}
      & .n4-nav {gap:7px;font-size:11.5px}
      & .n4-nav .n4-all {font-size:14px}
      & .n4-author {font-size:16px}
    }
    @container (max-height:340px) and (width>530px) {
      & > .n4 {width:89%;padding-block:3.6cqh 6cqh;row-gap:2.7cqh}
      & .n4-head {grid-template-columns:1fr auto auto;gap:3cqw;padding-bottom:1.65cqh}
      & .n4-mid {font-size:11px}
      & .n4-min, & .n4-orb, & .n4-desc {display:none}
      & .n4-author {font-size:17px;min-height:24px}
      & .n4-nav {gap:1.8cqw;font-size:12px}
      & .n4-nav a {min-height:28px}
      & .n4-nav .n4-all {font-size:16px}
      & .n4-nav .theme-toggle {width:26px;height:29px}
      & .n4-broadsheet {grid-template-columns:minmax(0,1fr)}
      & #writingTitle {font-size:min(6.75cqw,18.5cqh);text-align:center}
      & #writingTitle .headline {margin:auto}
      & .n4-sheet {--pitch:min(6.3cqw,16cqh);--gap:4px;gap:2cqw}
      & .n4-caption {padding:0;width:143px}
      & .n4-place {font-size:18px}
      & .n4-caption button {width:25px;height:28px}
      & .n4-code {display:none}
    }
  `,
};
