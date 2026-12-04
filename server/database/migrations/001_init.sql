-- JobPilot 初始数据库结构
-- 说明：v1.0 前端为本地优先（IndexedDB 为主存储），服务端负责
--   (1) AI 代理与调用审计；(2) 可选的整包同步快照。
-- 下列规范化表为同一套领域模型的完整结构，供服务端持久化 / 增量同步使用，
-- 字段与前端 src/types.ts 一一对应，便于后续扩展为多端实时同步。

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT,
  display_name  TEXT,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name              TEXT,
  phone             TEXT,
  email             TEXT,
  city              TEXT,
  headline          TEXT,
  summary           TEXT,
  target_role       TEXT,
  target_industry   TEXT,
  expected_salary   TEXT,
  website           TEXT,
  portfolio         TEXT,
  skills_json       TEXT NOT NULL DEFAULT '[]',
  certificates_json TEXT NOT NULL DEFAULT '[]',
  languages_json    TEXT NOT NULL DEFAULT '[]',
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS educations (
  id          TEXT PRIMARY KEY,
  profile_id  TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  school      TEXT NOT NULL,
  degree      TEXT,
  major       TEXT,
  start_date  TEXT,
  end_date    TEXT,
  gpa         TEXT,
  honors      TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS work_experiences (
  id           TEXT PRIMARY KEY,
  profile_id   TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  company      TEXT NOT NULL,
  title        TEXT,
  start_date   TEXT,
  end_date     TEXT,
  is_current   INTEGER NOT NULL DEFAULT 0,
  duties       TEXT,
  achievements TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS project_experiences (
  id          TEXT PRIMARY KEY,
  profile_id  TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  role        TEXT,
  start_date  TEXT,
  end_date    TEXT,
  content     TEXT,
  results     TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS resumes (
  id             TEXT PRIMARY KEY,
  user_id        TEXT REFERENCES users(id) ON DELETE CASCADE,
  title          TEXT NOT NULL,
  template       TEXT NOT NULL DEFAULT 'classic',
  source         TEXT NOT NULL DEFAULT 'manual',
  target_job_id  TEXT,
  base_resume_id TEXT,
  content_json   TEXT NOT NULL,
  note           TEXT,
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_versions (
  id           TEXT PRIMARY KEY,
  resume_id    TEXT NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
  version_no   INTEGER NOT NULL,
  content_json TEXT NOT NULL,
  note         TEXT,
  created_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS resume_files (
  id          TEXT PRIMARY KEY,
  resume_id   TEXT REFERENCES resumes(id) ON DELETE SET NULL,
  name        TEXT NOT NULL,
  mime        TEXT,
  size_bytes  INTEGER NOT NULL DEFAULT 0,
  storage_key TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id           TEXT PRIMARY KEY,
  user_id      TEXT REFERENCES users(id) ON DELETE CASCADE,
  company      TEXT,
  title        TEXT NOT NULL,
  city         TEXT,
  salary       TEXT,
  education    TEXT,
  experience   TEXT,
  duties       TEXT,
  requirements TEXT,
  intro        TEXT,
  url          TEXT,
  source       TEXT,
  status       TEXT NOT NULL DEFAULT 'inbox',
  dedupe_key   TEXT,
  starred      INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS job_requirements (
  id       TEXT PRIMARY KEY,
  job_id   TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  kind     TEXT NOT NULL,
  content  TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS match_analyses (
  id                TEXT PRIMARY KEY,
  job_id            TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  resume_id         TEXT NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
  mode              TEXT NOT NULL,
  overall           INTEGER NOT NULL,
  skill_score       INTEGER NOT NULL,
  experience_score  INTEGER NOT NULL,
  education_score   INTEGER NOT NULL,
  duty_score        INTEGER NOT NULL,
  strengths_json    TEXT NOT NULL DEFAULT '[]',
  gaps_json         TEXT NOT NULL DEFAULT '[]',
  missing_skills_json TEXT NOT NULL DEFAULT '[]',
  suggestions_json  TEXT NOT NULL DEFAULT '[]',
  apply_advice      TEXT,
  model             TEXT,
  prompt_version    TEXT,
  created_at        INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS batch_jobs (
  id         TEXT PRIMARY KEY,
  user_id    TEXT REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  resume_id  TEXT REFERENCES resumes(id) ON DELETE SET NULL,
  status     TEXT NOT NULL DEFAULT 'draft',
  mode       TEXT NOT NULL DEFAULT 'ai',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS batch_job_items (
  id            TEXT PRIMARY KEY,
  batch_job_id  TEXT NOT NULL REFERENCES batch_jobs(id) ON DELETE CASCADE,
  job_id        TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  status        TEXT NOT NULL DEFAULT 'pending',
  analysis_id   TEXT,
  resume_id     TEXT,
  cover_letter  TEXT,
  self_intro    TEXT,
  diff_json     TEXT,
  error         TEXT,
  attempts      INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id) ON DELETE CASCADE,
  job_id      TEXT,
  resume_id   TEXT,
  company     TEXT,
  title       TEXT NOT NULL,
  applied_at  TEXT,
  channel     TEXT,
  salary      TEXT,
  contact     TEXT,
  status      TEXT NOT NULL DEFAULT '已投递',
  notes       TEXT,
  url         TEXT,
  history_json TEXT NOT NULL DEFAULT '[]',
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS interviews (
  id             TEXT PRIMARY KEY,
  user_id        TEXT REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT,
  company        TEXT,
  title          TEXT,
  scheduled_at   TEXT NOT NULL,
  interviewer    TEXT,
  mode           TEXT,
  location       TEXT,
  link           TEXT,
  result         TEXT NOT NULL DEFAULT '待面试',
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS interview_notes (
  id            TEXT PRIMARY KEY,
  interview_id  TEXT NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
  content       TEXT,
  kind          TEXT NOT NULL DEFAULT 'note',
  question      TEXT,
  answer        TEXT,
  feedback      TEXT,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS interview_preps (
  id            TEXT PRIMARY KEY,
  interview_id  TEXT NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
  self_intro    TEXT,
  questions_json TEXT NOT NULL DEFAULT '[]',
  tips_json     TEXT NOT NULL DEFAULT '[]',
  mode          TEXT NOT NULL DEFAULT 'local',
  model         TEXT,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_jobs (
  id             TEXT PRIMARY KEY,
  kind           TEXT NOT NULL,
  status         TEXT NOT NULL,
  ref_id         TEXT,
  model          TEXT,
  prompt_version TEXT,
  attempts       INTEGER NOT NULL DEFAULT 0,
  error          TEXT,
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id           TEXT PRIMARY KEY,
  kind         TEXT NOT NULL,
  model        TEXT,
  ok           INTEGER NOT NULL DEFAULT 1,
  ms           INTEGER NOT NULL DEFAULT 0,
  input_chars  INTEGER NOT NULL DEFAULT 0,
  output_chars INTEGER NOT NULL DEFAULT 0,
  error        TEXT,
  created_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_snapshots (
  token        TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  size_bytes   INTEGER NOT NULL DEFAULT 0,
  updated_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jobs_dedupe ON jobs(dedupe_key);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_analyses_job ON match_analyses(job_id);
CREATE INDEX IF NOT EXISTS idx_batch_items_batch ON batch_job_items(batch_job_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
CREATE INDEX IF NOT EXISTS idx_interviews_at ON interviews(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_ai_jobs_created ON ai_jobs(created_at);
