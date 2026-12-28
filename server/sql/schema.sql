CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  legal_name TEXT,
  website TEXT,
  headquarters TEXT,
  industry TEXT,
  business_model TEXT,
  products_services JSONB NOT NULL DEFAULT '[]'::jsonb,
  similar_companies JSONB NOT NULL DEFAULT '[]'::jsonb,
  job_roles JSONB NOT NULL DEFAULT '[]'::jsonb,
  required_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  prep_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  interview_process TEXT,
  reported_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  roadmap JSONB NOT NULL DEFAULT '[]'::jsonb,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  data_status TEXT NOT NULL DEFAULT 'grounded',
  researched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days')
);

CREATE TABLE IF NOT EXISTS company_search_history (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  searched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, company_id)
);

CREATE TABLE IF NOT EXISTS interview_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  job_role TEXT NOT NULL,
  experience_level TEXT NOT NULL CHECK (experience_level IN ('Fresher', 'Experienced')),
  interview_type TEXT NOT NULL CHECK (interview_type IN ('HR', 'Technical', 'DSA', 'Complete Mock Interview')),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  current_difficulty TEXT NOT NULL CHECK (current_difficulty IN ('Easy', 'Medium', 'Hard')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  overall_score NUMERIC(4,2),
  summary JSONB,
  report_json JSONB,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interview_turns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES interview_sessions(id) ON DELETE CASCADE,
  turn_index INT NOT NULL,
  category TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  question TEXT NOT NULL,
  answer_text TEXT,
  answer_mode TEXT DEFAULT 'text',
  evaluation JSONB,
  speaking_metrics JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dsa_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id UUID REFERENCES interview_sessions(id) ON DELETE SET NULL,
  problem_slug TEXT NOT NULL,
  topic TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('python', 'javascript', 'cpp', 'java', 'c')),
  source_code TEXT NOT NULL,
  verdict TEXT NOT NULL,
  runtime_ms INT,
  memory_kb INT,
  ai_review JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE INDEX IF NOT EXISTS idx_companies_name_fts ON companies USING gin (to_tsvector('english', name));
CREATE INDEX IF NOT EXISTS idx_sessions_user_created ON interview_sessions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dsa_user_created ON dsa_submissions(user_id, created_at DESC);

-- Prevent duplicate turn numbers within a single interview session.
CREATE UNIQUE INDEX IF NOT EXISTS idx_interview_turn_session_index
  ON interview_turns(session_id, turn_index);
