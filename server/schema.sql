CREATE TABLE IF NOT EXISTS domains (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  blurb TEXT,
  image TEXT
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin','domain_admin','student')),
  domain_id INTEGER REFERENCES domains(id),
  bio TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  domain_id INTEGER NOT NULL REFERENCES domains(id),
  title TEXT NOT NULL,
  summary TEXT,
  description TEXT,
  poster TEXT,
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  venue TEXT NOT NULL,
  eligibility TEXT,
  organizer_name TEXT,
  organizer_email TEXT,
  organizer_phone TEXT,
  reg_deadline TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  is_paid INTEGER NOT NULL DEFAULT 0,
  fee INTEGER,
  payment_instructions TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1,
  scope TEXT NOT NULL DEFAULT 'campus' CHECK (scope IN ('campus','inter_college')),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','cancelled')),
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  caption TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'approved' CHECK (state IN ('pending','approved','rejected')),
  uploaded_by INTEGER REFERENCES users(id),
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS community_members (
  domain_id INTEGER NOT NULL REFERENCES domains(id),
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (domain_id, user_id)
);

CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  domain_id INTEGER NOT NULL REFERENCES domains(id),
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('urgent_need','update')),
  title TEXT NOT NULL,
  body TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  created_at TEXT NOT NULL,
  read_at TEXT
);

CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK (state IN ('confirmed','pending_payment','waitlisted','cancelled')),
  waitlist_position INTEGER,
  payment_status TEXT NOT NULL DEFAULT 'not_required' CHECK (payment_status IN ('not_required','pending','submitted','verified','rejected')),
  transaction_id TEXT,
  proof_path TEXT,
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  cancelled_at TEXT,
  UNIQUE (event_id, user_id)
);

CREATE TABLE IF NOT EXISTS volunteer_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  responsibilities TEXT,
  capacity INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS volunteer_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role_id INTEGER NOT NULL REFERENCES volunteer_roles(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','approved','rejected','withdrawn')),
  note TEXT,
  created_at TEXT NOT NULL,
  decided_at TEXT,
  UNIQUE (role_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_events_domain ON events(domain_id);
CREATE INDEX IF NOT EXISTS idx_photos_event ON event_photos(event_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_reg_event ON registrations(event_id, state);
CREATE INDEX IF NOT EXISTS idx_reg_user ON registrations(user_id);
CREATE INDEX IF NOT EXISTS idx_app_role ON volunteer_applications(role_id, state);

CREATE TABLE IF NOT EXISTS uploads (
  name TEXT PRIMARY KEY,
  content_type TEXT,
  bytes BLOB NOT NULL,
  created_at TEXT NOT NULL
);
