# Security Architecture & Policy — LifeOS

**Document Version:** 0.1.0 (Phase 0 Foundation)

---

## 1. Core Security Principles

LifeOS handles sensitive personal information (tasks, schedules, financial records, private notes, and personal documents). Security is treated as an architectural invariant from Phase 0 onward.

---

## 2. Secrets Management

- **Zero frontend secrets:** Web (`NEXT_PUBLIC_*`) and Mobile (`EXPO_PUBLIC_*`) configurations are strictly limited to non-sensitive public values (such as API base URL and app environment). AI provider keys, database credentials, and JWT signing secrets **must never** be placed in frontend bundles or public env variables.
- **Environment-driven configuration:** `apps/api/app/core/config.py` loads secrets from environment variables using Pydantic `SecretStr` so sensitive values are masked in logs and repr output.
- **No hardcoded production credentials:** `docker-compose.yml` requires `POSTGRES_PASSWORD` from `.env`, and `.gitignore` excludes all `.env` files while tracking only `.env.example`.

---

## 3. Authentication & Authorization (Planned Phase 1+)

> **Phase 0 Status:** Authentication is intentionally out of scope for Phase 0. The following controls are mandatory for Phase 1 implementation:

1. **Password Hashing:** Argon2id (or bcrypt with strong work factor) with unique per-user salts; never store plaintext or weak hashes.
2. **Session Hygiene:** Short-lived access tokens, rotating revocable refresh tokens stored hashed in PostgreSQL, and explicit session revocation on logout/password reset.
3. **Never Trust Client-Supplied User IDs:** Authenticated user identity (`current_user.id`) must always be extracted from verified server-side credentials via FastAPI dependencies—never from request bodies, query strings, or headers.
4. **Object-Level Authorization (BOLA Prevention):** Every read, update, and delete query on user-owned data must filter by `owner_user_id == current_user.id` inside the service/repository layer.

---

## 4. Data Protection & Privacy

- **Transport Security:** TLS 1.2+ enforced in staging and production for all client-to-API, API-to-database, and API-to-Redis traffic.
- **Encryption at Rest:** PostgreSQL volumes, backups, and future document object storage buckets must use encryption at rest in production.
- **Sensitive Field Logging:** Structured logs (`structlog`) must never log passwords, tokens, API keys, raw financial payloads, or private note/document content.
- **Input Validation:** Strict schema validation on both client (Zod) and server (Pydantic v2), plus parameterized queries via SQLAlchemy 2.x to prevent SQL injection.
- **CORS Hardening:** Explicit allowlist configured via `CORS_ORIGINS`—wildcard `*` with credentials is prohibited.

---

## 5. AI Security Requirements (Foundation in Phase 0, Assistant in Phase 6)

1. **Backend-Only Execution:** All OpenAI SDK calls occur inside `apps/api/app/services/ai/`.
2. **No Direct Database Access for AI:** The AI model never generates or runs SQL and never receives direct database credentials.
3. **Authorized Tool-Calling Only:** Every AI tool executes through standard domain services using the calling user's verified `user_id` context.
4. **Confirmation Gate for Consequential Actions:** Any destructive or financially/externally consequential tool action (e.g., deleting records, modifying financial transactions, sending external notifications) must declare `requires_confirmation=True` and require explicit user approval before execution.
5. **RAG Tenant Isolation:** Future `pgvector` similarity searches must always apply a mandatory `WHERE user_id = :authenticated_user_id` predicate before vector ranking.
6. **Graceful Degradation:** When `AI_ENABLED=false` or credentials are absent, `AIGateway` fails closed with `503 Service Unavailable` while leaving all core LifeOS features unaffected.
