-- MySQL 8 schema for Campus Event Hub.
-- The demo runs on SQLite (node:sqlite) so it can live in one sandbox; this file
-- is the equivalent MySQL definition for a production or lab deployment.
CREATE DATABASE IF NOT EXISTS campus_event_hub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE campus_event_hub;

CREATE TABLE domains (
  id INT PRIMARY KEY,
  slug VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  blurb VARCHAR(255)
);

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('super_admin','domain_admin','student') NOT NULL,
  domain_id INT NULL,
  bio VARCHAR(255) NULL,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_users_domain FOREIGN KEY (domain_id) REFERENCES domains(id)
);

CREATE TABLE events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  domain_id INT NOT NULL,
  title VARCHAR(180) NOT NULL,
  summary VARCHAR(255),
  description TEXT,
  poster VARCHAR(255),
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NULL,
  venue VARCHAR(180) NOT NULL,
  eligibility VARCHAR(255),
  organizer_name VARCHAR(120),
  organizer_email VARCHAR(190),
  organizer_phone VARCHAR(40),
  reg_deadline DATETIME NOT NULL,
  capacity INT NOT NULL,
  is_paid TINYINT(1) NOT NULL DEFAULT 0,
  fee INT NULL,
  payment_instructions TEXT,
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  status ENUM('published','cancelled') NOT NULL DEFAULT 'published',
  created_by INT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  CONSTRAINT fk_events_domain FOREIGN KEY (domain_id) REFERENCES domains(id),
  CONSTRAINT fk_events_creator FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE registrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  user_id INT NOT NULL,
  state ENUM('confirmed','pending_payment','waitlisted','cancelled') NOT NULL,
  waitlist_position INT NULL,
  payment_status ENUM('not_required','pending','submitted','verified','rejected') NOT NULL DEFAULT 'not_required',
  transaction_id VARCHAR(80),
  proof_path VARCHAR(255),
  note VARCHAR(255),
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  cancelled_at DATETIME NULL,
  UNIQUE KEY uniq_registration (event_id, user_id),
  CONSTRAINT fk_reg_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_reg_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE volunteer_roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  title VARCHAR(120) NOT NULL,
  responsibilities VARCHAR(255),
  capacity INT NOT NULL,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_role_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

CREATE TABLE volunteer_applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  role_id INT NOT NULL,
  user_id INT NOT NULL,
  state ENUM('pending','approved','rejected','withdrawn') NOT NULL DEFAULT 'pending',
  note VARCHAR(255),
  created_at DATETIME NOT NULL,
  decided_at DATETIME NULL,
  UNIQUE KEY uniq_application (role_id, user_id),
  CONSTRAINT fk_app_role FOREIGN KEY (role_id) REFERENCES volunteer_roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_app_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_events_domain ON events (domain_id);
CREATE INDEX idx_reg_state ON registrations (event_id, state);
CREATE INDEX idx_reg_user ON registrations (user_id);
CREATE INDEX idx_app_role ON volunteer_applications (role_id, state);
