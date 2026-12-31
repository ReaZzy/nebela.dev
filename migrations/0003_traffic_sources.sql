-- Independent counters for opens only. Never add reading milestones here.
CREATE TABLE traffic_sources (
  day TEXT NOT NULL,
  slug TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN (
    'Direct / unknown', 'Internal', 'Hacker News', 'LinkedIn', 'X', 'Reddit',
    'GitHub', 'Search', 'Bluesky', 'Mastodon', 'Newsletter', 'RSS', 'Other'
  )),
  opens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, slug, source)
) WITHOUT ROWID;
