import { readFileSync, writeFileSync } from "node:fs";
import "../build.mjs";

const source = new URL("../dist/index.html", import.meta.url);
const controls = readFileSync(new URL("index.html", import.meta.url), "utf8");
const html = readFileSync(source, "utf8")
  .replace('<div class="photoBar">', () => controls + '<div class="photoBar">')
  .replace(
    "<body>",
    '<body><script>if(!location.hash)history.replaceState(null,"","#photos")</script>'
  );
writeFileSync(new URL("photos.html", source), html);
// Keep the existing footer preview link pointing at the selected design.
writeFileSync(new URL("footers.html", source), html.replace(controls, ""));
