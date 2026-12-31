-- Preserve existing totals while removing all breakdowns within a post and day.
CREATE TABLE daily_totals (
  day TEXT NOT NULL,
  slug TEXT NOT NULL,
  opens INTEGER NOT NULL DEFAULT 0,
  started INTEGER NOT NULL DEFAULT 0,
  halfway INTEGER NOT NULL DEFAULT 0,
  finished INTEGER NOT NULL DEFAULT 0,
  pdf INTEGER NOT NULL DEFAULT 0,
  epub INTEGER NOT NULL DEFAULT 0,
  markdown INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, slug)
) WITHOUT ROWID;

INSERT INTO daily_totals (day, slug, opens, started, halfway, finished, pdf, epub, markdown)
SELECT day, slug, SUM(opens), SUM(started), SUM(halfway), SUM(finished), SUM(pdf), SUM(epub), SUM(markdown)
FROM readership GROUP BY day, slug;

DROP TABLE readership;
ALTER TABLE daily_totals RENAME TO readership;
