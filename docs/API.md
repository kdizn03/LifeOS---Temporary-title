# API Specification & Conventions — LifeOS

**Document Version:** 0.1.0 (Phase 0 Foundation)  
**Base Prefix:** `/api/v1`  
**OpenAPI Spec:** `GET /api/v1/openapi.json`  
**Interactive Docs:** `/docs` (Swagger UI), `/redoc` (ReDoc)

---

## 1. API Design Conventions

- **Versioning:** All endpoints are versioned under `/api/v1`. Breaking changes require a new major path prefix (`/api/v2`).
- **Transport:** JSON over HTTPS (HTTP in local development), UTF-8 encoded, `snake_case` field naming across request and response payloads.
- **Request Tracing:** Every response includes an `X-Request-ID` header (echoing a client-supplied `X-Request-ID` if present, otherwise generating a UUIDv4) correlated with structured backend logs.
- **Validation:** All inputs and outputs are strictly validated with Pydantic v2 on the backend and Zod (`@lifeos/schemas`) on web/mobile clients.
- **Pagination (Planned Phase 2+):** Collection endpoints will accept `page` (default `1`) and `page_size` (default `20`, max `100`) and return `{ items, total, page, page_size }`.

---

## 2. Standard Error Response Envelope

All error responses (`4xx` and `5xx`) use a single consistent JSON structure enforced by `apps/api/app/core/exceptions.py`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "request_id": "9f1d0b22-6e45-4c8d-b532-27d7b89c1a12",
    "details": [
      {
        "field": "body.email",
        "message": "value is not a valid email address",
        "type": "value_error"
      }
    ]
  }
}
```

| HTTP Status | Typical Code | Meaning |
| --- | --- | --- |
| `400` | `APPLICATION_ERROR` | Domain/business rule violation |
| `401` | `UNAUTHORIZED` *(Phase 1+)* | Missing, expired, or invalid authentication credentials |
| `403` | `FORBIDDEN` *(Phase 1+)* | Authenticated user lacks permission for the resource |
| `404` | `HTTP_404` / `NOT_FOUND` | Requested route or owned resource does not exist |
| `422` | `VALIDATION_ERROR` | Pydantic request validation failure |
| `503` | `SERVICE_UNAVAILABLE` | Downstream dependency (e.g., PostgreSQL, Redis, or disabled AI) unavailable |
| `500` | `INTERNAL_SERVER_ERROR` | Unhandled server error (details logged server-side, never leaked to clients) |

---

## 3. Implemented Phase 0 Endpoints

### `GET /api/v1/health`
Application liveness probe. Confirms the FastAPI process is running.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "LifeOS API",
  "version": "0.1.0",
  "environment": "development",
  "ai_enabled": false,
  "timestamp": "2026-12-02T14:55:00Z"
}
```

### `GET /api/v1/health/db`
PostgreSQL connectivity probe executing `SELECT 1` via async SQLAlchemy.

**Response (`200 OK` when connected, `503 Service Unavailable` when disconnected):**
```json
{
  "status": "ok",
  "database": {
    "status": "connected",
    "latency_ms": 1.84,
    "detail": null
  },
  "timestamp": "2026-12-02T14:55:00Z"
}
```

### `GET /api/v1/health/ready`
Full infrastructure readiness probe checking both PostgreSQL and Redis.

**Response (`200 OK` when both connected, `503 Service Unavailable` if degraded or down):**
```json
{
  "status": "ok",
  "database": {
    "status": "connected",
    "latency_ms": 1.84,
    "detail": null
  },
  "redis": {
    "status": "connected",
    "latency_ms": 0.62,
    "detail": null
  },
  "timestamp": "2026-12-02T14:55:00Z"
}
```

---

## 4. Planned Authentication Strategy (Phase 1 — Not Yet Implemented)

- **Access & Refresh Tokens:** Short-lived signed JWT access tokens (`Authorization: Bearer <token>`) paired with rotating, server-tracked refresh tokens.
- **Web Storage:** HttpOnly, Secure, SameSite cookies for refresh tokens to mitigate XSS token theft.
- **Mobile Storage:** Encrypted native keychain/keystore storage via `expo-secure-store` (wrapper already prepared in `apps/mobile/src/services/storage.ts`).
- **Client Hook:** `@lifeos/api-client` already exposes an optional `getAccessToken` callback to attach `Authorization` headers cleanly once Phase 1 lands.
