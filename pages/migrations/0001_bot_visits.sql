-- One row per probable bot (see src/lib/bots.ts). Rows go 7 days after the bot was last seen.
CREATE TABLE IF NOT EXISTS bot_visits (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
) WITHOUT ROWID;
