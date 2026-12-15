import { readFile, writeFile } from "node:fs/promises";
import type { AstroIntegration } from "astro";

// Astro emits the entry scripts. Start their direct imports in the same
// round trip, without changing execution order or loading dynamic fallbacks.
export function modulePreloads(): AstroIntegration {
  const imports = new Map<string, string[]>();
  return {
    name: "module-preloads",
    hooks: {
      "astro:build:setup"({ updateConfig }) {
        updateConfig({
          plugins: [
            {
              name: "module-preloads",
              applyToEnvironment: ({ name }) => name === "client",
              generateBundle(_, bundle) {
                for (const chunk of Object.values(bundle)) {
                  if (chunk.type !== "chunk" || !chunk.isEntry || !chunk.imports.length) continue;
                  const files = chunk.imports.filter((name) => bundle[name]?.type === "chunk");
                  imports.set(chunk.fileName, files);
                }
              },
            },
          ],
        });
      },
      async "astro:build:done"({ assets }) {
        const pages = [...assets.values()].flat().filter((url) => url.pathname.endsWith(".html"));
        await Promise.all(
          pages.map(async (url) => {
            const html = await readFile(url, "utf8");
            const files = new Set<string>();
            for (const [entry, dependencies] of imports) {
              if (!html.includes(`src="/${entry}"`)) continue;
              for (const file of dependencies) {
                if (!html.includes(`href="/${file}"`)) files.add(file);
              }
            }
            if (!files.size) return;
            // WebKit can fetch modulepreloads even when scripting is disabled.
            const links = [...files]
              .map(
                (file) => `<link rel="modulepreload" href="/${file}" media="not (scripting: none)">`
              )
              .join("");
            await writeFile(url, html.replace("<script", links + "<script"));
          })
        );
      },
    },
  };
}
