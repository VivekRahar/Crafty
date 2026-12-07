-- Crafty — PostgreSQL Schema (Phase 1–3 Full-Stack)
-- Compatible with Supabase, Neon, or local PostgreSQL

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'buyer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crafts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  gi_status TEXT NOT NULL DEFAULT 'Registered',
  gi_year INTEGER NOT NULL,
  gi_number TEXT NOT NULL,
  type TEXT NOT NULL,
  description TEXT NOT NULL,
  key_features JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL,
  registry_source TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  craft_id TEXT NOT NULL REFERENCES crafts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, craft_id)
);

CREATE TABLE IF NOT EXISTS scans (
  id TEXT PRIMARY KEY,
  certificate_code TEXT UNIQUE NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  craft_id TEXT NOT NULL REFERENCES crafts(id) ON DELETE CASCADE,
  uploaded_image_url TEXT,
  uploaded_file_name TEXT,
  claimed_district TEXT,
  entered_gi_tag TEXT,
  overall_score INTEGER NOT NULL,
  color_score INTEGER NOT NULL,
  gi_score INTEGER NOT NULL,
  verdict TEXT NOT NULL,
  palette_label TEXT NOT NULL,
  report_json JSONB NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'none',
  escalation_notes TEXT,
  seller_reference TEXT,
  expert_notes TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS artisans (
  id TEXT PRIMARY KEY,
  guild_name TEXT NOT NULL,
  craft_id TEXT NOT NULL REFERENCES crafts(id) ON DELETE CASCADE,
  craft_name TEXT NOT NULL,
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  gi_authorized_no TEXT NOT NULL,
  workshop_address TEXT NOT NULL,
  contact_email TEXT,
  specialties JSONB NOT NULL DEFAULT '[]'::jsonb,
  product_image_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending',
  review_notes TEXT,
  submitted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_crafts_state ON crafts(state);
CREATE INDEX IF NOT EXISTS idx_crafts_type ON crafts(type);
CREATE INDEX IF NOT EXISTS idx_scans_user_id ON scans(user_id);
CREATE INDEX IF NOT EXISTS idx_scans_review_status ON scans(review_status);
CREATE INDEX IF NOT EXISTS idx_scans_certificate_code ON scans(certificate_code);
CREATE INDEX IF NOT EXISTS idx_artisans_craft_id ON artisans(craft_id);
CREATE INDEX IF NOT EXISTS idx_artisans_status ON artisans(verification_status);
