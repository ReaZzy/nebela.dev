import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { body, read, root, fontCSS, title, esc } from "./story.mjs";
import { track } from "./view.mjs";

const choices = [
  [
    "bottom",
    "Bottom margin",
    "Always visible",
    "A separate 44 px row keeps the full text width. Scrolling settles between lines.",
  ],
  [
    "inline",
    "Between paragraphs",
    "Quietest",
    "The walker appears between paragraphs as you scroll. Nothing stays pinned while you read.",
  ],
  [
    "side",
    "Side margin",
    "Full reading height",
    "The walker moves down the right margin. Lines are shorter, with no space taken at the bottom.",
  ],
];
const reader = read("edition/reader.css");
const landscape = reader.slice(
  reader.indexOf("#edition .cut {"),
  reader.indexOf("#edition .left .cut {")
);
const samples = choices
  .map(
    ([id, name, tag, description], i) => `
<section class="${id}">
<div class="caption"><div class="number">0${i + 1}</div><h2>${name}</h2><strong>${tag}</strong><p>${description}</p></div>
<div class="phone"><article tabindex="0" aria-label="${name} essay"></article></div>
</section>`
  )
  .join("");
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Walking progress · Reading layouts</title>
<style>
${fontCSS}
${landscape}
*{box-sizing:border-box}
body{margin:0;color:var(--foreground,CanvasText);font:14px/1.5 GSans,system-ui}
header{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:4px 0 15px}
header span{flex:1;min-width:160px}
button{color:inherit;background:transparent;font:inherit;cursor:pointer}
header button{border:1px solid var(--border,#8886);border-radius:20px;padding:5px 13px}
header button:hover{background:var(--secondary,#8882)}
#edition{--page:#fbfaf4;--type:#161d19;--fir:#06552e;--gray:#525252}
#edition.dark{--page:#141717;--type:#f4f3eb;--fir:#99e5ac;--gray:#bababa}
section{display:grid;grid-template-columns:minmax(0,390px) minmax(0,1fr);align-items:center;gap:clamp(16px,4vw,36px);padding:16px 0;border-top:1px solid var(--border,#8884)}
.caption{grid-column:2;grid-row:1}
.caption h2{font:520 21px/1.2 GSans,system-ui;letter-spacing:-.04em;margin:6px 0 10px}
.number{font:12px GMono,monospace;color:var(--muted-foreground,inherit)}
.caption strong{font-weight:550;font-size:13px;color:var(--foreground,inherit)}
.caption p{margin:4px 0 0;color:var(--muted-foreground,inherit);text-wrap:pretty}
.phone{height:308px;display:grid;grid-template-rows:minmax(0,1fr);background:var(--page);color:var(--type);border-radius:var(--radius,12px);overflow:hidden;position:relative;min-width:0}
article{min-width:0;min-height:0;overflow:auto;scrollbar-width:none;overflow-anchor:none;padding:0 18px;font:420 19px/1.53 NText,Georgia,serif;letter-spacing:-.004em;overflow-wrap:anywhere;outline-offset:-3px}
article::-webkit-scrollbar{display:none}
article p{margin:0 0 1em;text-wrap:pretty}
article h1,article h2,article h3,article h4{line-height:1.15;letter-spacing:-.03em}
article h1{font-size:1.8em;font-weight:470}
article h2,article h3,article h4{font-family:GSans,sans-serif;font-weight:540}
article h2{font-size:1.35em}
article h3{font-size:1.1em}
article a,article strong{color:var(--fir)}
article pre{white-space:pre-wrap;font:13px/1.6 GMono,monospace}
article figure{margin:1em 0}
article img,article svg{width:100%;height:auto}
article figcaption,.footnotes{font:14px/1.5 GSans,sans-serif}
article :is(ul,ol){padding-left:1.2em}
#edition:not(.dark) :is(.cut img,.sketch img){filter:brightness(.46)}
#edition:not(.dark) .cut .figure [stroke="#F3F0E7"]{stroke:#17281f}
#edition .cut img{opacity:.68}
#edition .cut .line{display:none}
#edition .cut .figure{filter:none}
#edition .walk{border:0;display:flex;align-items:center;justify-content:space-between;color:var(--gray);font:12px GMono,monospace;letter-spacing:-.03em;height:44px;padding:0 18px;touch-action:pan-y;flex-shrink:0;outline-offset:-2px}
#edition .walk .cut{width:104px!important}
.bottom .phone{grid-template-rows:minmax(0,1fr) 44px}
#edition .inline .walk{width:100%;justify-content:center;gap:12px;margin:-6px 0 13px}
.side .phone{grid-template-columns:minmax(0,1fr) 70px}
.side article{padding-right:7px}
.side aside{position:relative}
#edition .side .walk{position:absolute;flex-direction:column;justify-content:center;gap:5px;height:53px;width:66px;padding:0}
#edition .side .cut{width:62px!important;height:25px}
#edition .side .figure{width:12px}
#edition .side .walk .cut{width:62px!important}
@media(max-width:580px){section{display:flex;flex-direction:column;gap:10px;align-items:stretch}.phone{width:100%;max-width:390px;margin:auto}.caption h2{display:inline;font-size:19px}.number{display:inline;margin-right:8px}.caption strong{display:none}.caption p{font-size:13px}header{gap:7px}header button{padding:5px 10px}}
@media(prefers-reduced-motion:no-preference){.phone{transition:background-color .12s,color .12s}.walk:active{opacity:.72}}
</style>
<body><header><span>Scroll each essay to try it.</span><button id="reset">Reset</button><button id="theme">Dark</button></header>
<main id="edition">${samples}</main>
<template id="essay"><h1>${esc(title)}</h1>${body()}</template>
<template id="walking"><button type="button" class="walk" aria-label="Drag to change reading position">${track.replace(" hidden", "")}<span></span></button></template>
<script>
${read("edition/walker.js")}
const scene=${JSON.stringify(JSON.parse(read("edition/trails.json"))[1])};
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const resets=[...document.querySelectorAll(".phone")].map((phone,index)=>{
 const article=phone.querySelector("article");
 article.append(document.querySelector("#essay").content.cloneNode(true));
 for(const el of article.querySelectorAll("[id]"))el.id="sample"+index+"-"+el.id;
 for(const a of article.querySelectorAll('a[href^="#"]'))a.hash="sample"+index+"-"+a.hash.slice(1);
 const paragraphs=[...article.querySelectorAll(":scope > p")];
 const anchor=paragraphs.find(p=>p.textContent.startsWith("Writing a lot"));
 const walks=[];
 function add(host,before=null){
   const el=document.querySelector("#walking").content.firstElementChild.cloneNode(true);
   host.insertBefore(el,before);
   const cut=el.querySelector(".cut"), walker=createWalker(cut,()=>!reduced.matches);
   walker.useScene(scene);
   const label=el.lastElementChild;
   walks.push({el,walker,label});
   el.onpointerdown=e=>{el.setPointerCapture(e.pointerId)};
   el.onpointermove=e=>{
     if(!el.hasPointerCapture(e.pointerId))return;
     const r=cut.getBoundingClientRect();
     article.scrollTop=(e.clientX-r.left)/r.width*(article.scrollHeight-article.clientHeight);
   };
   el.onclick=e=>{if(e.detail===0)article.scrollBy(0,article.clientHeight*.8)};
 }
 if(index===1){
   const at=paragraphs.indexOf(anchor);
   paragraphs.forEach((p,i)=>{if((i-at)%3===0)add(article,p)});
 }else if(index===2){
   const rail=document.createElement("aside");phone.append(rail);add(rail);
 }else add(phone);
 function draw(){
   const t=Math.max(0,Math.min(1,article.scrollTop/(article.scrollHeight-article.clientHeight)));
   for(const {el,walker,label} of walks){

     walker.walk(t);
     label.textContent=Math.round(t*100)+"%";
     if(index===2)el.style.top=(phone.clientHeight-53)*t+"px";
   }
 }
 article.addEventListener("scroll",draw,{passive:true});
 // Settle at the gap between lines, only after the user stops scrolling.
 function alignLine(){
   if(index!==0 || article.scrollTop<18 || article.scrollHeight-article.clientHeight-article.scrollTop<18)return;
   const box=article.getBoundingClientRect();
   const p=paragraphs.find(el=>{const r=el.getBoundingClientRect();return r.top<box.bottom && r.bottom>box.bottom});
   if(!p)return;
   const r=p.getBoundingClientRect(),line=parseFloat(getComputedStyle(p).lineHeight);
   const count=(box.bottom-r.top)/line;
   const delta=(Math.round(count)-count)*line;
   if(Math.abs(delta)>1)article.scrollTop+=delta;
 }
 article.addEventListener("scrollend",alignLine);
 return ()=>{
   const baseline=index===1?anchor.previousElementSibling:anchor;
   article.scrollTop+=baseline.getBoundingClientRect().top-article.getBoundingClientRect().top-135;
   alignLine();draw();
 };
});
function reset(){resets.forEach(fn=>fn())}
document.querySelector("#reset").onclick=reset;
document.querySelector("#theme").onclick=e=>{e.target.textContent=document.querySelector("main").classList.toggle("dark")?"Light":"Dark"};
document.fonts.ready.then(reset);
window.addEventListener("resize",reset);
</script></body></html>`;
mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist/reading-options.html"), html);
