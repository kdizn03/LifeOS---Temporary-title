# Security Architecture & Policy — LifeOS

**Document Version:** 0.2.0 (Phase 1 Identity & Authentication)

---

## 1. Secrets Management

- **Zero frontend secrets:** Web (`NEXT_PUBLIC_*`) and Mobile (`EXPO_PUBLIC_*`) contain only non-sensitive public configuration. `JWT_SECRET_KEY`, `DATABASE_URL`, and `OPENAI_API_KEY` remain strictly backend-only via Pydantic `SecretStr`.
- **Production fail-fast validation:** `apps/api/app/core/config.py` enforces `len(JWT_SECRET_KEY) >= 32`, rejects the development default secret when `APP_ENV=production`, and requires `AUTH_COOKIE_SECURE=true` in production.

---

## 2. Implemented Authentication & Session Controls (Phase 1)

1. **Argon2id Password Hashing:** Implemented via `argon2-cffi` (`Type.ID`, `time_cost=3`, `memory_cost=65536`, `parallelism=4`, unique 16-byte salts). Nonexistent email logins execute a constant-time dummy Argon2id verification to mitigate user-enumeration timing attacks.
2. **Password Policy:** Minimum 10 characters (max 128) requiring uppercase, lowercase, numeric, and special characters, validated on both client (Zod) and backend (Pydantic v2).
3. **Short-Lived JWT Access Tokens + Live Session Check:** HS256 JWTs (`15m` default) carry `sub`, `sid`, `jti`, `iss`, `aud`, `iat`, `exp`, and `type="access"`. Every protected request verifies both the JWT signature AND that the backing `sessions` row is active, unexpired, and unrevoked—making logout and session revocation take effect immediately.
4. **Refresh Token Hashing, Rotation & Reuse Detection:**
   - Raw refresh tokens (`secrets.token_urlsafe(48)`) are NEVER stored in PostgreSQL; only their SHA-256 hex digest is persisted in `sessions.refresh_token_hash`.
   - Every `/api/v1/auth/refresh` call rotates the token and marks the previous session `revoked_at=now`, `revocation_reason="rotated"`.
   - Presenting any already-revoked refresh token triggers **reuse detection**, immediately revoking all sessions sharing that `token_family_id` (`revocation_reason="reuse_detected"`) and returning `401 REFRESH_TOKEN_REUSE_DETECTED`.
5. **Web Cookie & CSRF Hardening:**
   - Web refresh tokens use `HttpOnly`, `SameSite`, `Secure` (prod) cookies scoped to `/api/v1/auth`; web access tokens are kept exclusively in JS memory (never `localStorage`).
   - Double-submit CSRF cookie (`lifeos_csrf_token` ↔ `X-CSRF-Token` via `hmac.compare_digest`) plus `Origin` allowlist check protect cookie-authenticated state-changing auth routes.
6. **Mobile Secure Storage:** Mobile access and refresh tokens are persisted exclusively via `expo-secure-store` (iOS Keychain / Android Keystore).
7. **Rate Limiting:** Redis-backed (with automatic in-memory fallback) rate limits protect `/auth/login`, `/auth/register`, and `/auth/refresh`, returning `429 RATE_LIMIT_EXCEEDED` with `Retry-After`.

---

## 3. Authorization & User Isolation

- **Zero-trust user identity:** All protected endpoints derive `current_user` exclusively from verified JWT + active session via `get_auth_context` / `get_current_user`.
- **Strict payload boundaries:** Mutating Pydantic schemas declare `ConfigDict(extra="forbid")`, rejecting any client-supplied `user_id`, `id`, `is_active`, or `password_hash`.
- **Object-level ownership (BOLA prevention):** Session queries and revocations filter strictly by `Session.user_id == auth_ctx.user.id`, returning `404` for non-owned IDs without leaking existence.
- **No sensitive leaks:** `UserProfileResponse` and `SessionInfoResponse` explicitly exclude `password_hash` and `refresh_token_hash`, and structured logs never record credentials or raw tokens.

---

## 4. AI Security Invariants (Phase 6+)

- Backend-only OpenAI SDK execution (`apps/api/app/services/ai/`); AI never accesses PostgreSQL directly; all AI tools must execute through user-scoped authorized domain services with explicit confirmation gates for consequential mutations.
