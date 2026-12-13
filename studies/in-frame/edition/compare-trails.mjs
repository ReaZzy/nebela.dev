import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { read, root, minutes, fontCSS } from "./story.mjs";
import { track, outline } from "./view.mjs";

const options = [
  ["badge", "Corner · percent", "The smallest option. A precise reading position."],
  ["clock", "Corner · time", "A little wider, with an estimate of time left."],
  ["open", "Open · percent", "The walker and percentage sit at opposite edges."],
  ["split", "Open · both", "The same footprint, with both numbers visible."],
];
const reader = read("edition/reader.css");
const landscape = reader.slice(
  reader.indexOf("#edition .cut {"),
  reader.indexOf("#edition .left .cut {")
);
const styles = read("edition/trail.css").replace(
  "@media screen and (max-width: 63.999rem)",
  "@media screen"
);
const examples = options
  .map(
    ([id, name, description], i) => `
<section><h3><span>0${i + 1}</span> ${name}</h3>
<div class="sample"><p>A few hours spent on a new button or dialog produces something tangible you can immediately show.</p>
<button type="button" class="mobile-trail" data-trail="${id}" aria-label="Play or pause walking">${track.replace(" hidden", "")}<span class="trail-label"></span></button>
</div><small>${description}</small></section>`
  )
  .join("");
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Walking progress</title>
<style>
${fontCSS}
${reader.slice(reader.indexOf("#edition summary {"), reader.indexOf("#edition .downloads {"))}
${read("edition/motion.css")}
${landscape}
${styles.replaceAll('#edition:has(.mobile-trail:not([hidden]):not([data-trail="open"]))::after', '#edition .sample:not(:has([data-trail="open"]))::after')}
body{margin:0;color:var(--foreground,CanvasText);font:14px/1.4 GSans,system-ui}
*{box-sizing:border-box}
#edition {--page:#141717;--fir:#99e5ac;--dim:#b3beb8;--type:#f4f3eb;--mono:GMono,monospace}
#edition.light {--page:#fbfaf4;--type:#161d19;--fir:#06552e;--dim:#435147}
#edition.light .cut img{filter:brightness(.48)}
#edition.light .cut .figure [stroke="#F3F0E7"]{stroke:#17281f}
#edition .sample {position:relative;transform:translateZ(0);isolation:isolate;overflow:hidden;height:180px;background:var(--page);color:var(--type);border-radius:var(--radius,12px);padding:16px}
#edition .sample p {font:420 18px/1.48 NText,Georgia,serif;letter-spacing:-.004em;margin:0}
header{display:flex;align-items:center;gap:12px;padding:4px 0 8px}
header button{border:1px solid var(--border,#8885);background:var(--secondary,transparent);color:inherit;border-radius:20px;cursor:pointer;font:inherit;min-height:34px;padding:0 12px}
#play{min-width:76px}
input{flex:1;min-width:45px;accent-color:var(--foreground,#6e917a);cursor:pointer}
output{width:4ch;font:13px GMono,monospace}
main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 14px;margin:12px 0}
h3{font-size:15px;font-weight:550;margin:0 0 8px}
h3 span,small{color:var(--muted-foreground,inherit);font-size:13px}
h3 span{font:12px GMono,monospace;margin-right:6px}
small{display:block;margin-top:7px}
#edition{--sans:GSans,system-ui;--tint:color-mix(in srgb,var(--dim) 25%,transparent)}
#edition .sample, #edition .demo{transition:background-color .14s,color .14s}
.demo {grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:14px;color:var(--dim);background:var(--page);border-radius:var(--radius,10px);padding:16px}
#edition .demo .outline{margin:0;max-width:270px}
.demo ol{margin:0;padding:0;list-style:none}
.demo a {text-decoration:none;color:inherit}
.demo summary{cursor:pointer}
.demo .outline >summary {pointer-events:none}
#edition .demo .outline >summary::after{display:none}
.demo p{font-size:14px;line-height:1.55;margin:6px 0 14px}
.demo strong{font:500 18px GSans;color:var(--type)}
.demo button{background:none;color:var(--fir);font:inherit;border:1px solid var(--tint);border-radius:8px;padding:8px 12px;cursor:pointer}
@media(max-width:580px){.demo{grid-template-columns:1fr}.demo .help{grid-row:1}}
@media(prefers-reduced-motion:reduce){#edition .sample,#edition .demo{transition:none}}
@media(max-width:580px){main{grid-template-columns:1fr}header{gap:6px}header button{padding:0 9px}}
</style>
<body><header><button id="play">Play</button><input id="seek" type="range" min="0" max="1000" value="430" aria-label="Reading progress"><output>43%</output><button id="theme">Light</button></header>
<main id="edition">${examples}
<div class="demo"><details class="outline" open><summary>Chapters</summary><nav><ol>${outline}</ol></nav></details>
<div class="help"><strong>Chapter motion</strong><p>Choose a chapter or use the arrows to try the 145 ms fold. The active chapter also follows the slider.</p><button id="next">Next chapter →</button></div></div></main>
<script>
${read("edition/walker.js")}
const scene=${JSON.stringify(JSON.parse(read("edition/trails.json"))[1])};
const seek=document.querySelector("input"), play=document.querySelector("#play"), theme=document.querySelector("#theme");
const links=[...document.querySelectorAll("nav > ol > li > a")];
const stops=[0,.1,.22,.71,.9];
let current=-1;
function choose(i){
 if(current===i)return;
 if(current>=0){const prev=links[current];prev.removeAttribute("aria-current");if(prev.nextElementSibling)prev.nextElementSibling.open=false}
 const link=links[i];link.setAttribute("aria-current","location");
 if(link.nextElementSibling)link.nextElementSibling.open=true;
 current=i;
}
function go(i){stop();seek.value=stops[i]*1000;draw()}
document.querySelector("#next").onclick=()=>go((current+1)%links.length);
document.querySelector("nav").onclick=e=>{
 const a=e.target.closest("a");if(!a)return;
 e.preventDefault();go(links.indexOf(a.closest("nav > ol > li").firstElementChild));
};
const views=[...document.querySelectorAll(".mobile-trail")].map(btn=>{
 const cut=btn.querySelector(".cut"), walker=createWalker(cut,()=>true);
 walker.useScene(scene);
 let x,drag;
 btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);x=e.clientX;drag=false};
 btn.onpointermove=e=>{
   if(!btn.hasPointerCapture(e.pointerId) || Math.abs(e.clientX-x)<3 && !drag)return;
   drag=true;stop();const rect=cut.getBoundingClientRect();seek.value=1000*(e.clientX-rect.left)/rect.width;draw();
 };
 btn.onclick=e=>{if(!drag||!e.detail)play.click()};
 return t=>{
  walker.walk(t);
  const remaining=Math.ceil((1-t)*${minutes});
  const time=remaining?remaining+" min left":"Done", pct=Math.round(t*100)+"%";
  const label=btn.querySelector(".trail-label");
  const text={clock:time,split:pct+" · "+time}[btn.dataset.trail]||pct;
  if(label.textContent!==text){
   label.textContent=text;
   if(!matchMedia("(prefers-reduced-motion: reduce)").matches) label.animate([{opacity:.87},{opacity:1}],105);
  }
 };
});
function draw(){const t=seek.value/1000;document.querySelector("output").textContent=Math.round(t*100)+"%";views.forEach(fn=>fn(t));choose(stops.findLastIndex(x=>x<=t))}
let frame;
function stop(){cancelAnimationFrame(frame);frame=0;play.textContent="Play"}
play.onclick=()=>{
 if(frame){stop();return}
 play.textContent="Pause";
 const start=performance.now(), from=seek.value>=999?0:Number(seek.value);
 function tick(now){seek.value=from+(now-start)/15;draw();if(seek.value>=1000)stop();else frame=requestAnimationFrame(tick)}
 frame=requestAnimationFrame(tick)
};
seek.oninput=()=>{stop();draw()};
theme.onclick=()=>{theme.textContent=document.querySelector("main").classList.toggle("light")?"Dark":"Light"};
draw();
</script></body></html>`;
writeFileSync(join(root, "dist/walking-progress.html"), html);
