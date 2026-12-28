-- Run after schema.sql. Existing rows are preserved.
CREATE TABLE IF NOT EXISTS dsa_practice_progress (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  problem_slug TEXT NOT NULL,
  company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
  language TEXT NOT NULL CHECK (language IN ('python','javascript','cpp','java','c')),
  attempts INTEGER NOT NULL DEFAULT 1,
  self_reported_solved BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, problem_slug)
);

CREATE TABLE IF NOT EXISTS dsa_company_progress (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  problem_slug TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 1,
  self_reported_solved BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, company_id, problem_slug)
);

-- Extend the existing language check without altering submission rows.
ALTER TABLE dsa_submissions DROP CONSTRAINT IF EXISTS dsa_submissions_language_check;
ALTER TABLE dsa_submissions ADD CONSTRAINT dsa_submissions_language_check
  CHECK (language IN ('python','javascript','cpp','java','c'));
