-- One aggregate per day, post and traffic segment. No per-visitor rows.
CREATE TABLE readership (
  day TEXT NOT NULL,
  slug TEXT NOT NULL,
  source TEXT NOT NULL,
  country TEXT NOT NULL,
  opens INTEGER NOT NULL DEFAULT 0,
  started INTEGER NOT NULL DEFAULT 0,
  halfway INTEGER NOT NULL DEFAULT 0,
  finished INTEGER NOT NULL DEFAULT 0,
  seconds INTEGER NOT NULL DEFAULT 0,
  pdf INTEGER NOT NULL DEFAULT 0,
  epub INTEGER NOT NULL DEFAULT 0,
  markdown INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, slug, source, country)
) WITHOUT ROWID;
