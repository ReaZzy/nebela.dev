import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium, webkit } from "playwright-core";
import { host, serveBuild, settleType } from "./built-site.ts";

const article = host + "/blog/the-last-console-log/?utm_source=linkedin";
for (const engine of [chromium, webkit]) {
  test(
    engine.name() + " records an engaged read once and ignores idle time and note jumps",
    async (t) => {
      const browser = await engine.launch();
      t.after(() => browser.close());
      const page = await browser.newPage({ reducedMotion: "reduce" });
      page.setDefaultTimeout(5000);
      const errors = await serveBuild(page);
      await page.context().addCookies([{ name: "private", value: "sentinel", url: host }]);
      const events: { event: string; slug: string }[] = [];
      const headers: Promise<Record<string, string>>[] = [];
      page.on("request", (r) => {
        if (r.url() === host + "/api/read") {
          events.push(r.postDataJSON());
          headers.push(r.allHeaders());
        }
      });
      await page.clock.install();
      await page.goto(article);
      await settleType(page);
      await page.clock.fastForward(240000);
      await page.evaluate(() =>
        scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * 0.6)
      );
      await page.waitForFunction(
        () =>
          document.querySelector(".percent")!.textContent === "60%" ||
          document.querySelector(".percent")!.textContent === "59%"
      );
      await page.locator(".prose #ref-2").click();
      await page.waitForURL(article + "#note-2");
      await settleType(page);
      assert.deepEqual(
        events.map((e) => e.event),
        ["opens", "started", "halfway"]
      );

      const stayActive = async () => {
        await page.keyboard.press("Shift");
        await page.clock.fastForward(45000);
      };
      await stayActive();
      await stayActive();
      await stayActive();
      assert.ok(!events.some((e) => e.event === "finished"));
      await page.locator("#note-2 [role=doc-backlink]").click();
      await page.waitForURL(article + "#ref-2");
      await settleType(page);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await settleType(page);
      await stayActive();
      await page.evaluate(() => {
        window.dispatchEvent(new Event("pagehide"));
        window.dispatchEvent(new Event("pageshow"));
      });
      await settleType(page);
      assert.equal(events.filter((e) => e.event === "finished").length, 1);
      assert.equal(events.filter((e) => e.event === "opens").length, 1);

      assert.deepEqual(events, [
        { slug: "the-last-console-log", event: "opens", source: "LinkedIn" },
        ...["started", "halfway", "finished"].map((event) => ({
          slug: "the-last-console-log",
          event,
        })),
      ]);
      for (const h of await Promise.all(headers)) {
        assert.ok(!h.referer || h.referer === host + "/");
        assert.equal(h.cookie, undefined);
        assert.equal(h.origin, host);
      }
      const count = events.length;
      await page.addInitScript(() => {
        if (location.search === "?dnt")
          Object.defineProperty(navigator, "doNotTrack", { value: "1" });
        else Object.defineProperty(navigator, "globalPrivacyControl", { value: true });
      });
      await page.reload();
      await settleType(page);
      await page.goto(article.split("?")[0] + "?dnt");
      await settleType(page);
      assert.equal(events.length, count);
      assert.deepEqual(errors, []);
    }
  );
}
