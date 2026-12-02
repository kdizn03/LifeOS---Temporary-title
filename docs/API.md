# API Specification & Conventions — LifeOS

**Document Version:** 0.2.0 (Phase 1 Identity & Authentication)  
**Base Prefix:** `/api/v1`  
**OpenAPI Spec:** `GET /api/v1/openapi.json`  
**Interactive Docs:** `/docs` (Swagger UI), `/redoc` (ReDoc)

---

## 1. API Design Conventions

- **Versioning:** All endpoints are versioned under `/api/v1`.
- **Transport:** JSON, UTF-8 encoded, `snake_case` field naming.
- **Request Tracing:** Every response includes `X-Request-ID`, correlated with `structlog` backend logs.
- **Validation:** Pydantic v2 (`extra="forbid"` on mutating payloads) on backend; Zod (`@lifeos/schemas`) on web and mobile.

---

## 2. Standard Error Response Envelope

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password.",
    "request_id": "9f1d0b22-6e45-4c8d-b532-27d7b89c1a12"
  }
}
```

| HTTP Status | Typical Code | Meaning |
| --- | --- | --- |
| `401` | `UNAUTHORIZED` / `INVALID_CREDENTIALS` / `ACCESS_TOKEN_EXPIRED` / `SESSION_REVOKED` / `REFRESH_TOKEN_REUSE_DETECTED` | Missing, invalid, expired, or revoked credentials |
| `403` | `CSRF_VALIDATION_FAILED` / `CSRF_ORIGIN_MISMATCH` | Cookie-authenticated request failed CSRF or Origin verification |
| `404` | `NOT_FOUND` / `SESSION_NOT_FOUND` | Route or user-owned resource does not exist |
| `409` | `EMAIL_ALREADY_EXISTS` | Duplicate account email |
| `422` | `VALIDATION_ERROR` | Schema or password-policy validation failure |
| `429` | `RATE_LIMIT_EXCEEDED` | Auth endpoint rate limit exceeded (includes `Retry-After`) |
| `503` | `SERVICE_UNAVAILABLE` | Downstream dependency unavailable |

---

## 3. Implemented Endpoints

### 3.1 Health & Readiness
- `GET /api/v1/health` — Application liveness check
- `GET /api/v1/health/db` — Live PostgreSQL connectivity check (`SELECT 1`)
- `GET /api/v1/health/ready` — Combined PostgreSQL + Redis readiness check

### 3.2 Authentication (`/api/v1/auth`)

| Method & Path | Auth | Rate Limited | Description |
| --- | --- | --- | --- |
| `POST /api/v1/auth/register` | Public | Yes | Register user + default `user_settings` + initial session (`201`) |
| `POST /api/v1/auth/login` | Public | Yes | Authenticate via Argon2id and create session (`200`) |
| `POST /api/v1/auth/refresh` | Refresh token (HttpOnly cookie + CSRF on Web; body on Mobile) | Yes | Rotate refresh token and issue fresh access token; revokes entire token family on reuse |
| `POST /api/v1/auth/logout` | Bearer and/or Refresh token | No | Immediately revokes current session and clears web cookies |
| `POST /api/v1/auth/logout-all` | Bearer (+ CSRF if cookie present) | No | Revokes all active sessions for the authenticated user |
| `GET /api/v1/auth/me` | Bearer | No | Returns authenticated `user`, `settings`, and current `session` |
| `GET /api/v1/auth/sessions` | Bearer | No | Lists active sessions owned by the authenticated user |
| `DELETE /api/v1/auth/sessions/{session_id}` | Bearer | No | Revokes a specific session owned strictly by the authenticated user (`404` otherwise) |

### 3.3 Users & Settings (`/api/v1/users`)

| Method & Path | Auth | Description |
| --- | --- | --- |
| `GET /api/v1/users/me` | Bearer | Retrieve current user profile and settings |
| `PATCH /api/v1/users/me` | Bearer | Update current user's `full_name` and/or `avatar_url` |
| `GET /api/v1/users/me/settings` | Bearer | Retrieve current user's preferences |
| `PATCH /api/v1/users/me/settings` | Bearer | Update `theme_mode`, `timezone`, `locale`, `week_starts_on`, and notification toggles |

### 3.4 Productivity (`/api/v1` — Phase 2, All Require Bearer Auth)

- **Categories:** `GET/POST /api/v1/categories`, `PATCH/DELETE /api/v1/categories/{category_id}`
- **Tags:** `GET/POST /api/v1/tags`, `PATCH/DELETE /api/v1/tags/{tag_id}`
- **Projects:** `GET/POST /api/v1/projects`, `GET/PATCH/DELETE /api/v1/projects/{project_id}`, `POST /api/v1/projects/{project_id}/archive`, `POST /api/v1/projects/{project_id}/unarchive`, `GET /api/v1/projects/{project_id}/tasks`
- **Tasks & Subtasks:** `GET/POST /api/v1/tasks`, `GET/PATCH/DELETE /api/v1/tasks/{task_id}`, `POST /api/v1/tasks/{task_id}/complete`, `POST /api/v1/tasks/{task_id}/reopen`, `POST /api/v1/tasks/{task_id}/archive`, `GET/POST /api/v1/tasks/{task_id}/subtasks`, `PUT /api/v1/tasks/{task_id}/tags`, `POST/DELETE /api/v1/tasks/{task_id}/tags/{tag_id}`
- **Calendar:** `GET/POST /api/v1/calendar/events`, `GET/PATCH/DELETE /api/v1/calendar/events/{event_id}`, `GET /api/v1/calendar/feed?start_at=...&end_at=...`
- **Reminders:** `GET/POST /api/v1/reminders`, `GET/PATCH/DELETE /api/v1/reminders/{reminder_id}`, `POST /api/v1/reminders/{reminder_id}/complete`, `POST /api/v1/reminders/{reminder_id}/dismiss`
- **Dashboard:** `GET /api/v1/dashboard/summary`

---

## 4. Client Transport Contract (Web vs Mobile)

- **Web (`X-Client-Type: web`):**
  - `access_token` returned in JSON and held strictly in JS memory (never `localStorage`).
  - `refresh_token` omitted from JSON body and stored exclusively in `HttpOnly`, `SameSite=Lax` (`Secure=true` in prod) cookie `lifeos_refresh_token` scoped to `/api/v1/auth`.
  - Double-submit CSRF cookie `lifeos_csrf_token` must be echoed via `X-CSRF-Token` header on cookie-authenticated `POST` requests.
- **Mobile (`X-Client-Type: mobile`):**
  - `access_token` and `refresh_token` returned in JSON and stored in encrypted native storage via `expo-secure-store`.
  - Mobile sends `refresh_token` in JSON body for `/auth/refresh` and `/auth/logout`.
