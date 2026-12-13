// Reprint the five Ridgeline cards from the real, reduced-motion N5 views.
// Ordinary builds use the checked-in PNGs and never launch a browser.
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { author, read, root, esc, home } from "./story.mjs";
import { cards, size } from "./ridgeline.mjs";

const dist = join(root, "dist");
const site = new URL(home).hostname;
const work = await mkdtemp(join(tmpdir(), "nebela-share-"));
const browser = await chromium.launch();
const errors = [];
const page = await browser.newPage({
  viewport: size,
  deviceScaleFactor: 1,
  colorScheme: "dark",
  reducedMotion: "reduce",
});
page.on("pageerror", (error) => errors.push(error));
await page.route(/^https?:/, (request) => request.abort());
const base = pathToFileURL(dist + "/").href;
const entry = read("dist/index.html").replace(
  "<head>",
  () => '<head><base href="' + esc(base) + '">'
);
const styles = `
  .card { position:fixed;inset:0;box-sizing:border-box;overflow:hidden; color:#f8f6e8;
    font:440 32px/1.1 GSans,sans-serif; -webkit-font-smoothing:antialiased; }
  .card *{box-sizing:border-box}
  .card h1,.card p{margin:0;}
  .card .slug{font:400 34px/1 "Geist Pixel";letter-spacing:-.043em;font-variation-settings:"ELSH" 15;}
  .card h1{font:400 126px/.98 "Geist Pixel";letter-spacing:-.059em;font-variation-settings:"ELSH" 38;}
  .card.ridge{padding:55px 69px;}
  .ridge .slug{color:#b4edaf}
  .ridge h1{margin-top:42px}
  .ridge.blog h1{margin-top:32px;font-size:119px}
  .ridge.article h1{font-size:85px;line-height:1.03;margin-top:26px;max-width:1077px; text-wrap:balance;}
  .ridge .masthead{display:flex;align-items:center;justify-content:space-between;}
  .card .name{font:450 27px/1.1 GSans,sans-serif;letter-spacing:-.03em}
`;
function cover(item) {
  return `<main class="card ridge ${item.id}">
    <div class="masthead"><span class="slug">${site}</span>${item.id === "home" ? "" : `<span class="name">${esc(author)}</span>`}</div>
    <h1>${esc(item.headline)}</h1>
  </main>`;
}
async function compose(item) {
  // The exported ridge is the real reduced-motion print. The controls keep
  // their space for calculation of the crop but never appear on a card.
  // Fix the crop before the first layout so a fast image decode cannot
  // leave the previous viewport's landscape underneath the title.
  const crop =
    styles +
    `
    #draft #scroll .cover,#draft #scroll .cover .leaf.n5{
      height:${item.id === "article" ? 325 : 284}px!important;
      min-height:0!important;visibility:hidden!important;padding-block:0!important;
      grid-template-rows:44px 140px 44px!important;
    }
    #draft #scroll .cover .n5-roll{min-height:0!important;max-height:206px!important}
    #draft #halt,#draft .tip, #draft #suggest,#draft #inside,#draft #outside{display:none!important}
    #draft #scroll .vista{outline:none!important}
  `;
  const path = join(work, "ridge.html");
  await writeFile(
    path,
    entry.replace("</head>", () => "<style>" + crop + "</style></head>")
  );
  await page.goto(pathToFileURL(path).href + "?scene=" + item.scene);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector("#draft[data-place='" + item.scene + "'] #slope canvas");
  if (item.key !== "1") await page.locator(".vista").press(item.key);
  await page.evaluate((html) => document.body.insertAdjacentHTML("beforeend", html), cover(item));
  await page.waitForFunction(
    () =>
      document.querySelector("#slope canvas")?.width && document.querySelector("#passer .figure")
  );
  if (item.id === "article") {
    // Sit just above the valley, clear of the second line of the headline.
    await page.evaluate(() => {
      const paper = document.querySelector("#slope canvas");
      const actor = document.querySelector("#passer");
      const bounds = paper.getBoundingClientRect();
      const cx = 0.623,
        col = Math.floor(paper.width * cx);
      const ink = paper.getContext("2d").getImageData(col, 0, 1, paper.height).data;
      let y = 0;
      while (y < paper.height && ink[4 * y + 3] < 102) y++;
      const x = bounds.width * cx - actor.offsetWidth / 2;
      const top = (bounds.height * y) / paper.height - (actor.offsetWidth * 97) / 120;
      actor.style.setProperty("transform", "translate(" + x + "px," + top + "px)", "important");
    });
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const card = document.querySelector(".card"),
      title = card.querySelector("h1");
    const r = document.createRange();
    r.selectNodeContents(title);
    for (const box of r.getClientRects()) {
      if (box.left < 26 || box.right > 1174 || box.top < 42 || box.bottom > 602)
        throw Error("Title outside safe zone " + card.className);
    }
  });
  const image = join(work, item.id + ".png");
  await page.screenshot({ path: image, animations: "disabled", type: "png" });
  if (errors.length) throw errors[0];
}

try {
  for (const card of cards) await compose(card);
  // Only replace the approved exports once every card has rendered.
  for (const target of [join(root, "exports"), dist]) {
    await mkdir(join(target, "og/ridge"), { recursive: true });
    for (const { id, file } of cards) await copyFile(join(work, id + ".png"), join(target, file));
  }
  console.log("Reprinted", cards.length, "Ridgeline cards.");
} finally {
  await browser.close();
  await rm(work, { recursive: true });
}
