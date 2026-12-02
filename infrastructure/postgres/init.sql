-- LifeOS PostgreSQL initialization script
-- Enables extensions required for Phase 0+ and future pgvector RAG workflows.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";
