# Architecture Decisions Document

> This document explains the technical choices made at each step of building the Wallet API, including alternatives considered and rationale for the final decision.

---

## 1. HTTP Methods — Correct Usage for CRUD Actions

| Method   | Usage                        | Idempotent? |
|----------|------------------------------|-------------|
| `GET`    | Read wallets, transactions   | Yes         |
| `POST`   | Create users, deposit, transfer | No       |
| `PUT`    | Full update (reserved)       | Yes         |
| `PATCH`  | Partial update (reserved)    | No          |
| `DELETE` | Soft-delete (reserved)       | Yes         |

**Why:** `POST` is used for deposits and transfers because each call creates a new transaction — these operations are non-idempotent. Using `PUT` would imply resending the same request is safe, which is incorrect for financial operations.

---

## 2. Resource Design — Nouns & Hierarchical URIs

```
POST   /api/v1/auth/register
POST   /api/v1/auth/login
GET    /api/v1/wallets/:id
POST   /api/v1/wallets/:id/deposit
POST   /api/v1/wallets/:id/transfer
GET    /api/v1/transactions
GET    /api/v1/transactions/:id
```

**Why nouns:** URIs represent resources, not actions. This follows REST convention.

**Why hierarchical:** `/wallets/:id/deposit` clearly shows the parent-child relationship. Transactions are top-level because they can span multiple wallets.

**Alternative rejected:** `/deposit?walletId=1` — flattened URIs lose the resource context.

---

## 3. HTTP Status Codes

| Code  | When Used                                      |
|-------|------------------------------------------------|
| `200` | Successful GET, deposit, transfer              |
| `201` | New user/wallet created                        |
| `400` | Validation errors, malformed requests          |
| `401` | Missing/invalid JWT                            |
| `403` | Accessing another user's wallet                |
| `404` | Resource not found                             |
| `409` | Duplicate email registration                   |
| `422` | Business rule violation (insufficient balance) |
| `429` | Rate limit exceeded                            |

**Why 422 for insufficient balance:** A `400` means the request is malformed. An insufficient balance request is *syntactically valid* but fails a business rule — `422 Unprocessable Entity` is semantically correct.

---

## 4. Error Handling — Consistent Error Envelope

```json
{
  "status": "error",
  "statusCode": 422,
  "message": "Insufficient balance",
  "errors": [{ "field": "amount", "message": "Current balance is 100.00" }],
  "timestamp": "2026-03-14T08:12:54.000Z",
  "path": "/api/v1/wallets/1/transfer"
}
```

**Why:** Clients parse every error identically. The `errors[]` array provides field-level validation details. Following OWASP guidelines, stack traces are never exposed in production.

**Alternative rejected:** Different error shapes per endpoint — forces clients to write endpoint-specific error handling.

---

## 5. Validation — Joi

**Choice:** Joi over `express-validator`, `class-validator`, or `zod`.

**Why Joi:**
- Schema-based: define once, reuse across routes and tests
- Rich built-in validators for email, password patterns, number ranges
- Descriptive error messages with minimal configuration
- No TypeScript dependency — works cleanly with plain JavaScript
- Extensive ecosystem adoption in Express projects

**Alternative rejected:** `express-validator` — more procedural, harder to reuse. `zod` — excellent but designed for TypeScript-first workflows.

---

## 6. API Versioning — URI-Based

**Choice:** URI versioning (`/api/v1/...`) over header versioning.

**Why:**
- Immediately visible in the URL — no hidden headers
- Easy to test with `curl`, Postman, or any HTTP client
- Clear routing separation in the codebase
- No special `Accept` header configuration required

**Alternative rejected:** Header versioning (`Accept: application/vnd.wallet_api.v1+json`) — more RESTful in theory, but adds friction for API consumers and is harder to debug.

---

## 7. Pagination, Filtering, Sorting

```
GET /api/v1/transactions?page=1&limit=20&sort=-createdAt&type=transfer_out
```

**Why offset-based:** Simple, well-understood, maps directly to SQL `LIMIT/OFFSET`. Every developer can implement and reason about it.

**Why `-` prefix for descending:** Widely adopted convention in MongoDB, JSON:API, Strapi, and many REST APIs. Intuitive: `-createdAt` = newest first.

**Why server-side total count:** Enables clients to show "Page 1 of 8" UI without additional API calls.

**Alternative rejected:** Cursor-based pagination — better for infinite scroll or real-time feeds, but unnecessarily complex for a transaction history.

---

## 8. HATEOAS — Hypermedia Links

```json
{
  "data": {
    "id": 1,
    "balance": "5000.00",
    "_links": {
      "self": { "href": "/api/v1/wallets/1", "method": "GET" },
      "deposit": { "href": "/api/v1/wallets/1/deposit", "method": "POST" },
      "transfer": { "href": "/api/v1/wallets/1/transfer", "method": "POST" },
      "transactions": { "href": "/api/v1/transactions?walletId=1", "method": "GET" }
    }
  }
}
```

**Why:** HATEOAS (Hypermedia as the Engine of Application State) enables API discoverability. Clients can navigate the API by following links without hardcoded URLs. This is Level 3 of the Richardson Maturity Model — the highest level of REST compliance.

---

## 9. Security Architecture

| Layer              | Choice                    | Why                                              |
|--------------------|---------------------------|--------------------------------------------------|
| Encryption         | HTTPS-ready (Helmet HSTS) | Encrypts all data in transit via TLS             |
| Authentication     | JWT (Bearer tokens)       | Stateless, scales horizontally, mobile-friendly  |
| Password hashing   | bcrypt (12 rounds)        | Adaptive cost, resistant to GPU/ASIC attacks     |
| Authorization      | Wallet ownership check    | Users can only access their own wallets          |
| Rate limiting      | Tiered (general/auth/tx)  | Prevents DoS, brute-force, and abuse             |
| Security headers   | Helmet                    | Sets CSP, HSTS, X-Frame-Options automatically   |
| Input validation   | Joi + request size limits | Prevents injection and oversized payloads        |
| CORS               | Allowlisted origins       | Controls cross-origin API access                 |
| Error handling      | OWASP-compliant           | Never exposes stack traces in production         |

**Why JWT over sessions:** Wallet APIs serve mobile apps and third-party integrations. Stateless JWTs don't need shared session stores, so they scale horizontally with zero configuration.

**Why bcrypt over argon2:** bcrypt is battle-tested, available in pure JS (bcryptjs), and doesn't require native compilation in Docker Alpine images. argon2 is theoretically stronger but adds native dependency complexity.

---

## 10. Database Design

**Choice:** PostgreSQL 16 with Knex.js query builder.

**Why PostgreSQL:**
- ACID compliance — critical for financial transactions
- `DECIMAL(15,2)` — precise monetary values (never `FLOAT`)
- `SELECT ... FOR UPDATE` — row-level locking for race condition prevention
- Native enum types — `transaction_type` enforced at DB level
- Mature, battle-tested, free

**Why Knex.js over Sequelize/TypeORM/Prisma:**
- Lightweight query builder, not a full ORM
- Raw SQL accessible when needed (critical for `FOR UPDATE` locks)
- Migration support with rollback
- No model/entity mapping overhead
- Smaller dependency footprint

**Key schema decisions:**
- `balance_before` / `balance_after` on every transaction — enables auditing without recomputing
- `reference_id` (UUID) — links paired transactions (sender's `transfer_out` and receiver's `transfer_in`)
- Consistent lock ordering by wallet ID — prevents deadlocks on concurrent transfers
- Indexes on `wallet_id`, `reference_id`, `type`, `created_at` — optimizes common queries

---

## 11. Project Structure

**Pattern:** Routes → Controllers → Services → Database

**Why this layering:**
- **Routes** define middleware chains and map URIs to handlers
- **Controllers** handle HTTP request/response — no business logic
- **Services** contain all business logic and database access — testable independently
- **Middleware** handles cross-cutting concerns (auth, validation, errors)

This separation means replacing Express with Fastify or Koa only requires changing the routes and controllers — services remain untouched.

---

## 12. Docker

**Choice:** Multi-stage Dockerfile with `node:20-alpine`.

**Why:**
- Alpine image is ~50MB vs ~350MB for full Node image
- `npm ci --only=production` in Docker — no dev dependencies in production
- `docker-compose` with health checks — PostgreSQL must be healthy before app starts
- Auto-migration on startup — `knex migrate:latest && knex seed:run` before `node src/server.js`
