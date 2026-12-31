import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { JSDOM } from "jsdom";
import { sourceFor, sources } from "../src/lib/readership.ts";
import worker, { type Env } from "../src/worker/index.ts";

const site = "https://nebela.dev";
const post = "the-last-console-log";
const day = new Date().toISOString().slice(0, 10);
const sample = { slug: post, event: "opens" };
function request(change: Record<string, unknown> = {}, origin = site) {
  const body = JSON.stringify({ ...sample, ...change });
  return new Request(site + "/api/read", {
    method: "POST",
    body,
    headers: {
      "Content-Type": "application/json",
      "Content-Length": String(Buffer.byteLength(body)),
      Origin: origin,
    },
  });
}

// Run the migration and production statements in SQLite, using D1's bind/batch surface.
function fixtures(seed = "") {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/0001_readership.sql", "utf8"));
  if (seed) db.exec(seed);
  db.exec(readFileSync("migrations/0002_daily_totals.sql", "utf8"));
  db.exec(readFileSync("migrations/0003_traffic_sources.sql", "utf8"));
  const env: Env = {
    ASSETS: {
      fetch: async () =>
        Response.json({
          items: [
            { url: site + "/blog/" + post + "/", title: "A <post>" },
            { url: site + "/blog/second/", title: "Second" },
          ],
        }),
    },
    READ_LIMIT: { limit: async () => ({ success: true }) },
    READINGS: {
      prepare: (sql: string) => ({
        bind: (...values: SQLInputValue[]) => ({
          run: () => db.prepare(sql).run(...values),
          all: () => db.prepare(sql).all(...values),
        }),
      }),
      batch: (statements: { all: () => unknown[] }[]) =>
        statements.map((s) => ({ results: s.all() })),
    } as unknown as Env["READINGS"],
  };
  return { db, env };
}
test("Migration merges old segments and keeps only the article, UTC day and counts", (t) => {
  const { db } =
    fixtures(`INSERT INTO readership(day, slug, source, country, seconds, opens, finished)
    VALUES ('2026-01-01', 'example', 'Direct', 'CZ', 12, 1, 0),
           ('2026-01-01', 'example', 'RSS', 'DE', 195, 2, 1)`);
  t.after(() => db.close());
  assert.deepEqual(
    db
      .prepare("SELECT * FROM readership")
      .all()
      .map((row) => ({ ...row })),
    [
      {
        day: "2026-01-01",
        slug: "example",
        opens: 3,
        started: 0,
        halfway: 0,
        finished: 1,
        pdf: 0,
        epub: 0,
        markdown: 0,
      },
    ]
  );
  assert.deepEqual(
    db
      .prepare("SELECT name FROM sqlite_schema WHERE type='table'")
      .all()
      .map((row) => row.name),
    ["readership", "traffic_sources"]
  );
});

test("Only predefined categories leave the page, even with arbitrary campaigns and referrers", () => {
  const url = new URL(site);
  assert.equal(sourceFor(url, ""), "Direct / unknown");
  assert.equal(sourceFor(url, site + "/blog/"), "Internal");
  assert.equal(sourceFor(url, "https://news.ycombinator.com/item?id=42"), "Hacker News");
  assert.equal(sourceFor(url, "https://www.linkedin.com/in/example"), "LinkedIn");
  assert.equal(sourceFor(url, "https://t.co/example"), "X");
  assert.equal(sourceFor(url, "https://old.reddit.com/private"), "Reddit");
  assert.equal(sourceFor(url, "https://notreddit.com/"), "Other");
  assert.equal(sourceFor(url, "https://github.com.private.example/"), "Other");
  url.searchParams.set("utm_source", "twitter");
  assert.equal(sourceFor(url, "https://private.example/"), "X");
  url.searchParams.set("utm_source", "name@example.com");
  assert.equal(sourceFor(url, ""), "Other");
});

test("Only opens enter separate source counts, with a five-open cutoff after filtering", async (t) => {
  const { env, db } = fixtures();
  t.after(() => db.close());
  const view = async (slug: string) => {
    const response = await worker.fetch(
      new Request("http://127.0.0.1:8787/stats?days=7&post=" + slug),
      { ...env, STATS_PREVIEW: "local" }
    );
    assert.equal(response.status, 200);
    return response.text();
  };
  const open = async (slug: string) => {
    assert.equal((await worker.fetch(request({ slug, source: "LinkedIn" }), env)).status, 204);
  };
  await Promise.all(Array.from({ length: 4 }, () => open(post)));
  await open("second");
  assert.equal((await worker.fetch(request({ event: "finished" }), env)).status, 204);
  db.exec(
    "INSERT INTO traffic_sources VALUES (date('now','-10 days'),'the-last-console-log','LinkedIn',3)"
  );
  assert.doesNotMatch(await view(post), /LinkedIn/);
  assert.match(await view(""), /LinkedIn<\/dt><dd>5 opens/);
  await open(post);
  assert.match(await view(post), /LinkedIn<\/dt><dd>5 opens/);
  assert.deepEqual(
    { ...db.prepare("SELECT * FROM traffic_sources WHERE day=? AND slug=?").get(day, post) },
    { day, slug: post, source: "LinkedIn", opens: 5 }
  );
  assert.deepEqual(
    { ...db.prepare("SELECT opens, finished FROM readership WHERE slug=?").get(post) },
    { opens: 5, finished: 1 }
  );
  const insert = db.prepare("INSERT INTO traffic_sources VALUES ('2026-01-01','test',?,1)");
  for (const source of sources) insert.run(source);
  assert.throws(() => insert.run("private.example"), /CHECK constraint/);
});

test("Privacy headers suppress writes and the rate limiter has no reader key", async (t) => {
  const { env, db } = fixtures();
  t.after(() => db.close());
  const keys: string[] = [];
  env.READ_LIMIT.limit = async ({ key }) => {
    keys.push(key);
    return { success: true };
  };
  await Promise.all(
    ["DNT", "Sec-GPC"].map(async (name) => {
      const req = request({ source: "LinkedIn" });
      req.headers.set(name, "1");
      assert.equal((await worker.fetch(req, env)).status, 204);
    })
  );
  assert.equal(db.prepare("SELECT count(*) AS n FROM readership").get()?.n, 0);
  await Promise.all(
    ["192.0.2.1", "192.0.2.2"].map(async (ip) => {
      const req = request();
      req.headers.set("CF-Connecting-IP", ip);
      req.headers.set("User-Agent", "test-agent");
      req.headers.set("Referer", site + "/?private");
      Object.assign(req, { cf: { country: "CZ" } });
      assert.equal((await worker.fetch(req, env)).status, 204);
    })
  );
  assert.equal(db.prepare("SELECT count(*) AS n FROM traffic_sources").get()?.n, 0);
  assert.deepEqual(keys, ["readership", "readership"]);
  assert.equal(db.prepare("SELECT opens FROM readership").get()?.opens, 2);
});

test("Invalid or cross-site events cannot update totals", async (t) => {
  const { env, db } = fixtures();
  t.after(() => db.close());
  const invalid = [
    { slug: "unpublished" },
    { event: "invalid" },
    { event: "time" },
    { source: "https://private.example" },
    { source: "LinkedIn", event: "halfway" },
    { source: "LinkedIn", event: "pdf" },
    { source: "LinkedIn", visitor: 42 },
    { country: "CZ" },
    { seconds: 0 },
    { day },
    { day: "2000-01-01" },
    { seconds: 1.5 },
    { seconds: -1 },
    { identifier: 1 },
    { seconds: 3601 },
  ];
  await Promise.all(
    invalid.map(async (change) => {
      assert.equal((await worker.fetch(request(change), env)).status, 400);
    })
  );
  assert.equal((await worker.fetch(request({}, "https://example.com"), env)).status, 403);
  env.READ_LIMIT.limit = async () => ({ success: false });
  assert.equal((await worker.fetch(request(), env)).status, 429);
  assert.equal(db.prepare("SELECT count(*) AS n FROM readership").get()?.n, 0);
});

test("Metrics accumulate in a daily bucket and filters isolate the selected post", async (t) => {
  const { env, db } = fixtures();
  t.after(() => db.close());
  const changes = ["opens", "started", "halfway", "finished", "markdown", "pdf", "epub", "opens"];
  await Promise.all(
    changes.map(async (event) => {
      assert.equal((await worker.fetch(request({ event }), env)).status, 204);
    })
  );
  assert.equal((await worker.fetch(request({ slug: "second" }), env)).status, 204);
  assert.equal(db.prepare("SELECT count(*) AS n FROM readership").get()?.n, 2);
  assert.deepEqual(
    { ...db.prepare("SELECT * FROM readership WHERE slug=?").get(post) },
    {
      day,
      slug: post,
      opens: 2,
      started: 1,
      halfway: 1,
      finished: 1,
      pdf: 1,
      epub: 1,
      markdown: 1,
    }
  );
  const response = await worker.fetch(
    new Request("http://127.0.0.1:8787/stats?days=7&post=" + post),
    { ...env, STATS_PREVIEW: "local" }
  );
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Cache-Control")!, /no-store/);
  const doc = new JSDOM(await response.text()).window.document;
  assert.equal(doc.querySelector(".metrics dd")?.textContent, "2");
  assert.match(doc.querySelector(".metrics")!.textContent, /50% of opens/);
  assert.equal(doc.querySelectorAll("rect.opens").length, 7);
  assert.equal(doc.querySelector("option:checked")?.textContent, "A <post>");
  assert.equal(doc.querySelector("post"), null);
  assert.doesNotMatch(doc.body.textContent, /countries|avg\. time/i);
});

test("Stats require a signed Access application token for this audience", async (t) => {
  const { env, db } = fixtures();
  t.after(() => db.close());
  const page = (jwt = "") =>
    new Request(site + "/stats", { headers: { "Cf-Access-Jwt-Assertion": jwt } });
  env.STATS_PREVIEW = "local";
  assert.equal((await worker.fetch(page(), env)).status, 403);
  env.ACCESS_TEAM = "test-team";
  env.ACCESS_AUD = "stats-app";
  assert.equal((await worker.fetch(page(), env)).status, 403);
  assert.equal((await worker.fetch(page("invalid"), env)).status, 403);
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  const issuer = "https://test-team.cloudflareaccess.com";
  t.mock.method(globalThis, "fetch", async (url: string | URL) => {
    assert.equal(String(url), issuer + "/cdn-cgi/access/certs");
    return Response.json({ keys: [{ ...jwk, kid: "test-key" }] });
  });
  const token = (aud: string, exp: string) =>
    new SignJWT({ type: "app", email: "test@example.com" })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setIssuer(issuer)
      .setAudience(aud)
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(privateKey);
  assert.equal((await worker.fetch(page(await token("other-app", "5m")), env)).status, 403);
  assert.equal((await worker.fetch(page(await token("stats-app", "-1m")), env)).status, 403);
  assert.equal((await worker.fetch(page(await token("stats-app", "5m")), env)).status, 200);
});
