import type { D1Database } from "@cloudflare/workers-types";

import { events as metrics } from "../lib/readership.ts";

type Counts = Record<(typeof metrics)[number], number>;
type Row = Counts & { label: string };
const number = new Intl.NumberFormat("en-US");
const fmt = (value: number) => number.format(value);
const pct = (value: number, outOf: number) =>
  outOf ? `${Math.round((value * 100) / outOf)}%` : "—";
const escape = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const date = (iso: string) => dateLabel.format(new Date(iso));
const empty: Counts = {
  opens: 0,
  started: 0,
  halfway: 0,
  finished: 0,
  pdf: 0,
  epub: 0,
  markdown: 0,
};
function chart(rows: Row[]) {
  const max = Math.max(1, ...rows.map((r) => r.opens), ...rows.map((r) => r.finished));
  const peak = rows.reduce((best, r) => (r.opens > best.opens ? r : best));
  const step = 1000 / rows.length;
  const width = Math.min(54, step * 0.78);
  const bars = rows.map((row, index) => {
    const x = (index + 0.5) * step - width / 2;
    function bar(count: number, color: string) {
      const h = (count / max) * 160;
      return `<rect class="${color}" x="${x}" y="${160 - h}" width="${width}" height="${h}"/>`;
    }
    return `<g><title>${date(row.label)} · ${fmt(row.opens)} opens · ${fmt(row.finished)} finished</title>
    ${bar(row.opens, "opens")}${bar(row.finished, "finishes")}</g>`;
  });
  return `<section class="history">
    <div class="section-head"><h2>Daily reading</h2><div class="legend"><span>Opens</span><span>Finished</span></div></div>
    ${
      !peak.opens
        ? '<p class="empty">No recorded opens in this period.</p>'
        : `
    <p class="peak">Peak · ${fmt(peak.opens)} opens on ${date(peak.label)}</p>
    <svg viewBox="0 0 1000 160" preserveAspectRatio="none" aria-label="Daily opens and finished reads" role="img">
    <path d="M0 0H1000 M0 40H1000 M0 80H1000 M0 120H1000 M0 160H1000" stroke="var(--rule)" fill="none"/>
    ${bars.join("")}</svg>
    <div class="axis">${[0, Math.floor(rows.length / 2), rows.length - 1].map((i) => `<span>${date(rows[i].label)}</span>`).join("")}</div>
    <details><summary>Daily figures</summary>${table("Day", rows.slice().reverse(), (r) => date(r.label))}</details>`
    }
  </section>`;
}

function table(title: string, rows: Row[], label: (row: Row) => string) {
  if (!rows.length) return '<p class="empty">No activity in this period.</p>';
  return `<div class="scroll" tabindex="0" role="region" aria-label="Reading by ${title.toLowerCase()}"><table><thead><tr><th>${title}</th><th>Opens</th><th>Finished</th><th>Rate</th><th>Started</th><th>Halfway</th></tr></thead>
  <tbody>${rows
    .map(
      (r) => `<tr><th scope="row">${label(r)}</th>
  <td>${fmt(r.opens)}</td><td>${fmt(r.finished)}</td><td>${pct(r.finished, r.opens)}</td>
  <td>${fmt(r.started)}</td><td>${fmt(r.halfway)}</td></tr>`
    )
    .join("")}</tbody></table></div>`;
}

export async function dashboard(db: D1Database, posts: Map<string, string>, url: URL) {
  const ranges = [7, 30, 90, 365];
  const days = ranges.find((n) => String(n) === url.searchParams.get("days")) ?? 30;
  const slug = url.searchParams.get("post") ?? "";
  const selected = posts.has(slug) ? slug : "";
  const now = Date.now();
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(now - (days - 1 - i) * 86400000).toISOString().slice(0, 10)
  );
  const sums = metrics.map((key) => `SUM(${key}) AS ${key}`).join(", ");
  const statements = ["day", "slug"].map((group) =>
    db
      .prepare(
        `SELECT ${group} AS label, ${sums} FROM readership WHERE day BETWEEN ? AND ? AND (? = '' OR slug = ?) GROUP BY ${group} ORDER BY opens DESC, label`
      )
      .bind(dates[0], dates.at(-1), selected, selected)
  );
  const traffic = db
    .prepare(
      `SELECT source AS label, SUM(opens) AS opens FROM traffic_sources
     WHERE day BETWEEN ? AND ? AND (? = '' OR slug = ?)
     GROUP BY source HAVING SUM(opens) >= 5 ORDER BY opens DESC, source`
    )
    .bind(dates[0], dates.at(-1), selected, selected);
  const [daily, articles, sources] = await db.batch<Row>([...statements, traffic]);
  const byDay = new Map(daily.results.map((row) => [row.label, row]));
  const rows = dates.map((label) => byDay.get(label) ?? { ...empty, label });
  const total = { ...empty };
  for (const row of rows) for (const key of metrics) total[key] += row[key];
  const cards = [
    ["Opens", fmt(total.opens), "Article loads"],
    ["Started", fmt(total.started), "30 active seconds"],
    ["Halfway", fmt(total.halfway), "Reached the middle"],
    ["Finished", fmt(total.finished), `${pct(total.finished, total.opens)} of opens`],
  ];
  const option = (value: string, text: string, on: boolean) =>
    `<option value="${escape(value)}"${on ? " selected" : ""}>${escape(text)}</option>`;
  const link = (r: Row) =>
    `<a href="?post=${encodeURIComponent(r.label)}&amp;days=${days}">${escape(posts.get(r.label) ?? r.label)}</a>`;
  return `<!doctype html><html lang="en"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Reading stats · nebela.dev</title><link rel="stylesheet" href="/stats.css">
  <link rel="icon" href="/favicon.svg"></head><body><main>
  <header><a href="/blog/">← Writing</a><span>nebela.dev / private</span></header>
  <h1>Reading stats</h1>
  <form method="get" action="/stats">
    <label>Article<select name="post">${option("", "All articles", !selected)}${[...posts].map(([id, title]) => option(id, title, id === selected)).join("")}</select></label>
    <label>Period<select name="days">${ranges.map((n) => option(String(n), `Last ${n} days`, days === n)).join("")}</select></label>
    <button>Apply</button>
  </form>
  <dl class="metrics">${cards.map(([name, value, detail]) => `<div><dt>${name}</dt><dd>${value}</dd><dd>${detail}</dd></div>`).join("")}</dl>
  ${chart(rows)}
  ${selected ? "" : `<section><h2>Articles</h2>${table("Title", articles.results, link)}</section>`}
  <section><h2>Traffic sources</h2>
    <p class="peak">Only sources with at least five opens for this selection appear here.</p>
    ${
      sources.results.length
        ? `<dl class="list">${sources.results
            .map((r) => `<div><dt>${escape(r.label)}</dt><dd>${fmt(r.opens)} opens</dd></div>`)
            .join("")}</dl>`
        : '<p class="empty">No source has reached five opens yet.</p>'
    }
  </section>
  <section><h2>Exports</h2>
    <dl class="list"><div><dt>PDF clicks</dt><dd>${fmt(total.pdf)}</dd></div><div><dt>EPUB clicks</dt><dd>${fmt(total.epub)}</dd></div><div><dt>Markdown copies</dt><dd>${fmt(total.markdown)}</dd></div></dl>
  </section>
  <footer><p>Each counter uses the UTC day it arrives. Reloads count again. The browser checks active time locally and pauses in hidden tabs and after a minute without activity.</p>
  <p>A finish estimates a read after three active minutes, a visit to the middle and 90% progress. Each milestone and export counts once per open. Blocked or interrupted requests can leave gaps.</p></footer>
  </main></body></html>`;
}
