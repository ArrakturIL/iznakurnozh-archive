-- Existing profile ink keys become constant pigments.
-- SQLite cannot ALTER a column DEFAULT in place. Keep the historical 0004
-- default; app inserts always supply avatar_json and reads normalize old keys.
-- Unknown/missing keys remain intact in storage and decode to violet.
UPDATE profiles
SET avatar_json = json_set(avatar_json, '$.color',
  CASE json_extract(avatar_json, '$.color')
    WHEN 'stamp' THEN 'violet'
    WHEN 'accent' THEN 'red'
    WHEN 'signal' THEN 'blue'
    WHEN 'ink' THEN 'black'
  END)
WHERE json_extract(avatar_json, '$.color') IN ('stamp','accent','signal','ink');
INSERT OR IGNORE INTO schema_migrations(version) VALUES ('0005_stamp_inks');

